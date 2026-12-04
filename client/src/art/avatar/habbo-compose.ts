// Montagem local do avatar do Habbo (puro, sem DOM): lê as bibliotecas .swf como dados (nomes, XML e bitmaps; nada é
// executado), o figuremap e o figuredata, e empilha as camadas de uma figura. Monta na escala grande do Habbo (`h`,
// 64 x 110), a única que corpo, cabeça, cabelo, calça e sapato têm; o escritório desenha em meia escala.

export type Inflate = (data: Uint8Array) => Promise<Uint8Array>;
import type { ArmMove, HabboAction, Recipe } from './habbo-poses';

export type { ArmMove, HabboAction, Recipe };

export const AVATAR_WIDTH = 64;
export const AVATAR_HEIGHT = 110;
/** Linha, na montagem, de onde saem os deslocamentos das peças. */
const ORIGIN_Y = 100;

// ---------------------------------------------------------------------------- .swf

export interface SwfBitmap {
  alpha: boolean;
  format: number;
  width: number;
  height: number;
  data: Uint8Array;
}

export interface Swf {
  names: Map<string, number>;
  binaries: Map<number, Uint8Array>;
  bitmaps: Map<number, SwfBitmap>;
}

export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

const TAG_SYMBOLS = 76;
const TAG_BINARY = 87;
const TAG_LOSSLESS = 20;
const TAG_LOSSLESS_ALPHA = 36;

const u16 = (d: Uint8Array, at: number): number => d[at] | (d[at + 1] << 8);
const u32 = (d: Uint8Array, at: number): number => (u16(d, at) | (u16(d, at + 2) << 16)) >>> 0;
const text = (d: Uint8Array): string => new TextDecoder().decode(d);

export async function parseSwf(file: Uint8Array, inflate: Inflate): Promise<Swf> {
  const signature = text(file.subarray(0, 3));
  if (signature !== 'CWS' && signature !== 'FWS') throw new Error(`not a swf: ${signature}`);
  const body = signature === 'CWS' ? await inflate(file.subarray(8)) : file.subarray(8);
  const swf: Swf = { names: new Map(), binaries: new Map(), bitmaps: new Map() };
  // pula o retângulo do palco, a taxa e a contagem de quadros
  let at = Math.ceil((5 + (body[0] >> 3) * 4) / 8) + 4;
  while (at + 2 <= body.length) {
    const head = u16(body, at);
    at += 2;
    const code = head >> 6;
    let length = head & 63;
    if (length === 63) {
      length = u32(body, at);
      at += 4;
    }
    const tag = body.subarray(at, at + length);
    at += length;
    if (code === 0) break;
    if (code === TAG_SYMBOLS) {
      let p = 2;
      for (let i = 0; i < u16(tag, 0); i++) {
        const end = tag.indexOf(0, p + 2);
        swf.names.set(text(tag.subarray(p + 2, end)), u16(tag, p));
        p = end + 1;
      }
    } else if (code === TAG_BINARY) {
      swf.binaries.set(u16(tag, 0), tag.subarray(6));
    } else if (code === TAG_LOSSLESS || code === TAG_LOSSLESS_ALPHA) {
      swf.bitmaps.set(u16(tag, 0), { alpha: code === TAG_LOSSLESS_ALPHA, format: tag[2], width: u16(tag, 3), height: u16(tag, 5), data: tag.subarray(7) });
    }
  }
  return swf;
}

/** RGBA comum: o .swf guarda ARGB com a cor já multiplicada pela transparência, ou índices numa paleta. */
export async function decodeBitmap(b: SwfBitmap, inflate: Inflate): Promise<Pixels> {
  const { width, height } = b;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const put = (i: number, r: number, g: number, bl: number, a: number): void => {
    if (!a) return;
    rgba[i * 4] = Math.round((r * 255) / a);
    rgba[i * 4 + 1] = Math.round((g * 255) / a);
    rgba[i * 4 + 2] = Math.round((bl * 255) / a);
    rgba[i * 4 + 3] = a;
  };
  if (b.format === 5) {
    const raw = await inflate(b.data);
    for (let i = 0; i < width * height; i++) put(i, raw[i * 4 + 1], raw[i * 4 + 2], raw[i * 4 + 3], b.alpha ? raw[i * 4] : 255);
  } else if (b.format === 3) {
    const raw = await inflate(b.data.subarray(1));
    const size = b.alpha ? 4 : 3;
    const pixels = (b.data[0] + 1) * size;
    const stride = (width + 3) & ~3;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const c = raw[pixels + y * stride + x] * size;
        put(y * width + x, raw[c], raw[c + 1], raw[c + 2], b.alpha ? raw[c + 3] : 255);
      }
    }
  } else {
    throw new Error(`unsupported bitmap format ${b.format}`);
  }
  return { width, height, rgba };
}

