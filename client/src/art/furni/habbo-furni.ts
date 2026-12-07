// Mobis do Habbo no escritório: os .swf vêm do servidor do Habblaud (`/habbo-furni/`, baixados por
// `npm run habbo:furni`) e são carregados todos de uma vez na abertura, porque o cenário parado é desenhado uma vez só.
// O mobi que faltar fica com o desenho próprio.
import type { Dir, FurnitureKind } from '../api';
import { FURNITURE } from '../api';
import { decodeBitmap, parseSwf } from '../avatar/habbo-compose';
import { availableDirection, composeFurni, furniPieces, parseFurni, unshearWall, type FurniSpec, type Pixels } from './habbo-furni-compose';
import { furniChoice, usedFurni } from './habbo-furni-map';
import { wallChoice } from './habbo-wall-map';

const BASE = '/habbo-furni/';
/** O ponto de apoio do mobi fica no centro do primeiro tile: esta distância (px de mundo) abaixo do canto de trás. */
const ORIGIN_DOWN = 8;
/** Direção do Habbo para cada direção do mundo. */
const TILE_DIR: Record<Dir, number> = { up: 0, right: 2, down: 4, left: 6 };
const DIRS: readonly string[] = ['up', 'down', 'left', 'right'];

export interface LoadedFurni {
  name: string;
  spec: FurniSpec;
  bitmaps: Map<string, Pixels>;
}

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function loadFurni(name: string, file: Uint8Array, unzip: (d: Uint8Array) => Promise<Uint8Array> = inflate): Promise<LoadedFurni> {
  const swf = await parseSwf(file, unzip);
  const text = (kind: string): string => {
    const data = swf.binaries.get(swf.names.get(`${name}_${name}_${kind}`) ?? -1);
    if (!data) throw new Error(`${name}: no ${kind}`);
    return new TextDecoder().decode(data);
  };
  const spec = parseFurni({ assets: text('assets'), visualization: text('visualization'), logic: text('logic') });
  const bitmaps = new Map<string, Pixels>();
  for (const [symbol, id] of swf.names) {
    const source = symbol.slice(name.length + 1);
    const bitmap = swf.bitmaps.get(id);
    if (bitmap && source.startsWith(`${name}_64_`)) bitmaps.set(source, await decodeBitmap(bitmap, unzip));
  }
  return { name, spec, bitmaps };
}

const loaded = new Map<string, LoadedFurni>();

/** Carrega os mobis do escritório. Sem os arquivos, termina sem erro e vale o desenho próprio. */
export async function preloadHabboFurni(names: readonly string[] = usedFurni(), fetcher: Fetcher = (url) => fetch(url)): Promise<number> {
  await Promise.all(
    names.map(async (name) => {
      if (loaded.has(name)) return;
      try {
        const res = await fetcher(`${BASE}${name}.swf`);
        if (!res.ok) return;
        loaded.set(name, await loadFurni(name, new Uint8Array(await res.arrayBuffer())));
      } catch (err) {
        console.warn(`[art] mobi do Habbo indisponível: ${name}`, err);
      }
    }),
  );
  return loaded.size;
}

export interface FurniLayerImage {
  ax: number;
  ay: number;
  pixels: Pixels;
  /** Pixels de mundo por pixel da arte (o mobi do Habbo vem no dobro do tamanho do chão). */
  scale?: number;
}

/** A arte dos mobis é 64 px; cada pixel dela vale meio pixel de mundo no escritório. */
export const FURNI_SCALE = 0.5;

export interface FurniImages {
  base: FurniLayerImage;
  /** Áreas de conteúdo vivo, em px da imagem (a mesma da `base`). */
  rects?: Record<string, { x: number; y: number; w: number; h: number; skew?: number }>;
  front?: FurniLayerImage;
}

/** Móveis cujo lado vem do próprio tipo (a variante deles é a cor, ou não há). */
const KIND_DIR: Partial<Record<FurnitureKind, Dir>> = { office_chair: 'up', office_chair_front: 'down' };

/** O lado do móvel: o do tipo; senão a variante, quando ela é uma direção; senão, para onde ele olha. */
export function furniDirection(kind: FurnitureKind, variant: string | undefined, facing: Dir): number {
  return TILE_DIR[KIND_DIR[kind] ?? ((variant && DIRS.includes(variant) ? variant : facing) as Dir)];
}

/** Um mobi montado numa direção, já reduzido e ancorado no canto de trás do footprint. */
function assemble(furni: LoadedFurni, wanted: number, splitFront: boolean, lift: number, state: number, tick: number, color?: number): (FurniImages & { anchor: { x: number; y: number } }) | null {
  const direction = availableDirection(furni.spec, furni.name, wanted);
  const tiles = Math.max(furni.spec.width, furni.spec.length);
  const frame = composeFurni(furniPieces(furni.spec, furni.name, direction, 0, 64, color, state, tick), (s) => furni.bitmaps.get(s) ?? null, splitFront, tiles);
  if (!frame) return null;
  const place = (pixels: Pixels): FurniLayerImage => {
    const down = 1 / FURNI_SCALE;
    return { ax: frame.ax, ay: frame.ay - ORIGIN_DOWN * down + lift * down, pixels, scale: FURNI_SCALE };
  };
  return { base: place(frame.base), front: frame.front && place(frame.front), anchor: { x: frame.ax, y: frame.ay } };
}

