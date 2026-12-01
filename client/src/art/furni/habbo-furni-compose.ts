// Montagem local de um mobi do Habbo (puro, sem DOM): lê os XML de camadas e posições de um .swf de mobi e desenha, para
// uma direção, a parte que fica atrás de quem senta (`base`) e a que fica na frente (`front`).

export interface FurniAsset {
  /** Nome do bitmap que este asset usa (o próprio ou o de outro, espelhado). */
  source: string;
  x: number;
  y: number;
  flip: boolean;
}

export interface FurniLayer {
  z: number;
  alpha: number;
  /** `ADD`: camada de luz, somada ao que está atrás. */
  add: boolean;
}

export interface FurniSpec {
  assets: Map<string, FurniAsset>;
  layerCount: number;
  layers: Map<number, Partial<FurniLayer>>;
  directions: Map<number, Map<number, Partial<FurniLayer>>>;
  /** Cores do mobi: por número de cor, o tom de cada camada. */
  colors: Map<number, Map<number, string>>;
  /** Tamanho em tiles na direção 0. */
  width: number;
  length: number;
}

const attributes = (tag: string): Record<string, string> => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

function layerProps(tag: string): Partial<FurniLayer> {
  const a = attributes(tag);
  const out: Partial<FurniLayer> = {};
  if (a.z !== undefined) out.z = Number(a.z);
  if (a.alpha !== undefined) out.alpha = Number(a.alpha);
  if (a.ink !== undefined) out.add = a.ink === 'ADD';
  return out;
}

const layerMap = (xml: string): Map<number, Partial<FurniLayer>> => new Map([...xml.matchAll(/<layer ([^>]*?)\/?>/g)].map((m) => [Number(attributes(m[1]).id), layerProps(m[1])]));

/** `size`: 64 é o zoom padrão do Habbo (o mesmo dos avatares). */
export function parseFurni(xml: { assets: string; visualization: string; logic: string }, size = 64): FurniSpec {
  const assets = new Map<string, FurniAsset>();
  for (const [, tag] of xml.assets.matchAll(/<asset ([^>]*?)\/?>/g)) {
    const a = attributes(tag);
    if (a.name) assets.set(a.name, { source: a.source ?? a.name, x: Number(a.x ?? 0), y: Number(a.y ?? 0), flip: a.flipH === '1' });
  }
  const block = new RegExp(`<visualization size="${size}"([^>]*)>(.*?)</visualization>`, 's').exec(xml.visualization);
  if (!block) throw new Error(`furni without size ${size}`);
  const [, head, body] = block;
  // as camadas gerais vêm antes das direções; cada direção pode redefinir as suas
  const general = /<layers>(.*?)<\/layers>/s.exec(body.replace(/<directions>.*?<\/directions>/s, ''));
  const directions: FurniSpec['directions'] = new Map();
  for (const [, id, inner] of (/<directions>(.*?)<\/directions>/s.exec(body)?.[1] ?? '').matchAll(/<direction id="(\d+)"\s*(?:\/>|>(.*?)<\/direction>)/gs)) {
    directions.set(Number(id), layerMap(inner ?? ''));
  }
  const colors: FurniSpec['colors'] = new Map();
  for (const [, id, inner] of body.matchAll(/<color id="(\d+)"\s*>(.*?)<\/color>/gs)) {
    colors.set(Number(id), new Map([...inner.matchAll(/<colorLayer ([^>]*?)\/?>/g)].map((m) => [Number(attributes(m[1]).id), attributes(m[1]).color])));
  }
  const dimensions = attributes(/<dimensions ([^>]*)\/?>/.exec(xml.logic)?.[1] ?? '');
  return {
    assets,
    layerCount: Number(attributes(head).layerCount ?? 1),
    layers: layerMap(general?.[1] ?? ''),
    directions,
    colors,
    width: Number(dimensions.x ?? 1),
    length: Number(dimensions.y ?? 1),
  };
}

