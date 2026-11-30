// Regras do editor de visual com as peças do Habbo (puro, sem DOM): lê e monta a figura (`hd-180-1.ch-3030-92`), o
// que cada gênero pode vestir, cores, peças obrigatórias, sorteio e a figura das miniaturas. O catálogo é a cópia
// compacta do figuredata (scripts/habbo-figuredata.ts).
import { tr } from '../../../shared/i18n';

export type HabboGender = 'M' | 'F';

export interface HabboCatalog {
  /** [id da cor, hex, é de clube] por paleta. */
  palettes: Record<string, (string | number)[][]>;
  /** `required`: obrigatória para [masculino, feminino]; `sets`: [id, gênero (M, F ou U), clube, quantas cores]. */
  types: Record<string, { palette: string; required: number[]; sets: (string | number)[][] }>;
}

export interface HabboColor {
  id: number;
  hex: string;
  club: boolean;
}

export interface HabboSet {
  id: number;
  gender: HabboGender | 'U';
  club: boolean;
  colors: number;
}

export interface HabboPiece {
  id: number;
  colors: number[];
}

export const HABBO_TABS: readonly { type: string; label: string }[] = [
  { type: 'hd', label: tr('Rosto e pele') },
  { type: 'hr', label: tr('Cabelo') },
  { type: 'ha', label: tr('Chapéu') },
  { type: 'he', label: tr('Enfeite de cabeça') },
  { type: 'ea', label: tr('Óculos') },
  { type: 'fa', label: tr('Acessório de rosto') },
  { type: 'cc', label: tr('Jaqueta') },
  { type: 'ch', label: tr('Camisa') },
  { type: 'ca', label: tr('Acessório do peito') },
  { type: 'cp', label: tr('Estampa') },
  { type: 'wa', label: tr('Cinto') },
  { type: 'lg', label: tr('Calça') },
  { type: 'sh', label: tr('Sapato') },
];

const ORDER = HABBO_TABS.map((t) => t.type);

/** Categorias cuja miniatura mostra só a cabeça. */
export const HEAD_TYPES: ReadonlySet<string> = new Set(['hd', 'hr', 'ha', 'he', 'ea', 'fa']);

/** O que veste quem ainda não escolheu: cabeça, cabelo, camisa e calça de cada gênero, sem clube quando há. */
const DEFAULTS: Record<HabboGender, readonly [string, HabboPiece][]> = {
  M: [
    ['hd', { id: 180, colors: [1] }],
    ['hr', { id: 828, colors: [45] }],
    ['ch', { id: 3030, colors: [92] }],
    ['lg', { id: 270, colors: [82] }],
  ],
  F: [
    ['hd', { id: 600, colors: [1] }],
    ['hr', { id: 515, colors: [45] }],
    ['ch', { id: 665, colors: [92] }],
    ['lg', { id: 710, colors: [82] }],
  ],
};

export function parseParts(figure: string): Map<string, HabboPiece> {
  const out = new Map<string, HabboPiece>();
  for (const part of figure.split('.')) {
    const [type, id, ...colors] = part.split('-');
    if (type && id) out.set(type, { id: Number(id), colors: colors.map(Number) });
  }
  return out;
}

export function formatFigure(parts: ReadonlyMap<string, HabboPiece>): string {
  const rank = (t: string) => (ORDER.includes(t) ? ORDER.indexOf(t) : ORDER.length);
  return [...parts]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([type, p]) => [type, p.id, ...p.colors].join('-'))
    .join('.');
}

const toSet = ([id, gender, club, colors]: (string | number)[]): HabboSet => ({
  id: Number(id),
  gender: gender as HabboSet['gender'],
  club: !!club,
  colors: Number(colors),
});

export function findSet(c: HabboCatalog, type: string, id: number): HabboSet | null {
  const raw = c.types[type]?.sets.find((s) => s[0] === id);
  return raw ? toSet(raw) : null;
}

const fits = (set: HabboSet, gender: HabboGender): boolean => set.gender === 'U' || set.gender === gender;

export function setsFor(c: HabboCatalog, type: string, gender: HabboGender): HabboSet[] {
  return (c.types[type]?.sets ?? []).map(toSet).filter((s) => fits(s, gender));
}

export function paletteOf(c: HabboCatalog, type: string): HabboColor[] {
  return (c.palettes[c.types[type]?.palette ?? ''] ?? []).map(([id, hex, club]) => ({ id: Number(id), hex: `#${hex}`, club: !!club }));
}

export function isRequired(c: HabboCatalog, type: string, gender: HabboGender): boolean {
  return !!c.types[type]?.required[gender === 'M' ? 0 : 1];
}

