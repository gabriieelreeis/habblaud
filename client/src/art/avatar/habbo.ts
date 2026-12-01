// Avatar do Habbo montado no próprio computador: as peças originais vêm do servidor do Habblaud (`/habbo-assets/`,
// baixadas por `npm run habbo:assets`) e a montagem é a de habbo-compose.ts. Nada é pedido ao Habbo. A primeira vez que
// uma figura aparece, todos os quadros dela são montados de uma vez; sem as peças (ou enquanto carregam), o escritório
// segue com o desenho próprio.
import type { CharacterFrameRequest, HeldItem, Pose, Rect, ScreenDir, Sprite } from '../api';
import { attach, handPoint } from './habbo-overlay';
import { habboRecipe, itemHand, type HabboAction, type Recipe } from './habbo-poses';
import type { Look } from './look';
import { renderCostume, renderHeld, type ScreenDir as AvatarDir } from './render';
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  choicesFor,
  composeFigure,
  decodeBitmap,
  figureParts,
  findLayer,
  libraryOf,
  parseFigureData,
  parseFigureMap,
  parseManifest,
  parseSwf,
  type Composed,
  type FigureData,
  type FigurePart,
  type Layer,
  type Manifest,
  type Pixels,
  type Swf,
} from './habbo-compose';

export type { HabboAction };

const BASE = '/habbo-assets/';
/** Parada, andando e sentada saem prontas (64 quadros por figura); as outras poses entram quando aparecem. */
const MAX_SPRITES = 6000;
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
  async render(figure: string, direction: number, recipe: Recipe, only?: ReadonlySet<string>): Promise<Composed> {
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
          choicesFor(part.type, recipe),
          direction,
        );
        if (!wanted.length) break;
        for (const asset of wanted) await this.decode(lib, asset);
      }
    }
    return composeFigure(parts, map, (name, asset) => loaded.get(name)?.layers.get(asset) ?? null, recipe, direction);
  }
}

// ---------------------------------------------------------------------------- desenho no navegador

const parts = new HabboParts();
const sprites = new Map<string, Sprite>();
/** O último sprite desenhado de cada figura, em pé e sentada: segura o visual enquanto o próximo quadro não fica pronto. */
const latest = new Map<string, Sprite>();
/** Figuras cujos quadros comuns já foram pedidos, e as que falharam há pouco. */
const prepared = new Set<string>();
const failed = new Set<string>();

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

/** O que o escritório pede de um personagem com figura. */
export interface HabboRequest {
  pose: Pose;
  frame: number;
  /** Já resolvido pela regra do jogo. */
  seated: boolean;
  held: HeldItem;
  costume?: CharacterFrameRequest['costume'];
  /** O visual próprio do personagem: dá a cor ao objeto e à fantasia desenhados por cima. */
  look: Look;
}

const frameKey = (figure: string, view: ScreenDir, r: HabboRequest): string =>
  `${figure}|${view}|${r.pose}|${r.frame}|${r.seated ? 1 : 0}|${r.held}|${r.costume ?? 'none'}`;

/** Monta um quadro completo: o avatar na pose, com o que ele segura e a fantasia por cima. */
export async function habboFrame(figure: string, view: ScreenDir, r: HabboRequest, source: HabboParts = parts): Promise<{ pixels: Composed; sitting: boolean }> {
  const recipe = habboRecipe(r.pose, r.frame, r.seated, r.held);
  const sitting = recipe.body === 'sit';
  const direction = habboDirection(view, recipe.body);
  const pixels = await source.render(figure, direction, recipe);
  const drawn = { pose: r.pose, frame: r.frame, seated: r.seated, held: r.held, costume: r.costume };
  const shown = ((sitting && SIT_VIEW[view]) || view) as AvatarDir;
  const hand = itemHand(r.held, r.pose);
  if (hand) {
    const item = renderHeld(r.look, shown, drawn);
    // a raquete é segurada pelo cabo: vai na ponta do braço
    const at = (r.held === 'paddle' ? pixels.rightGrip : undefined) ?? handPoint(pixels, hand);
    if (item && at) attach(pixels, item, at);
  }
  if (r.costume) {
    const costume = renderCostume(r.look, shown, drawn);
    if (costume && pixels.head) attach(pixels, costume, pixels.head);
  }
  return { pixels, sitting };
}

