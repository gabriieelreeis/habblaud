// Módulo de arte (pixel art procedural) do Habblaud — implementação do contrato ArtModule (./api.ts).
//
// Tudo é desenhado em código: a geração acontece em PixelBuf (puro, testável em Node) e só no fim
// vira canvas, uma única vez por combinação de parâmetros (cache). As funções draw* chamadas a cada
// quadro (telas, quadro, janela, relógio, pisos, paredes) só fazem fillRect/drawImage de tiles prontos.
import { LOOK_KEYS, partsKey, type AgentParts, type AppearanceParts, type LookParts } from '../../../shared/appearance';
import { hash32 } from '../../../shared/hash';
import {
  FURNITURE,
  RASTER,
  TILE,
  type Appearance,
  type ArtModule,
  type CharacterFrameRequest,
  type Dir,
  type Doorway,
  type FloorKind,
  type FurnitureKind,
  type FurnitureSprites,
  type IconName,
  type IsoWallSpec,
  type Pose,
  type Rect,
  type ScreenDir,
  type RoomTheme,
  type Sprite,
  type WallStyle,
} from './api';
import { appearanceFromSeed as appearanceFromSeedPure, appearanceKey } from './character/appearance';
import { CHAR_H, CHAR_W, POSE_DURATION, POSE_FRAMES, isSeated, renderCharacter } from './character/render';
import { Cache } from './core/cache';
import { shade } from './core/color';
import { PixelBuf } from './core/pixbuf';
import type { BufSprite } from './core/sprite';
import { drawBoard, drawClock, drawScreen, drawWindowView, footballLance } from './dynamic';
import { normalizeFurniture, renderFurniture } from './furniture/index';
import { renderIcon } from './icons';
import { renderIsoFurniture } from './iso/index';
import { setIsoResolution } from './iso/kit';
import { renderIsoWall, renderLowWall } from './iso/walls';
import { FURNI_SCALE, elevatorImage, furniImages, wallImage, type FurniLayerImage } from './furni/habbo-furni';
import { renderDeskTop } from './iso/index';
import { renderIsoCar } from './iso/car';
import { isoSeatPlacement } from './iso/seats';
import { lookFromAppearance } from './avatar/from-appearance';
import { habboSprite } from './avatar/habbo';
import { renderAvatar } from './avatar/render';

/** Diagonal da tela de cada direção do mundo (a projeção 2:1 gira o mundo 45°). */
const VIEW_OF_DIR: Readonly<Record<Dir, ScreenDir>> = { down: 'sw', right: 'se', up: 'ne', left: 'nw' };
import { renderTallElevator } from './iso/elevator';
import { CHUNK_PX, floorChunk } from './surfaces/floor';
import { WALL_CAP_H, WALL_FACE_H, capColor, southWallTile, wallFaceTile } from './surfaces/walls';
import { renderRug } from './surfaces/rug';
import { roomTheme as roomThemePure } from './theme';

export * from './api';
export { hash32 };
export { AVATAR_H, AVATAR_W } from './avatar/render';
export { drawBoard, drawClock, drawScreen, drawWindowView, footballLance };
export { editorConflict, editorOptions, fitToOptions, type EditorOptions } from './character/appearance';

// a arte própria é desenhada com as mesmas amostras por pixel de mundo da camada estática
setIsoResolution(RASTER);

// ------------------------------------------------------------------ canvas e cache

function toCanvas(buf: PixelBuf): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, buf.w);
  c.height = Math.max(1, buf.h);
  const ctx = c.getContext('2d');
  if (ctx && buf.w > 0 && buf.h > 0) ctx.putImageData(new ImageData(buf.data, buf.w, buf.h), 0, 0);
  return c;
}

/** Retângulo dos pixels com alfa > 16, medido no buffer (o canvas não precisa ser lido de volta). */
export function opaqueRect(buf: PixelBuf): Rect {
  const { w, h, data } = buf;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(row + x) * 4 + 3] <= 16) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Pixels dos sprites que entram na camada estática do mundo (móveis e paredes), para não ler o canvas de volta. */