/** O desenho do mobi (ou da pilha de mobis) de um móvel, ou null se o móvel não tem mobi ou falta algum arquivo. */
export function furniImages(kind: FurnitureKind, variant: string | undefined, facing: Dir, source: ReadonlyMap<string, LoadedFurni> = loaded, state = 0, tick = 0): FurniImages | null {
  const choice = furniChoice(kind, variant);
  if (!choice) return null;
  const wanted = choice.direction ?? furniDirection(kind, variant, facing);
  const parts = [{ name: choice.name, up: 0 }, ...(choice.stack ?? [])].map(({ name, up }) => {
    const furni = source.get(name);
    return furni ? assemble(furni, wanted, !!FURNITURE[kind].seat, (choice.lift ?? 0) + up, state, tick, choice.color) : null;
  });
  if (parts.some((p) => !p)) return null;
  const [first, ...above] = parts as (FurniImages & { anchor: { x: number; y: number } })[];
  const rects = choice.rects ? Object.fromEntries(Object.entries(choice.rects).map(([name, r]) => [name, { ...r, x: first.anchor.x + r.x, y: first.anchor.y + r.y }])) : undefined;
  const base = above.length ? stackImages([first.base, ...above.map((p) => p.base)]) : first.base;
  return { base, front: first.front, ...(rects ? { rects } : {}) };
}

/** O item de parede do Habbo de frente (px nativos): âncora no meio da base e as áreas de conteúdo vivo. */
export function wallImage(kind: FurnitureKind, variant: string | undefined, source: ReadonlyMap<string, LoadedFurni> = loaded): (FurniLayerImage & { rects?: Record<string, { x: number; y: number; w: number; h: number }> }) | null {
  const choice = wallChoice(kind, variant);
  const furni = choice && source.get(choice.name);
  if (!choice || !furni) return null;
  // direção 4: o item na parede do fundo, que corre da esquerda para a direita
  const direction = availableDirection(furni.spec, furni.name, 4);
  const frame = composeFurni(furniPieces(furni.spec, furni.name, direction).filter((p) => !p.shadow), (s) => furni.bitmaps.get(s) ?? null, false);
  const flat = frame && unshearWall(frame.base, frame.ax, frame.ay);
  if (!flat) return null;
  return { ax: flat.ax, ay: flat.ay, pixels: flat.pixels, scale: FURNI_SCALE * (choice.shrink ?? 1), ...(choice.rects ? { rects: { ...choice.rects } } : {}) };
}

/** Estado do elevador do jogo (0 fechado, 1 a 3 abrindo, 4 aberto) para a animação do mobi (0 parado, 2 abrindo, 1 aberto). */
const ELEVATOR_STATE = [0, 2, 2, 2, 1];

/** A cabine do Elevador Executivo, de frente, no estado do elevador do jogo; `tick` anima a abertura. */
export function elevatorImage(state: number, tick: number, source: ReadonlyMap<string, LoadedFurni> = loaded): FurniLayerImage | null {
  const furni = source.get('exe_elevator');
  return furni ? (assemble(furni, 4, false, 0, ELEVATOR_STATE[Math.max(0, Math.min(4, Math.round(state)))], tick)?.base ?? null) : null;
}

/** Junta desenhos pelas âncoras, o primeiro embaixo. */
export function stackImages(images: readonly FurniLayerImage[]): FurniLayerImage {
  const ax = Math.max(...images.map((i) => i.ax));
  const ay = Math.max(...images.map((i) => i.ay));
  const width = ax + Math.max(...images.map((i) => i.pixels.width - i.ax));
  const height = ay + Math.max(...images.map((i) => i.pixels.height - i.ay));
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (const { pixels, ...at } of images) {
    for (let y = 0; y < pixels.height; y++) {
      for (let x = 0; x < pixels.width; x++) {
        const from = (y * pixels.width + x) * 4;
        const alpha = pixels.rgba[from + 3];
        if (!alpha) continue;
        const to = ((y + ay - at.ay) * width + x + ax - at.ax) * 4;
        const under = rgba[to + 3];
        const out = alpha + (under * (255 - alpha)) / 255;
        for (let c = 0; c < 3; c++) rgba[to + c] = Math.round((pixels.rgba[from + c] * alpha + (rgba[to + c] * under * (255 - alpha)) / 255) / out);
        rgba[to + 3] = Math.round(out);
      }
    }
  }
  return { ax, ay, pixels: { width, height, rgba }, scale: images[0].scale };
}