// ---------------------------------------------------------------------------- XML

const attributes = (tag: string): Record<string, string> => Object.fromEntries([...tag.matchAll(/(\w+)=['"]([^'"]*)['"]/g)].map((m) => [m[1], m[2]]));

export interface Manifest {
  offsets: Map<string, [number, number]>;
  aliases: Map<string, { link: string; flip: boolean }>;
}

export function parseManifest(xml: string): Manifest {
  const offsets: Manifest['offsets'] = new Map();
  for (const [, name, body] of xml.matchAll(/<asset name=['"]([^'"]+)['"][^>]*?(?<!\/)>(.*?)<\/asset>/gs)) {
    const m = /key=['"]offset['"] value=['"](-?\d+),(-?\d+)['"]/.exec(body);
    if (m) offsets.set(name, [Number(m[1]), Number(m[2])]);
  }
  const aliases: Manifest['aliases'] = new Map();
  for (const [, tag] of xml.matchAll(/<alias ([^>]*?)\/?>/g)) {
    const a = attributes(tag);
    aliases.set(a.name, { link: a.link, flip: a.fliph === '1' || a.fliph === 'true' });
  }
  return { offsets, aliases };
}

/** Em que biblioteca está cada peça (`tipo:número`). */
export function parseFigureMap(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const [, lib, body] of xml.matchAll(/<lib id="([\w-]+)"[^>]*>(.*?)<\/lib>/gs)) {
    for (const [, id, type] of body.matchAll(/<part id="(\d+)" type="(\w+)"/g)) if (!out.has(`${type}:${id}`)) out.set(`${type}:${id}`, lib);
  }
  return out;
}

export interface FigurePart {
  type: string;
  id: string;
  /** Cor da peça em hex, ou undefined (desenhada como está). */
  color?: string;
}

export interface FigureData {
  palettes: Map<string, Map<string, string>>;
  /** Por categoria: a paleta e o XML de cada peça. */
  types: Map<string, { palette: string; sets: Map<string, string> }>;
}

export function parseFigureData(xml: string): FigureData {
  const palettes: FigureData['palettes'] = new Map();
  for (const [, head, body] of xml.matchAll(/<palette ([^>]*)>(.*?)<\/palette>/gs)) {
    palettes.set(attributes(head).id, new Map([...body.matchAll(/<color ([^>]*)>(\w+)<\/color>/g)].map((m) => [attributes(m[1]).id, m[2]])));
  }
  const types: FigureData['types'] = new Map();
  for (const [, head, body] of xml.matchAll(/<settype ([^>]*)>(.*?)<\/settype>/gs)) {
    const t = attributes(head);
    const sets = new Map<string, string>();
    for (const [, setHead, parts] of body.matchAll(/<set ([^>]*?)(?<!\/)>(.*?)<\/set>/gs)) sets.set(attributes(setHead).id, parts);
    types.set(t.type, { palette: t.paletteid, sets });
  }
  return { palettes, types };
}

/** As camadas de uma figura, já sem as que alguma peça esconde (um chapéu que cobre o cabelo, por exemplo). */
export function figureParts(data: FigureData, figure: string): FigurePart[] {
  const parts: FigurePart[] = [];
  const hidden = new Set<string>();
  for (const piece of figure.split('.')) {
    const [type, setId, ...colors] = piece.split('-');
    const kind = data.types.get(type);
    const body = kind?.sets.get(setId);
    if (!kind || body === undefined) continue;
    const palette = data.palettes.get(kind.palette);
    for (const [, tag] of body.matchAll(/<part ([^>]*?)\/?>/g)) {
      const a = attributes(tag);
      const index = Number(a.colorindex);
      // os olhos nunca são tingidos
      const color = a.colorable === '1' && index > 0 && a.type !== 'ey' ? palette?.get(colors[index - 1]) : undefined;
      parts.push({ type: a.type, id: a.id, color });
    }
    for (const [, layer] of body.matchAll(/<layer parttype="(\w+)"/g)) hidden.add(layer);
  }
  return parts.filter((p) => !hidden.has(p.type));
}

/** A biblioteca de uma peça; a parte de trás do cabelo (e afins) fica junto da parte da frente. */
const SIBLING: Record<string, string> = { hrb: 'hr' };

export function libraryOf(map: ReadonlyMap<string, string>, part: FigurePart): string | undefined {
  return map.get(`${part.type}:${part.id}`) ?? map.get(`${SIBLING[part.type]}:${part.id}`);
}

// ---------------------------------------------------------------------------- montagem

/** De trás para a frente. A ordem foi conferida pixel a pixel contra o serviço de imagens do Habbo. */
const ORDER = 'li bd sh lg ch lh ls lc wa ca cp cc hd fc ey hrb hr fa ea ha he rh rs rc ri'.split(' ');

