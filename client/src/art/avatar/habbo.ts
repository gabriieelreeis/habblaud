// Avatar do Habbo montado no próprio computador: as peças originais vêm do servidor do Habblaud (`/habbo-assets/`,
// baixadas por `npm run habbo:assets`) e a montagem é a de habbo-compose.ts. Nada é pedido ao Habbo. A primeira vez que
// uma figura aparece, todos os quadros dela são montados de uma vez; sem as peças (ou enquanto carregam), o escritório
// segue com o desenho próprio.
import type { Pose, Rect, ScreenDir, Sprite } from '../api';
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  composeFigure,
  decodeBitmap,
  figureParts,
  findLayer,
  libraryOf,
  parseFigureData,
  parseFigureMap,
  parseManifest,
  parseSwf,
  type FigureData,
  type FigurePart,
  type HabboAction,
  type Layer,
  type Manifest,
  type Pixels,
  type Swf,
} from './habbo-compose';

export type { HabboAction };

const BASE = '/habbo-assets/';
/** Cada figura usa até 44 quadros (8 direções parada e andando, 4 sentada): cabe um escritório cheio. */
const MAX_SPRITES = 2000;
/** Espera antes de tentar de novo o que falhou (peças ainda não baixadas, servidor fora do ar). */
export const RETRY_MS = 60_000;

/** Direção do Habbo (0..7) para cada direção de tela. */
const DIR: Record<ScreenDir, number> = { s: 3, se: 2, e: 1, ne: 0, n: 7, nw: 6, w: 5, sw: 4 };
/** O Habbo só desenha sentado nas diagonais. */
const SIT_VIEW: Partial<Record<ScreenDir, ScreenDir>> = { s: 'sw', w: 'nw', n: 'ne', e: 'se' };

/** Âncora no quadro montado: o centro do tile em x e, em y, o chão sob os pés ou sob o quadril sentado. */
const ANCHOR_X = 32;
const FEET_Y = 104;
const SIT_Y = 100;
/** O quadro vem na escala grande; no escritório, cada pixel dele vale meio pixel de mundo. */
export const SPRITE_SCALE = 0.5;

/** Categorias que aparecem na miniatura de cabeça. */
const HEAD_LAYERS: ReadonlySet<string> = new Set(['hd', 'fc', 'ey', 'hr', 'hrb', 'ha', 'he', 'ea', 'fa']);

/** Ação mais próxima da pose: sentado vira `sit`, andando/correndo `wlk`, o resto fica parado. */
export function habboActionOf(pose: Pose, seated: boolean): HabboAction {
  if (seated || pose === 'sit' || pose === 'type' || pose === 'sleep' || pose === 'wait') return 'sit';
  if (pose === 'walk' || pose === 'run') return 'wlk';
  return 'std';
}

export function habboFrameCount(action: HabboAction): number {
  return action === 'wlk' ? 4 : 1;
}

export function habboDirection(view: ScreenDir, action: HabboAction): number {
  return DIR[(action === 'sit' && SIT_VIEW[view]) || view] ?? DIR.s;
}

// ---------------------------------------------------------------------------- peças

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface Library {
  swf: Swf;
  manifest: Manifest;
  prefix: string;
  /** Camadas já decodificadas (null = o asset não existe), por nome. */
  layers: Map<string, Layer | null>;
  bitmaps: Map<number, Promise<Pixels>>;
}

/** Guarda a promessa; a que falha é esquecida depois da espera, para dar outra chance. */
function remember<T>(cache: Map<string, Promise<T>>, key: string, make: () => Promise<T>): Promise<T> {
  let hit = cache.get(key);
  if (!hit) {
    hit = make();
    cache.set(key, hit);
    hit.catch(() => setTimeout(() => cache.delete(key), RETRY_MS));
  }
  return hit;
}

export class HabboParts {
  private readonly core = new Map<string, Promise<{ data: FigureData; map: Map<string, string> }>>();
  private readonly libraries = new Map<string, Promise<Library>>();

  constructor(
    private readonly fetcher: Fetcher = (url) => fetch(url),
    private readonly unzip: (data: Uint8Array) => Promise<Uint8Array> = inflate,
  ) {}

