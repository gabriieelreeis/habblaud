// Mobis do Habbo no escritório: os .swf vêm do servidor do Habblaud (`/habbo-furni/`, baixados por
// `npm run habbo:furni`) e são carregados todos de uma vez na abertura, porque o cenário parado é desenhado uma vez só.
// O mobi que faltar fica com o desenho próprio.
import type { Dir, FurnitureKind } from '../api';
import { FURNITURE } from '../api';
import { decodeBitmap, parseSwf } from '../avatar/habbo-compose';
import { availableDirection, composeFurni, furniPieces, halveFrame, parseFurni, type FurniSpec, type Pixels } from './habbo-furni-compose';
import { furniChoice, usedFurni } from './habbo-furni-map';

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
}

export interface FurniImages {
  base: FurniLayerImage;
  front?: FurniLayerImage;
}

/** Móveis cujo lado vem do próprio tipo (a variante deles é a cor, ou não há). */
const KIND_DIR: Partial<Record<FurnitureKind, Dir>> = { office_chair: 'up', office_chair_front: 'down' };

/** O lado do móvel: o do tipo; senão a variante, quando ela é uma direção; senão, para onde ele olha. */
export function furniDirection(kind: FurnitureKind, variant: string | undefined, facing: Dir): number {
  return TILE_DIR[KIND_DIR[kind] ?? ((variant && DIRS.includes(variant) ? variant : facing) as Dir)];
}

/** O desenho de um mobi para um móvel, ancorado no canto de trás do footprint, ou null se o móvel não tem mobi. */
export function furniImages(kind: FurnitureKind, variant: string | undefined, facing: Dir, source: ReadonlyMap<string, LoadedFurni> = loaded): FurniImages | null {
  const choice = furniChoice(kind, variant);
  const furni = choice && source.get(choice.name);
  if (!choice || !furni) return null;
  const direction = availableDirection(furni.spec, furni.name, furniDirection(kind, variant, facing));
  const frame = composeFurni(furniPieces(furni.spec, furni.name, direction), (s) => furni.bitmaps.get(s) ?? null, !!FURNITURE[kind].seat);
  if (!frame) return null;
  const place = (pixels: Pixels): FurniLayerImage => {
    const small = halveFrame(pixels, frame.ax, frame.ay);
    return { ax: small.ax, ay: small.ay - ORIGIN_DOWN + (choice.lift ?? 0), pixels: small.pixels };
  };
  return { base: place(frame.base), front: frame.front && place(frame.front) };
}