const spriteBufs = new WeakMap<HTMLCanvasElement, PixelBuf>();

/** `keepPixels`: guarda o buffer junto do canvas (só para o que vai para a camada estática; personagens não). */
function toSprite(s: BufSprite, keepPixels = false): Sprite {
  const canvas = toCanvas(s.buf);
  if (keepPixels) spriteBufs.set(canvas, s.buf);
  return { canvas, ax: s.ax, ay: s.ay, rects: s.rects, opaque: opaqueRect(s.buf), ...(s.scale ? { scale: s.scale } : {}) };
}

/** Pixels RGBA de um sprite de móvel ou parede, quando a arte ainda tem o buffer dele. */
export function spritePixels(c: HTMLCanvasElement): { data: Uint8ClampedArray; w: number; h: number } | undefined {
  return spriteBufs.get(c);
}

const charCache = new Cache<Sprite>(30000);
const furnCache = new Cache<FurnitureSprites>(4000);
const tileCache = new Cache<HTMLCanvasElement>(2000);
const floorCache = new Cache<HTMLCanvasElement>(1500);
const iconCache = new Cache<Sprite>(64);
const avatarCache = new Cache<HTMLCanvasElement>(2000);
const rugCache = new Cache<HTMLCanvasElement>(512);

const appearanceKeys = new WeakMap<Appearance, string>();
function keyOf(a: Appearance): string {
  let k = appearanceKeys.get(a);
  if (!k) {
    k = appearanceKey(a);
    appearanceKeys.set(a, k);
  }
  return k;
}

// ------------------------------------------------------------------ personagens

export function appearanceFromSeed(seed: number, opts: { look?: 'f' | 'm'; sub?: boolean; parts?: AgentParts } = {}): Appearance {
  const a = appearanceFromSeedPure(seed, opts);
  const p = opts.parts;
  if (!p) return a;
  const pieces: LookParts = {};
  for (const k of LOOK_KEYS) if (p[k] !== undefined) (pieces as Record<string, string>)[k] = p[k] as string;
  if (p.figure !== undefined) pieces.figure = p.figure;
  return Object.keys(pieces).length ? { ...a, pieces } : a;
}

export function poseFrameCount(pose: Pose): number {
  return POSE_FRAMES[pose] ?? 1;
}

export function poseFrameDuration(pose: Pose): number {
  return POSE_DURATION[pose] ?? 500;
}

export function characterSprite(req: CharacterFrameRequest): Sprite {
  const n = poseFrameCount(req.pose);
  const frame = ((Math.floor(req.frame) % n) + n) % n;
  const seated = isSeated(req.pose, req.seated);
  const key = `${keyOf(req.appearance)}|${req.dir}|${req.pose}|${frame}|${req.held ?? 'none'}|${seated ? 1 : 0}|${req.costume ?? 'none'}`;
  return charCache.get(key, () => toSprite(renderCharacter({ ...req, frame, seated })));
}

export function avatarCanvas(seed: number, opts: { look?: 'f' | 'm'; sub?: boolean; scale?: number; parts?: AgentParts } = {}): HTMLCanvasElement {
  const scale = Math.max(1, Math.round(opts.scale ?? 3));
  const key = `${seed}|${opts.look ?? '-'}|${opts.sub ? 1 : 0}|${scale}|${partsKey(opts.parts)}`;
  return avatarCache.get(key, () => {
    // Busto do personagem novo, de frente: cabeça e ombros (24x24 a partir do alto do cabelo).
    const look = lookFromAppearance(appearanceFromSeed(seed, opts));
    const s = renderAvatar(look, 's', { pose: 'stand', frame: 0 });
    // do alto do cabelo ou do chapéu para baixo, para nada ficar cortado
    const top = Math.max(0, opaqueRect(s.buf).y - 1);
    const crop = s.buf.crop(BUST.x, Math.min(top, s.buf.h - BUST.h), BUST.w, BUST.h);
    const out = new PixelBuf(crop.w * scale, crop.h * scale);
    for (let y = 0; y < out.h; y++) {
      for (let x = 0; x < out.w; x++) {
        const si = (Math.floor(y / scale) * crop.w + Math.floor(x / scale)) * 4;
        const di = (y * out.w + x) * 4;
        out.data[di] = crop.data[si];
        out.data[di + 1] = crop.data[si + 1];
        out.data[di + 2] = crop.data[si + 2];
        out.data[di + 3] = crop.data[si + 3];
      }
    }
    return toCanvas(out);
  });
}