  private async file(name: string): Promise<Uint8Array> {
    const res = await this.fetcher(BASE + name);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  private index(): Promise<{ data: FigureData; map: Map<string, string> }> {
    return remember(this.core, 'index', async () => {
      const [data, map] = await Promise.all([this.file('figuredata.xml'), this.file('figuremap.xml')]);
      const text = new TextDecoder();
      return { data: parseFigureData(text.decode(data)), map: parseFigureMap(text.decode(map)) };
    });
  }

  private library(name: string): Promise<Library> {
    return remember(this.libraries, name, async () => {
      const swf = await parseSwf(await this.file(`${name}.swf`), this.unzip);
      const id = [...swf.names].find(([n]) => n.endsWith('_manifest'))?.[1];
      const xml = id === undefined ? undefined : swf.binaries.get(id);
      if (!xml) throw new Error(`${name}: no manifest`);
      return { swf, manifest: parseManifest(new TextDecoder().decode(xml)), prefix: name, layers: new Map(), bitmaps: new Map() };
    });
  }

  private async decode(lib: Library, asset: string): Promise<void> {
    if (lib.layers.has(asset)) return;
    const alias = lib.manifest.aliases.get(asset);
    const real = alias?.link ?? asset;
    const offset = lib.manifest.offsets.get(asset) ?? lib.manifest.offsets.get(real);
    const id = lib.swf.names.get(`${lib.prefix}_${real}`);
    const bitmap = id === undefined ? undefined : lib.swf.bitmaps.get(id);
    if (id === undefined || !offset || !bitmap) {
      lib.layers.set(asset, null);
      return;
    }
    let pixels = lib.bitmaps.get(id);
    if (!pixels) lib.bitmaps.set(id, (pixels = decodeBitmap(bitmap, this.unzip)));
    lib.layers.set(asset, { ...(await pixels), offset, flip: !!alias?.flip });
  }

  /** Um quadro da figura. `only` limita as camadas (miniatura de cabeça). */
  async render(figure: string, direction: number, action: HabboAction, frame: number, only?: ReadonlySet<string>): Promise<Pixels> {
    const { data, map } = await this.index();
    const parts: FigurePart[] = figureParts(data, figure).filter((p) => !only || only.has(p.type));
    const loaded = new Map<string, Library>();
    for (const part of parts) {
      const name = libraryOf(map, part);
      if (!name) continue;
      const lib = loaded.get(name) ?? (await this.library(name));
      loaded.set(name, lib);
      // uma passada anota o que a montagem vai pedir; o que falta é decodificado antes dela
      for (;;) {
        const wanted: string[] = [];
        findLayer(
          (_, asset) => {
            const known = lib.layers.get(asset);
            if (known === undefined) wanted.push(asset);
            return known ?? null;
          },
          name,
          part,
          action,
          direction,
          frame,
        );
        if (!wanted.length) break;
        for (const asset of wanted) await this.decode(lib, asset);
      }
    }
    return composeFigure(parts, map, (name, asset) => loaded.get(name)?.layers.get(asset) ?? null, action, direction, frame);
  }
}

// ---------------------------------------------------------------------------- desenho no navegador

const parts = new HabboParts();
const sprites = new Map<string, Sprite>();
/** O último sprite desenhado de cada figura, em pé e sentada: segura o visual enquanto o próximo quadro não fica pronto. */
const latest = new Map<string, Sprite>();
/** Figuras com a montagem em andamento ou já feita (a que falha sai daqui depois da espera). */
const prepared = new Set<string>();

/** Abre espaço tirando só as mais antigas (o Map guarda a ordem de entrada). */
function makeRoom(map: Map<string, unknown>): void {
  for (const key of map.keys()) {
    if (map.size < MAX_SPRITES) return;
    map.delete(key);
  }
}

function visibleRect({ width, height, rgba }: Pixels): Rect {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] <= 16) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function toCanvas(pixels: Pixels): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels.rgba), pixels.width, pixels.height), 0, 0);
  return canvas;
}

const frameKey = (figure: string, direction: number, action: HabboAction, frame: number): string => `${figure}|${direction}|${action}|${frame}`;

/** Todos os quadros que o escritório pode pedir de uma figura. */
function allFrames(): [number, HabboAction, number][] {
  const out: [number, HabboAction, number][] = [];
  for (let d = 0; d < 8; d++) {
    out.push([d, 'std', 0]);
    for (let f = 0; f < 4; f++) out.push([d, 'wlk', f]);
    if (d % 2 === 0) out.push([d, 'sit', 0]);
  }
  return out;
}

/** Monta a figura inteira, começando pelo quadro pedido agora. */
async function prepare(figure: string, first: [number, HabboAction, number], source: HabboParts): Promise<void> {
  for (const [direction, action, frame] of [first, ...allFrames()]) {
    const key = frameKey(figure, direction, action, frame);
    if (sprites.has(key)) continue;
    const pixels = await source.render(figure, direction, action, frame);
    makeRoom(sprites);
    sprites.set(key, {
      canvas: toCanvas(pixels),
      ax: ANCHOR_X,
      ay: action === 'sit' ? SIT_Y : FEET_Y,
      opaque: visibleRect(pixels),
      scale: SPRITE_SCALE,
    });
  }
}

/**
 * Sprite da figura já ancorado, ou null se nada dela ficou pronto ainda (peças carregando ou não baixadas). Enquanto o
 * quadro pedido não existe, vale o último da mesma figura na mesma postura.
 */
export function habboSprite(figure: string, view: ScreenDir, action: HabboAction, frame: number, source: HabboParts = parts): Sprite | null {
  if (typeof document === 'undefined') return null;
  const direction = habboDirection(view, action);
  const stance = `${figure}|${action === 'sit'}`;
  const key = frameKey(figure, direction, action, frame);
  const hit = sprites.get(key);
  if (hit) {
    latest.set(stance, hit);
    return hit;
  }
  if (!prepared.has(figure)) {
    prepared.add(figure);
    prepare(figure, [direction, action, frame], source).then(
      // pronta: se o cache descartar quadros dela mais tarde, são montados de novo
      () => prepared.delete(figure),
      (err) => {
        console.warn('[art] não deu para montar o avatar do Habbo (npm run habbo:assets?)', err);
        setTimeout(() => prepared.delete(figure), RETRY_MS);
      },
    );
  }
  return latest.get(stance) ?? null;
}

/** Quadro de frente (3/4) para as miniaturas do editor: a figura inteira ou só a cabeça. */
export function habboThumb(figure: string, headOnly: boolean): Promise<Pixels> {
  return parts.render(figure, 2, 'std', 0, headOnly ? HEAD_LAYERS : undefined);
}

export { AVATAR_HEIGHT, AVATAR_WIDTH };