/** Sentado e de frente, o sapato fica por cima do resto das pernas e dos braços de trás. */
const ORDER_SITTING_FRONT = ORDER.flatMap((t) => (t === 'sh' ? [] : t === 'rs' ? [t, 'sh'] : [t]));

/** Direções 4, 5 e 6 são o espelho de 2, 1 e 0, com o lado esquerdo e o direito trocados. */
const MIRRORED_SIDE: Record<string, string> = { lh: 'rh', rh: 'lh', ls: 'rs', rs: 'ls', lc: 'rc', rc: 'lc', li: 'ri', ri: 'li' };

/** De costas e levemente de lado (direção 7), o casaco cobre o alto do braço direito. */
const ORDER_BACK = ORDER.flatMap((t) => (t === 'wa' ? ['rh', 'rs', 'rc', t] : t === 'rh' || t === 'rs' || t === 'rc' ? [] : [t]));

export function drawOrder(action: HabboAction, direction: number): readonly string[] {
  if (direction === 7) return ORDER_BACK;
  const order = action === 'sit' && (direction === 2 || direction === 4) ? ORDER_SITTING_FRONT : ORDER;
  // nas direções espelhadas os lados trocam também na ordem: o braço de trás continua atrás
  return direction >= 4 && direction <= 6 ? order.map((t) => MIRRORED_SIDE[t] ?? t) : order;
}

export interface Layer extends Pixels {
  offset: [number, number];
  flip: boolean;
}

/** Camada de um asset de uma biblioteca já lida e decodificada, ou null se ela não tiver esse desenho. */
export type LayerSource = (library: string, asset: string) => Layer | null;


const LEFT_ARM: ReadonlySet<string> = new Set(['lh', 'ls', 'lc', 'li']);
const RIGHT_ARM: ReadonlySet<string> = new Set(['rh', 'rs', 'rc', 'ri']);
/** Camadas que sobem e descem com a cabeça. */
const HEAD_GROUP: ReadonlySet<string> = new Set(['hd', 'fc', 'ey', 'hr', 'hrb', 'ha', 'he', 'ea', 'fa']);

export interface Choice {
  action: string;
  frame: number;
  /** Usa o desenho do outro lado, na direção espelhada, virado. */
  crossed?: boolean;
}

/** Os movimentos que uma parte tenta, em ordem: o da receita, o do corpo e, por fim, parado. */
export function choicesFor(type: string, r: Recipe): Choice[] {
  const out: Choice[] = [];
  const arm: ArmMove | undefined = LEFT_ARM.has(type) ? r.left : RIGHT_ARM.has(type) ? r.right : undefined;
  if (arm) out.push({ action: arm.action, frame: arm.frame, crossed: arm.mirrored });
  if (type === 'ey') {
    if (r.eyesClosed) out.push({ action: 'eyb', frame: 0 });
    if (r.face) out.push({ action: r.face, frame: 0 });
  }
  if (type === 'fc') {
    if (r.talking !== undefined) out.push({ action: 'spk', frame: r.talking });
    if (r.face) out.push({ action: r.face, frame: 0 });
  }
  if (type === 'hd' && r.talking !== undefined) out.push({ action: 'spk', frame: r.talking });
  if (r.body !== 'std') out.push({ action: r.body, frame: r.frame });
  out.push({ action: 'std', frame: 0 });
  return out;
}

/** O desenho de uma parte numa direção: o próprio ou, nas direções 4 a 6 (e no braço cruzado), um espelhado. */
export function findLayer(source: LayerSource, library: string, part: FigurePart, choices: readonly Choice[], direction: number): { layer: Layer; mirror: boolean } | null {
  const other = MIRRORED_SIDE[part.type] ?? part.type;
  for (const { action, frame, crossed } of choices) {
    if (crossed) {
      const opposite = (14 - direction) % 8;
      const found = source(library, `h_${action}_${other}_${part.id}_${opposite}_${frame}`);
      if (found) return { layer: found, mirror: !found.flip };
      continue;
    }
    const own = source(library, `h_${action}_${part.type}_${part.id}_${direction}_${frame}`);
    if (own) return { layer: own, mirror: own.flip };
    if (direction < 4 || direction > 6) continue;
    const mirrored = source(library, `h_${action}_${other}_${part.id}_${6 - direction}_${frame}`);
    if (mirrored) return { layer: mirrored, mirror: !mirrored.flip };
  }
  return null;
}

export interface Point {
  x: number;
  y: number;
}