/** Tamanho do busto na folha do personagem; o alto sai do próprio desenho. */
const BUST = { x: 8, w: 24, h: 24 } as const;

const avatarViewCache = new Cache<HTMLCanvasElement>(1500);

/**
 * Personagem inteiro (folha de AVATAR_W x AVATAR_H pixels) de qualquer direção e pose, para o editor de visual.
 * Guardado por visual: a mesma combinação não é desenhada duas vezes.
 */
export function avatarCanvas2(a: Appearance, view: ScreenDir, pose: Pose, frame: number): HTMLCanvasElement {
  const n = poseFrameCount(pose);
  const f = ((Math.floor(frame) % n) + n) % n;
  const look = lookFromAppearance(a);
  const key = `${JSON.stringify(look)}|${view}|${pose}|${f}`;
  return avatarViewCache.get(key, () => toCanvas(renderAvatar(look, view, { pose, frame: f }).buf));
}

// ------------------------------------------------------------------ móveis e ícones

export function furnitureSprites(kind: FurnitureKind, variant?: string, state?: number, opts: { seed?: number } = {}): FurnitureSprites {
  // Chave normalizada: sementes/variantes equivalentes compartilham o mesmo canvas.
  const n = normalizeFurniture(kind, variant, state, opts.seed);
  const key = `${kind}|${n.variant ?? '-'}|${n.state}|${n.vseed}`;
  return furnCache.get(key, () => {
    // item de parede do Habbo: de frente, na escala dos mobis; o jogo o inclina na parede
    const wall = FURNITURE[kind].mount === 'wall' ? wallImage(kind, n.variant) : null;
    if (wall) {
      const base = layerSprite(wall);
      if (wall.rects) base.rects = wall.rects;
      return { base };
    }
    const f = renderFurniture(kind, n.variant, n.state, n.vseed);
    return { base: toSprite(f.base, true), front: f.front ? toSprite(f.front, true) : undefined };
  });
}

// ------------------------------------------------------------------ visão isométrica

const isoFurnCache = new Cache<FurnitureSprites>(4000);
const isoCharCache = new Cache<Sprite>(20000);
const isoWallCache = new Cache<Sprite>(1500);

function layerSprite(image: FurniLayerImage): Sprite {
  const { pixels } = image;
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels.rgba), pixels.width, pixels.height), 0, 0);
  return { canvas, ax: image.ax, ay: image.ay, scale: image.scale };
}

/** Expressa um sprite na escala dos mobis do Habbo, para poder empilhá-los pela mesma âncora. */
function atScale(s: Sprite, scale: number): Sprite {
  const k = (s.scale ?? 1) / scale;
  if (k === 1) return s;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(s.canvas.width * k);
  canvas.height = Math.round(s.canvas.height * k);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.canvas, 0, 0, canvas.width, canvas.height);
  const rects = Object.fromEntries(
    Object.entries(s.rects ?? {}).map(([name, r]) => [name, { ...r!, x: Math.round(r!.x * k), y: Math.round(r!.y * k), w: Math.round(r!.w * k), h: Math.round(r!.h * k) }]),
  );
  return { canvas, ax: Math.round(s.ax * k), ay: Math.round(s.ay * k), rects, scale };
}

