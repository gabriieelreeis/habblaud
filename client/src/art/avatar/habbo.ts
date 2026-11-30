// Sprites oficiais do Habbo para o look colado no editor: as imagens vêm do serviço de imagens do Habbo, ficam só na
// memória do navegador e, sem conexão ou enquanto carregam, o escritório segue com o desenho próprio.
import type { Pose, Rect, ScreenDir, Sprite } from '../api';

const BASE = 'https://www.habbo.com.br/habbo-imaging/avatarimage';
/** Cada figura usa até 44 imagens (8 direções parada e andando, 4 sentada): cabe um escritório cheio. */
const MAX_IMAGES = 2000;
/** Espera antes de pedir de novo uma imagem que falhou: sem isso, sem conexão, cada quadro pediria outra vez. */
export const RETRY_MS = 60_000;

/** Direção do Habbo (0..7) para cada direção de tela. */
const DIR: Record<ScreenDir, number> = { s: 3, se: 2, e: 1, ne: 0, n: 7, nw: 6, w: 5, sw: 4 };

export type HabboAction = 'std' | 'sit' | 'wlk';

/** Ação da API oficial mais próxima da pose: sentado vira `sit`, andando/correndo `wlk`, o resto fica parado. */
export function habboActionOf(pose: Pose, seated: boolean): HabboAction {
  if (seated || pose === 'sit' || pose === 'type' || pose === 'sleep' || pose === 'wait') return 'sit';
  if (pose === 'walk' || pose === 'run') return 'wlk';
  return 'std';
}

/** Quadros da ação (só `wlk` é animado na API oficial). */
export function habboFrameCount(action: HabboAction): number {
  return action === 'wlk' ? 4 : 1;
}

/** O Habbo só desenha sentado nas diagonais; nas outras direções ele mistura a cabeça de um lado com o corpo de outro. */
const SIT_VIEW: Partial<Record<ScreenDir, ScreenDir>> = { s: 'sw', w: 'nw', n: 'ne', e: 'se' };

/** Endereço da imagem do Habbo para esta figura, direção e ação. */
export function habboUrl(figure: string, view: ScreenDir, action: HabboAction, frame: number): string {
  const dir = DIR[(action === 'sit' && SIT_VIEW[view]) || view] ?? DIR.s;
  const params = new URLSearchParams({ figure, direction: String(dir), head_direction: String(dir), size: 's', action });
  if (action === 'wlk') params.set('frame', String(frame));
  return `${BASE}?${params.toString()}`;
}

/** Miniatura do editor: só a cabeça, ou o corpo inteiro (que o estilo recorta na altura da peça). */
export function habboThumbUrl(figure: string, headOnly: boolean): string {
  const params = new URLSearchParams({ figure, direction: '2', head_direction: '2', size: headOnly ? 'm' : 's' });
  if (headOnly) params.set('headonly', '1');
  return `${BASE}?${params.toString()}`;
}

interface Loaded {
  img: HTMLImageElement;
  ready: boolean;
  failedAt: number;
}

const images = new Map<string, Loaded>();
const sprites = new Map<string, Sprite>();
/** O último sprite desenhado de cada figura, em pé e sentada: segura o visual enquanto o próximo quadro não chega. */
const latest = new Map<string, Sprite>();

/** Abre espaço tirando só as mais antigas (o Map guarda a ordem de entrada). */
function makeRoom(map: Map<string, unknown>): void {
  for (const key of map.keys()) {
    if (map.size < MAX_IMAGES) return;
    map.delete(key);
  }
}

/** A imagem já pronta; na primeira chamada ela começa a carregar e o desenho próprio continua até chegar. */
function habboImage(url: string): HTMLImageElement | null {
  const hit = images.get(url);
  if (hit?.ready) return hit.img;
  if (hit && (!hit.failedAt || Date.now() - hit.failedAt < RETRY_MS)) return null;
  if (typeof Image === 'undefined') return null;
  images.delete(url);
  makeRoom(images);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const entry: Loaded = { img, ready: false, failedAt: 0 };
  images.set(url, entry);
  img.onload = () => {
    entry.ready = true;
  };
  img.onerror = () => {
    entry.failedAt = Date.now();
  };
  img.src = url;
  return null;
}

/** Retângulo dos pixels visíveis da imagem, para o escritório não ler o canvas a cada quadro. */
function visibleRect(ctx: CanvasRenderingContext2D, w: number, h: number): Rect {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] <= 16) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  } catch {
    return { x: 0, y: 0, w, h };
  }
}

/** Âncora na imagem `size=s` (33x56): o centro do tile em x e, em y, o chão sob os pés ou sob o quadril sentado. */
const ANCHOR_X = 16;
const FEET_Y = 53;
/** O quadril sentado fica 6 px acima da âncora, como no desenho próprio (AVATAR_SEAT_HIP_Z). */
const SIT_Y = 51;

/**
 * Sprite do Habbo já ancorado. Enquanto a imagem não chega, vale o último da mesma figura na mesma postura (virar ou dar
 * um passo não troca o personagem pelo desenho próprio); null se nada dela chegou ainda, como sem conexão.
 */
export function habboSprite(url: string, action: HabboAction): Sprite | null {
  const stance = `${new URL(url).searchParams.get('figure')}|${action === 'sit'}`;
  const cached = sprites.get(url);
  if (cached) {
    latest.set(stance, cached);
    return cached;
  }
  const img = habboImage(url);
  if (!img) return latest.get(stance) ?? null;
  makeRoom(sprites);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const sprite: Sprite = { canvas, ax: ANCHOR_X, ay: action === 'sit' ? SIT_Y : FEET_Y, opaque: visibleRect(ctx, canvas.width, canvas.height) };
  sprites.set(url, sprite);
  makeRoom(latest);
  latest.set(stance, sprite);
  return sprite;
}