export interface FurniPiece {
  asset: FurniAsset;
  z: number;
  alpha: number;
  add: boolean;
  shadow: boolean;
  tint?: string;
}

/** Opacidade com que o Habbo desenha a sombra do chão. */
const SHADOW_ALPHA = 46;

/**
 * A direção que dá para desenhar: muitos mobis só têm algumas. A mais próxima de `direction` entre as que têm imagem,
 * de preferência a que ocupa o chão do mesmo jeito (0 e 4 de um lado, 2 e 6 do outro).
 */
export function availableDirection(spec: FurniSpec, name: string, direction: number, size = 64): number {
  const has = (d: number) => spec.assets.has(`${name}_${size}_a_${d}_0`);
  return [direction, (direction + 4) % 8, (direction + 2) % 8, (direction + 6) % 8].find(has) ?? direction;
}

/** As camadas de uma direção, de trás para a frente, com a sombra primeiro. */
/** `color`: o número de cor do mobi (o do `classname*N`); sem ele vale a primeira que o mobi define, se houver. */
export function furniPieces(spec: FurniSpec, name: string, direction: number, frame = 0, size = 64, color?: number): FurniPiece[] {
  const tints = spec.colors.get(color ?? [...spec.colors.keys()].sort((a, b) => a - b)[0]);
  const out: FurniPiece[] = [];
  const asset = (letter: string): FurniAsset | undefined =>
    spec.assets.get(`${name}_${size}_${letter}_${direction}_${frame}`) ?? spec.assets.get(`${name}_${size}_${letter}_${direction}_0`);
  const shadow = asset('sd');
  if (shadow) out.push({ asset: shadow, z: -Infinity, alpha: SHADOW_ALPHA, add: false, shadow: true });
  const own = spec.directions.get(direction);
  const layers: FurniPiece[] = [];
  for (let i = 0; i < spec.layerCount; i++) {
    const found = asset(String.fromCharCode(97 + i));
    if (!found) continue;
    const props = { ...spec.layers.get(i), ...own?.get(i) };
    const tint = tints?.get(i);
    layers.push({ asset: found, z: props.z ?? 0, alpha: props.alpha ?? 255, add: !!props.add, shadow: false, ...(tint ? { tint } : {}) });
  }
  // a ordenação é estável: com a mesma profundidade vale a ordem das letras
  return [...out, ...layers.sort((a, b) => a.z - b.z)];
}

export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/** Um mobi montado: (ax, ay) é o ponto de apoio do tile dele dentro dos quadros. */
export interface FurniFrame {
  ax: number;
  ay: number;
  base: Pixels;
  /** O que passa na frente de quem senta (camadas com profundidade positiva). */
  front?: Pixels;
}

function paint(into: Pixels, bitmap: Pixels, left: number, top: number, piece: FurniPiece): void {
  const { rgba } = into;
  const tint = piece.tint ? [0, 2, 4].map((i) => parseInt(piece.tint!.padStart(6, '0').slice(i, i + 2), 16)) : null;
  for (let y = 0; y < bitmap.height; y++) {
    for (let x = 0; x < bitmap.width; x++) {
      const from = (y * bitmap.width + (piece.asset.flip ? bitmap.width - 1 - x : x)) * 4;
      const alpha = (bitmap.rgba[from + 3] * piece.alpha) / 255;
      if (!alpha) continue;
      const to = ((top + y) * into.width + left + x) * 4;
      const under = rgba[to + 3];
      // luz sobre o vazio não aparece (no jogo ela se soma ao que está atrás)
      if (piece.add && !under) continue;
      const out = alpha + (under * (255 - alpha)) / 255;
      for (let c = 0; c < 3; c++) {
        const value = piece.shadow ? 0 : tint ? (bitmap.rgba[from + c] * tint[c]) / 255 : bitmap.rgba[from + c];
        if (piece.add && under) rgba[to + c] = rgba[to + c] + (value * alpha) / 255;
        else rgba[to + c] = Math.round((value * alpha + (rgba[to + c] * under * (255 - alpha)) / 255) / out);
      }
      rgba[to + 3] = piece.add && under ? under : Math.round(out);
    }
  }
}