/** Junta dois sprites pelas âncoras; os retângulos (as telas) vêm do de cima. */
function stack(under: Sprite, over: Sprite): Sprite {
  const ax = Math.max(under.ax, over.ax);
  const ay = Math.max(under.ay, over.ay);
  const canvas = document.createElement('canvas');
  canvas.width = ax + Math.max(under.canvas.width - under.ax, over.canvas.width - over.ax);
  canvas.height = ay + Math.max(under.canvas.height - under.ay, over.canvas.height - over.ay);
  const ctx = canvas.getContext('2d');
  ctx?.drawImage(under.canvas, ax - under.ax, ay - under.ay);
  ctx?.drawImage(over.canvas, ax - over.ax, ay - over.ay);
  const rects = Object.fromEntries(Object.entries(over.rects ?? {}).map(([name, r]) => [name, { ...r!, x: r!.x + ax - over.ax, y: r!.y + ay - over.ay }]));
  return { canvas, ax, ay, rects, scale: under.scale ?? over.scale };
}

/** A luz da luminária fica no topo do desenho (a cúpula). */
function lampGlow({ pixels }: FurniLayerImage): Rect {
  const top = pixels.rgba.findIndex((value, i) => i % 4 === 3 && value > 200);
  const row = Math.max(0, Math.floor(top / 4 / pixels.width));
  const xs = [...Array(pixels.width).keys()].filter((x) => pixels.rgba[((row + 3) * pixels.width + x) * 4 + 3] > 200);
  const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : pixels.width / 2;
  return { x: Math.round(x) - 4, y: row, w: 8, h: 8 };
}

/** O móvel desenhado com o mobi do Habbo, ou null (sem mobi para ele, ou os arquivos não foram baixados). */
function habboFurniture(kind: FurnitureKind, variant: string | undefined, state: number, seed: number, facing: Dir): FurnitureSprites | null {
  const images = furniImages(kind, variant, facing, undefined, state);
  if (!images) return null;
  const base = layerSprite(images.base);
  if (images.rects) base.rects = images.rects;
  if (kind === 'floor_lamp') base.rects = { glow: lampGlow(images.base) };
  return { base, front: images.front && layerSprite(images.front) };
}

/** Móvel de chão na visão isométrica: âncora no canto de trás (noroeste) do footprint. */
export function isoFurnitureSprites(kind: FurnitureKind, variant?: string, state?: number, opts: { seed?: number; facing?: Dir } = {}): FurnitureSprites {
  const n = normalizeFurniture(kind, variant, state, opts.seed);
  const facing = opts.facing ?? 'down';
  const key = `${kind}|${n.variant ?? '-'}|${n.state}|${n.vseed}|${facing}`;
  return isoFurnCache.get(key, () => {
    const habbo = habboFurniture(kind, n.variant, n.state, n.vseed, facing);
    if (habbo) return habbo;
    const f = renderIsoFurniture(kind, n.variant, n.state, n.vseed, facing);
    return { base: toSprite(f.base, true), front: f.front ? toSprite(f.front, true) : undefined };
  });
}

/**
 * A fantasia de época que vale para uma aparência: quem escolheu um chapéu no editor fica com ele (os chapéus de época
 * não passam por cima da escolha); a capa do vampiro, que não é chapéu, continua.
 */
export function costumeFor(a: Appearance, costume: CharacterFrameRequest['costume']): CharacterFrameRequest['costume'] {
  const chosenHat = a.pieces?.hat;
  return costume && costume !== 'vampire' && chosenHat && chosenHat !== 'none' ? undefined : costume;
}

/** Chaves dos sprites isométricos gerados, por aparência (para esquecer os de quem saiu). */
const isoCharKeys = new Map<string, Set<string>>();