async function build(figure: string, view: ScreenDir, r: HabboRequest, source: HabboParts): Promise<void> {
  const key = frameKey(figure, view, r);
  if (sprites.has(key)) return;
  const { pixels, sitting } = await habboFrame(figure, view, r, source);
  makeRoom(sprites);
  sprites.set(key, { canvas: toCanvas(pixels), ax: ANCHOR_X, ay: sitting ? SIT_Y : FEET_Y, opaque: visibleRect(pixels), scale: SPRITE_SCALE });
}

const VIEWS: readonly ScreenDir[] = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'];
const COMMON: readonly [Pose, number, boolean][] = [
  ['stand', 2, false],
  ['walk', 4, false],
  ['sit', 2, true],
];

/** Ao ver a figura pela primeira vez, deixa prontos o parado, o andando e o sentado nas 8 direções. */
async function prepare(figure: string, base: HabboRequest, source: HabboParts): Promise<void> {
  for (const [pose, frames, seated] of COMMON) {
    for (const view of VIEWS) {
      for (let frame = 0; frame < frames; frame++) await build(figure, view, { ...base, pose, frame, seated, held: 'none' }, source);
      // solta a vez entre uma direção e outra: um escritório cheio não pode travar o desenho da tela
      await new Promise((done) => setTimeout(done, 0));
    }
  }
}

/** Quadros pedidos que ainda estão sendo montados (ou que falharam há pouco). */
const building = new Set<string>();

function start(key: string, work: () => Promise<void>): void {
  if (building.has(key)) return;
  building.add(key);
  work().then(
    () => building.delete(key),
    (err) => {
      console.warn('[art] não deu para montar o avatar do Habbo (npm run habbo:assets?)', err);
      setTimeout(() => building.delete(key), RETRY_MS);
    },
  );
}

/**
 * Sprite da figura já ancorado, ou null se nada dela ficou pronto ainda (peças carregando ou não baixadas). Enquanto o
 * quadro pedido não existe, vale o último da mesma figura na mesma postura.
 */
export function habboSprite(figure: string, view: ScreenDir, r: HabboRequest, source: HabboParts = parts): Sprite | null {
  if (typeof document === 'undefined') return null;
  const stance = `${figure}|${r.seated}`;
  const key = frameKey(figure, view, r);
  const hit = sprites.get(key);
  if (hit) {
    latest.set(stance, hit);
    return hit;
  }
  // a figura que falhou inteira não pede quadro nenhum até a espera acabar
  if (!failed.has(figure)) {
    if (!prepared.has(figure)) {
      prepared.add(figure);
      prepare(figure, r, source).catch(() => prepared.delete(figure));
    }
    start(key, () =>
      build(figure, view, { ...r }, source).catch((err) => {
        failed.add(figure);
        setTimeout(() => failed.delete(figure), RETRY_MS);
        throw err;
      }),
    );
  }
  return latest.get(stance) ?? null;
}

/** Quadro de frente (3/4) para as miniaturas do editor: a figura inteira ou só a cabeça. */
export function habboThumb(figure: string, headOnly: boolean): Promise<Pixels> {
  return parts.render(figure, 2, { body: 'std', frame: 0 }, headOnly ? HEAD_LAYERS : undefined);
}

/** Lado do recorte da foto pequena no quadro montado. */
const BUST_SIZE = 48;

/** A foto do personagem: cabeça e ombros, a partir do alto do cabelo ou do chapéu. */
export async function habboBust(figure: string): Promise<Pixels> {
  const frame = await habboThumb(figure, false);
  const top = Math.max(0, Math.min(frame.height - BUST_SIZE, visibleRect(frame).y - 1));
  const left = (frame.width - BUST_SIZE) / 2;
  const rgba = new Uint8ClampedArray(BUST_SIZE * BUST_SIZE * 4);
  for (let y = 0; y < BUST_SIZE; y++) {
    const from = ((top + y) * frame.width + left) * 4;
    rgba.set(frame.rgba.subarray(from, from + BUST_SIZE * 4), y * BUST_SIZE * 4);
  }
  return { width: BUST_SIZE, height: BUST_SIZE, rgba };
}

export { AVATAR_HEIGHT, AVATAR_WIDTH };