/** O gênero que a figura já tem (a primeira peça que não é unissex, começando pela cabeça). */
export function genderOf(c: HabboCatalog, figure: string, fallback: HabboGender): HabboGender {
  const parts = parseParts(figure);
  for (const type of ['hd', ...ORDER]) {
    const piece = parts.get(type);
    const gender = piece && findSet(c, type, piece.id)?.gender;
    if (gender === 'M' || gender === 'F') return gender;
  }
  return fallback;
}

export function defaultFigure(gender: HabboGender): string {
  return formatFigure(new Map(DEFAULTS[gender]));
}

/** `count` cores para a peça: mantém as que já estavam e completa com as primeiras livres da paleta. */
function fillColors(c: HabboCatalog, type: string, count: number, previous: readonly number[] = []): number[] {
  const palette = paletteOf(c, type);
  const valid = new Set(palette.map((x) => x.id));
  const free = palette.filter((x) => !x.club);
  return Array.from({ length: count }, (_, i) => (valid.has(previous[i]) ? previous[i] : (free[i % free.length] ?? palette[0]).id));
}

/** Veste a peça (ou tira a categoria, com `id` null e se ela não for obrigatória). */
export function withPiece(c: HabboCatalog, figure: string, type: string, id: number | null, gender: HabboGender): string {
  const parts = parseParts(figure);
  if (id === null) {
    if (isRequired(c, type, gender)) return figure;
    parts.delete(type);
  } else {
    const set = findSet(c, type, id);
    if (!set) return figure;
    parts.set(type, { id, colors: fillColors(c, type, set.colors, parts.get(type)?.colors) });
  }
  return formatFigure(parts);
}

export function withColor(figure: string, type: string, index: number, color: number): string {
  const parts = parseParts(figure);
  const piece = parts.get(type);
  if (!piece) return figure;
  const colors = [...piece.colors];
  colors[index] = color;
  parts.set(type, { id: piece.id, colors });
  return formatFigure(parts);
}

/**
 * Troca o gênero: sai o que é só do outro (o Habbo não desenha peça que não combina com a cabeça) e entra o padrão no
 * lugar do que é obrigatório, com as mesmas cores.
 */
export function withGender(c: HabboCatalog, figure: string, gender: HabboGender): string {
  const parts = parseParts(figure);
  const defaults = new Map(DEFAULTS[gender]);
  for (const [type, piece] of parts) {
    const set = findSet(c, type, piece.id);
    if (set && !fits(set, gender)) parts.delete(type);
  }
  const before = parseParts(figure);
  for (const type of ORDER) {
    // o cabelo não é obrigatório, mas quem tinha um continua com cabelo
    if (parts.has(type) || (!isRequired(c, type, gender) && !(type === 'hr' && before.has('hr')))) continue;
    const fallback = defaults.get(type);
    const set = fallback && findSet(c, type, fallback.id);
    if (fallback && set) parts.set(type, { id: fallback.id, colors: fillColors(c, type, set.colors, before.get(type)?.colors ?? fallback.colors) });
  }
  return formatFigure(parts);
}

/** Chance de cada categoria opcional aparecer no sorteio. */
const CHANCE: Record<string, number> = { hr: 0.95, sh: 0.95, ha: 0.2, he: 0.1, ea: 0.2, fa: 0.1, cc: 0.25, ca: 0.15, cp: 0.1, wa: 0.15 };

export function randomFigure(c: HabboCatalog, gender: HabboGender, rng: () => number = Math.random): string {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const parts = new Map<string, HabboPiece>();
  for (const type of ORDER) {
    if (!isRequired(c, type, gender) && rng() >= (CHANCE[type] ?? 0)) continue;
    const sets = setsFor(c, type, gender);
    if (!sets.length) continue;
    const set = pick(sets);
    const palette = paletteOf(c, type);
    parts.set(type, { id: set.id, colors: Array.from({ length: set.colors }, () => pick(palette).id) });
  }
  return formatFigure(parts);
}

/** Figura da miniatura: a peça, nas cores escolhidas, sobre a cabeça de quem está sendo editado. */
export function thumbFigure(c: HabboCatalog, figure: string, type: string, set: HabboSet, gender: HabboGender): string {
  const current = parseParts(figure || defaultFigure(gender));
  const colors = fillColors(c, type, set.colors, current.get(type)?.colors);
  const head = current.get('hd') ?? new Map(DEFAULTS[gender]).get('hd')!;
  // na miniatura da cabeça entram só a peça e o tom de pele
  const parts = new Map<string, HabboPiece>([['hd', head]]);
  parts.set(type, { id: set.id, colors });
  return formatFigure(parts);
}