/** Personagem na visão isométrica: âncora no centro dos pés. */
export function isoCharacterSprite(req: CharacterFrameRequest): Sprite {
  const n = poseFrameCount(req.pose);
  const frame = ((Math.floor(req.frame) % n) + n) % n;
  const seated = isSeated(req.pose, req.seated);
  const figure = req.appearance.pieces?.figure;
  if (figure) {
    const view = req.view ?? VIEW_OF_DIR[req.dir];
    const look = lookFromAppearance(req.appearance);
    const habbo = habboSprite(figure, view, { pose: req.pose, frame, seated, held: req.held ?? 'none', costume: costumeFor(req.appearance, req.costume), look });
    if (habbo) return habbo;
  }
  const ak = keyOf(req.appearance);
  const costume = costumeFor(req.appearance, req.costume);
  const key = `${ak}|${req.view ?? req.dir}|${req.pose}|${frame}|${req.held ?? 'none'}|${seated ? 1 : 0}|${costume ?? 'none'}`;
  return isoCharCache.get(key, () => {
    let keys = isoCharKeys.get(ak);
    if (!keys) isoCharKeys.set(ak, (keys = new Set()));
    keys.add(key);
    return toSprite(renderAvatar(lookFromAppearance(req.appearance), req.view ?? VIEW_OF_DIR[req.dir], { pose: req.pose, frame, held: req.held, seated, costume }));
  });
}

/** Esquece os sprites isométricos das aparências fora de `keep`; devolve quantos saíram. */
export function isoCharacterForget(keep: readonly Appearance[]): number {
  const stay = new Set(keep.map(keyOf));
  let n = 0;
  for (const [ak, keys] of isoCharKeys) {
    if (stay.has(ak)) continue;
    for (const k of keys) if (isoCharCache.delete(k)) n++;
    isoCharKeys.delete(ak);
  }
  return n;
}

/** Parede isométrica (alta, do fundo, ou mureta baixa da frente). Âncora no canto de trás do footprint dela. */
export function isoWall(style: WallStyle, spec: IsoWallSpec): Sprite {
  const doors = (spec.doorways ?? []).map((d) => `${d[0]}-${d[1]}`).join(',');
  const key = `${styleKey(style)}|${spec.facing}|${spec.length}|${spec.height}|${spec.thickness}|${spec.low ? 1 : 0}|${doors}|${spec.seed ?? 0}`;
  return isoWallCache.get(key, () =>
    toSprite(
      spec.low
        ? renderLowWall(style, { along: spec.facing === 'south' ? 'x' : 'y', length: spec.length, height: spec.height, thickness: spec.thickness, doorways: spec.doorways })
        : renderIsoWall(style, { facing: spec.facing, length: spec.length, height: spec.height, thickness: spec.thickness, doorways: spec.doorways, seed: spec.seed }),
      true,
    ),
  );
}

/** Itens de parede próprios da visão isométrica (o elevador alto); null = o de sempre. */
export function isoWallSprite(kind: FurnitureKind, _variant: string | undefined, state: number, _seed: number): Sprite | null {
  if (kind !== 'elevator') return null;
  const st = Math.max(0, Math.min(4, Math.round(state)));
  // a cabine do Habbo: a abertura anima pelo relógio (passos de 60 ms)
  const tick = st >= 1 && st <= 3 ? Math.floor(Date.now() / 60) % 33 : 0;
  const habbo = elevatorImage(st, tick);
  if (habbo) return isoWallCache.get(`elevator-habbo|${st}|${tick}`, () => ({ ...layerSprite(habbo), floorMounted: true }));
  return isoWallCache.get(`elevator|${st}`, () => toSprite(renderTallElevator(st), true));
}

/** Carro da rua na visão isométrica. */
export function isoCarSprite(variant: number, dir: 1 | -1): Sprite {
  return isoWallCache.get(`car|${variant % 6}|${dir}`, () => toSprite(renderIsoCar(variant, dir)));
}