/** Quadro montado, com o centro da cabeça e das mãos (para prender o que o escritório desenha por cima). */
export interface Composed extends Pixels {
  head?: Point;
  leftHand?: Point;
  rightHand?: Point;
  /** O punho direito (a ponta do braço), para o que se segura pelo cabo; `rightHand` é o meio do braço. */
  rightGrip?: Point;
}

const ANCHOR_OF: Record<string, 'head' | 'leftHand' | 'rightHand'> = { hd: 'head', lh: 'leftHand', rh: 'rightHand' };

/** Braço levantado ou na boca passa na frente da cabeça quando quem olha o vê de frente. */
function withRaisedArms(order: readonly string[], r: Recipe, direction: number): readonly string[] {
  const raised: string[] = [];
  const front = direction >= 1 && direction <= 5;
  if (front && r.left && r.left.action !== 'crr') raised.push('lh', 'ls', 'lc');
  if (front && r.right && r.right.action !== 'crr') raised.push('rh', 'rs', 'rc');
  return raised.length ? [...order.filter((t) => !raised.includes(t)), ...raised] : order;
}

/** A ponta de um braço: o meio dos pixels mais distantes do ombro, que é o alto da imagem. */
export function armTip({ width, height, rgba }: { width: number; height: number; rgba: ArrayLike<number> }, mirror = false): Point | undefined {
  const seen: Point[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (rgba[(y * width + (mirror ? width - 1 - x : x)) * 4 + 3] > 128) seen.push({ x, y });
  }
  if (!seen.length) return undefined;
  const mean = (points: Point[]): Point => ({ x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length });
  const shoulder = mean(seen.filter((p) => p.y < seen[0].y + 4));
  const far = (p: Point): number => Math.hypot(p.x - shoulder.x, p.y - shoulder.y);
  const reach = Math.max(...seen.map(far));
  return mean(seen.filter((p) => far(p) > reach - 4));
}

/** Empilha as camadas num quadro de AVATAR_WIDTH x AVATAR_HEIGHT. */
export function composeFigure(
  parts: readonly FigurePart[],
  map: ReadonlyMap<string, string>,
  source: LayerSource,
  recipe: Recipe,
  direction: number,
  order: readonly string[] = withRaisedArms(drawOrder(recipe.body, direction), recipe, direction),
): Composed {
  const out = new Uint8ClampedArray(AVATAR_WIDTH * AVATAR_HEIGHT * 4);
  const result: Composed = { width: AVATAR_WIDTH, height: AVATAR_HEIGHT, rgba: out };
  const mirrored = direction >= 4 && direction <= 6;
  for (const type of order) {
    const dy = (recipe.lift ?? 0) + (HEAD_GROUP.has(type) ? (recipe.headDy ?? 0) : LEFT_ARM.has(type) ? (recipe.leftDy ?? 0) : RIGHT_ARM.has(type) ? (recipe.rightDy ?? 0) : 0);
    const choices = choicesFor(type, recipe);
    for (const part of parts) {
      if (part.type !== type) continue;
      const library = libraryOf(map, part);
      const found = library ? findLayer(source, library, part, choices, direction) : null;
      if (!found) continue;
      const { layer, mirror } = found;
      // o que veio virado se posiciona pelo outro lado do quadro
      const flippedPlace = mirrored ? mirror : mirror !== layer.flip;
      const x0 = flippedPlace ? AVATAR_WIDTH + layer.offset[0] - layer.width : -layer.offset[0];
      const y0 = ORIGIN_Y - layer.offset[1] + dy;
      const anchor = ANCHOR_OF[type];
      if (anchor) result[anchor] = { x: x0 + layer.width / 2, y: y0 + layer.height / 2 };
      if (type === 'rh') {
        const tip = armTip(layer, mirror);
        if (tip) result.rightGrip = { x: x0 + tip.x, y: y0 + tip.y };
      }
      const tint = part.color ? [0, 2, 4].map((i) => parseInt(part.color!.slice(i, i + 2), 16)) : null;
      for (let y = 0; y < layer.height; y++) {
        for (let x = 0; x < layer.width; x++) {
          const from = (y * layer.width + (mirror ? layer.width - 1 - x : x)) * 4;
          const alpha = layer.rgba[from + 3];
          const cx = x0 + x;
          const cy = y0 + y;
          if (!alpha || cx < 0 || cy < 0 || cx >= AVATAR_WIDTH || cy >= AVATAR_HEIGHT) continue;
          const to = (cy * AVATAR_WIDTH + cx) * 4;
          for (let c = 0; c < 3; c++) {
            const value = tint ? Math.floor((layer.rgba[from + c] * tint[c]) / 255) : layer.rgba[from + c];
            out[to + c] = Math.round((value * alpha + out[to + c] * (255 - alpha)) / 255);
          }
          out[to + 3] = Math.max(out[to + 3], alpha);
        }
      }
    }
  }
  return result;
}