/** Num mobi de mais de um tile, o Habbo soma isto à profundidade das peças de cada tile seguinte. */
const TILE_Z = 1000;

/** A peça fica na frente de quem senta no tile dela? A folga aceita o 999 que alguns mobis usam por 1000 - 1. */
function inFront(z: number, tiles: number): boolean {
  return (tiles > 1 ? z - TILE_Z * Math.floor((z + 100) / TILE_Z) : z) > 0;
}

/** Empilha as camadas. `splitFront` separa o que fica na frente de quem senta; `tiles` é o comprimento do mobi. */
export function composeFurni(pieces: readonly FurniPiece[], bitmapOf: (source: string) => Pixels | null, splitFront: boolean, tiles = 1): FurniFrame | null {
  const placed = pieces.flatMap((piece) => {
    const bitmap = bitmapOf(piece.asset.source);
    if (!bitmap) return [];
    const left = piece.asset.flip ? piece.asset.x - bitmap.width : -piece.asset.x;
    return [{ piece, bitmap, left, top: -piece.asset.y }];
  });
  if (!placed.length) return null;
  const x0 = Math.min(...placed.map((p) => p.left));
  const y0 = Math.min(...placed.map((p) => p.top));
  const width = Math.max(...placed.map((p) => p.left + p.bitmap.width)) - x0;
  const height = Math.max(...placed.map((p) => p.top + p.bitmap.height)) - y0;
  const blank = (): Pixels => ({ width, height, rgba: new Uint8ClampedArray(width * height * 4) });
  const base = blank();
  let front: Pixels | undefined;
  for (const p of placed) {
    const ahead = splitFront && inFront(p.piece.z, tiles);
    if (ahead) front ??= blank();
    paint(ahead ? front! : base, p.bitmap, p.left - x0, p.top - y0, p.piece);
  }
  return { ax: -x0, ay: -y0, base, front };
}

/** Abaixo desta luminância um pixel é contorno. */
const OUTLINE_LUMA = 48;

/**
 * Reduz um quadro à metade, para o cenário do escritório (que é desenhado na resolução base), com o ponto de apoio
 * caindo num pixel inteiro. De cada bloco de 2 x 2: some se só um pixel for visível; fica o contorno se houver; senão a
 * média dos visíveis.
 */
export function halveFrame(pixels: Pixels, ax: number, ay: number): { ax: number; ay: number; pixels: Pixels } {
  const padX = ax % 2 === 0 ? 0 : 1;
  const padY = ay % 2 === 0 ? 0 : 1;
  const width = Math.max(1, Math.ceil((pixels.width + padX) / 2));
  const height = Math.max(1, Math.ceil((pixels.height + padY) / 2));
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const seen: number[] = [];
      let dark = -1;
      let darkest = OUTLINE_LUMA;
      for (let k = 0; k < 4; k++) {
        const sx = x * 2 + (k & 1) - padX;
        const sy = y * 2 + (k >> 1) - padY;
        if (sx < 0 || sy < 0 || sx >= pixels.width || sy >= pixels.height) continue;
        const i = (sy * pixels.width + sx) * 4;
        if (pixels.rgba[i + 3] < 24) continue;
        seen.push(i);
        const luma = pixels.rgba[i] * 0.3 + pixels.rgba[i + 1] * 0.59 + pixels.rgba[i + 2] * 0.11;
        if (pixels.rgba[i + 3] > 200 && luma < darkest) {
          darkest = luma;
          dark = i;
        }
      }
      if (seen.length < 2) continue;
      const to = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) rgba[to + c] = dark >= 0 ? pixels.rgba[dark + c] : Math.round(seen.reduce((sum, i) => sum + pixels.rgba[i + c], 0) / seen.length);
    }
  }
  return { ax: (ax + padX) / 2, ay: (ay + padY) / 2, pixels: { width, height, rgba } };
}