/** Onde fica (a partir do centro do tile) e quanto sobe quem senta num assento isométrico; null se não é assento. */
export function isoSeatAnchor(kind: FurnitureKind, variant: string | undefined, facing: Dir): { dx: number; dy: number; lift: number } | null {
  return isoSeatPlacement(kind, variant, facing);
}

export function iconSprite(name: IconName): Sprite {
  return iconCache.get(name, () => toSprite(renderIcon(name)));
}

export function roomTheme(seed: number): RoomTheme {
  return roomThemePure(seed);
}

// ------------------------------------------------------------------ pisos, tapetes e paredes

function tileHash(seed: number, tx: number, ty: number): number {
  let h = Math.imul(tx | 0, 0x9e3779b1) ^ Math.imul(ty | 0, 0x85ebca77) ^ Math.imul(seed | 0, 0xc2b2ae3d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

export function drawFloor(
  ctx: CanvasRenderingContext2D,
  kind: FloorKind,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { seed: number; tint?: string; tint2?: string },
): void {
  // Blocos de 8x8 tiles alinhados à grade do mundo, recortados à área pedida.
  const cx0 = Math.floor(x / CHUNK_PX);
  const cy0 = Math.floor(y / CHUNK_PX);
  const cx1 = Math.ceil((x + w) / CHUNK_PX);
  const cy1 = Math.ceil((y + h) / CHUNK_PX);
  for (let cy = cy0; cy < cy1; cy++) {
    for (let cx = cx0; cx < cx1; cx++) {
      const key = `f|${kind}|${opts.seed}|${opts.tint ?? ''}|${opts.tint2 ?? ''}|${cx}|${cy}`;
      const chunk = floorCache.get(key, () => toCanvas(floorChunk(kind, cx, cy, opts)));
      const px = cx * CHUNK_PX;
      const py = cy * CHUNK_PX;
      const sx = Math.max(0, x - px);
      const sy = Math.max(0, y - py);
      const ex = Math.min(CHUNK_PX, x + w - px);
      const ey = Math.min(CHUNK_PX, y + h - py);
      if (ex <= sx || ey <= sy) continue;
      ctx.drawImage(chunk, sx, sy, ex - sx, ey - sy, px + sx, py + sy, ex - sx, ey - sy);
    }
  }
}

export function drawRug(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, seed: number): void {
  const rw = Math.max(4, Math.round(w));
  const rh = Math.max(4, Math.round(h));
  const key = `${rw}|${rh}|${color}|${seed}`;
  const c = rugCache.get(key, () => toCanvas(renderRug(rw, rh, color, seed)));
  ctx.drawImage(c, Math.round(x), Math.round(y));
}

function styleKey(s: WallStyle): string {
  return `${s.base}|${s.trim ?? ''}|${s.pattern ?? 'plain'}|${s.exterior ? 1 : 0}`;
}

/** Trechos [x0, x1) da parede que não estão em passagens. */
function solidSegments(x: number, w: number, doorways: readonly Doorway[] | undefined): [number, number][] {
  let segs: [number, number][] = [[x, x + w]];
  for (const d of doorways ?? []) {
    const next: [number, number][] = [];
    for (const [a, b] of segs) {
      const da = d.x;
      const db = d.x + d.w;
      if (db <= a || da >= b) {
        next.push([a, b]);
        continue;
      }
      if (da > a) next.push([a, da]);
      if (db < b) next.push([db, b]);
    }
    segs = next;
  }
  return segs;
}

function drawTiled(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  h: number,
  tileFor: (tx: number) => HTMLCanvasElement,
): void {
  for (let tx = Math.floor(x0 / TILE); tx * TILE < x1; tx++) {
    const px = tx * TILE;
    const sx = Math.max(0, x0 - px);
    const ex = Math.min(TILE, x1 - px);
    if (ex <= sx) continue;
    ctx.drawImage(tileFor(tx), sx, 0, ex - sx, h, px + sx, y, ex - sx, h);
  }
}

export function drawWallFace(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, style: WallStyle, opts: { doorways?: Doorway[] } = {}): void {
  const sk = styleKey(style);
  const tileFor = (tx: number) => {
    const variant = tileHash(7, tx, 0) % 4;
    const col = tx & 1;
    return tileCache.get(`w|${sk}|${variant}|${col}`, () => toCanvas(wallFaceTile(style, variant, col)));
  };
  const segs = solidSegments(x, w, opts.doorways);
  const jamb = shade(style.base, -0.14);
  const jambLight = shade(style.base, 0.04);
  const cap = capColor(style);
  for (const [a, b] of segs) {
    drawTiled(ctx, a, b, y, WALL_FACE_H, tileFor);
    // Batentes sombreados nas bordas que encostam numa passagem.
    if (b < x + w) {
      ctx.fillStyle = jamb;
      ctx.fillRect(b - 2, y + WALL_CAP_H, 2, WALL_FACE_H - WALL_CAP_H);
      ctx.fillStyle = shade(cap, -0.08);
      ctx.fillRect(b - 1, y, 1, WALL_CAP_H);
    }
    if (a > x) {
      ctx.fillStyle = jambLight;
      ctx.fillRect(a, y + WALL_CAP_H, 1, WALL_FACE_H - WALL_CAP_H);
      ctx.fillStyle = jamb;
      ctx.fillRect(a + 1, y + WALL_CAP_H, 1, WALL_FACE_H - WALL_CAP_H);
      ctx.fillStyle = shade(cap, 0.06);
      ctx.fillRect(a, y, 1, WALL_CAP_H);
    }
  }
}

export function drawWallTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, style: WallStyle): void {
  const cap = capColor(style);
  ctx.fillStyle = cap;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = shade(cap, 0.08);
  ctx.fillRect(x, y, w, 1);
  if (w > 2) ctx.fillRect(x, y, 1, h);
  ctx.fillStyle = shade(cap, -0.06);
  if (h > 2) ctx.fillRect(x, y + h - 1, w, 1);
  if (w > 2) ctx.fillRect(x + w - 1, y, 1, h);
}

export function drawSouthWall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, style: WallStyle, opts: { doorways?: Doorway[] } = {}): void {
  const sk = styleKey(style);
  const tileFor = (tx: number) => {
    const col = tx & 3;
    return tileCache.get(`s|${sk}|${col}`, () => toCanvas(southWallTile(style, col)));
  };
  const cap = capColor(style);
  for (const [a, b] of solidSegments(x, w, opts.doorways)) {
    drawTiled(ctx, a, b, y, TILE, tileFor);
    if (b < x + w) {
      ctx.fillStyle = shade(cap, -0.08);
      ctx.fillRect(b - 1, y, 1, TILE);
    }
    if (a > x) {
      ctx.fillStyle = shade(cap, 0.08);
      ctx.fillRect(a, y, 1, TILE);
    }
  }
}

// ------------------------------------------------------------------ telas e afins (por quadro)
// drawScreen, drawBoard, drawWindowView e drawClock vêm de ./dynamic (reexportados acima).

/** Para depuração/prévia: tamanho e âncora padrão dos personagens. */
export const CHARACTER_SHEET = { w: CHAR_W, h: CHAR_H } as const;

// Garantia em tempo de compilação de que este módulo cumpre o contrato ArtModule.
const _contract: ArtModule = {
  appearanceFromSeed,
  characterSprite,
  poseFrameCount,
  poseFrameDuration,
  furnitureSprites,
  drawFloor,
  drawRug,
  drawWallFace,
  drawWallTop,
  drawSouthWall,
  drawScreen,
  drawBoard,
  drawWindowView,
  drawClock,
  roomTheme,
  iconSprite,
  avatarCanvas,
  isoFurnitureSprites,
  isoCharacterSprite,
  isoCharacterForget,
  spritePixels,
  isoWall,
  isoWallSprite,
  isoCarSprite,
  isoSeatAnchor,
};
void _contract;

