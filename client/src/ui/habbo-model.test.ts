import { describe, expect, it } from 'vitest';
import { parseFigure } from '../../../shared/appearance';
import catalog from '../art/avatar/habbo-figuredata.json';
import {
  HABBO_TABS,
  defaultFigure,
  findSet,
  formatFigure,
  genderOf,
  isRequired,
  paletteOf,
  parseParts,
  randomFigure,
  setsFor,
  thumbFigure,
  withColor,
  withGender,
  withPiece,
  type HabboCatalog,
  type HabboGender,
} from './habbo-model';

const C: HabboCatalog = catalog;
const GENDERS: HabboGender[] = ['M', 'F'];

/** Toda peça existe, combina com o gênero, tem as cores certas e as obrigatórias estão lá. */
function expectWearable(figure: string, gender: HabboGender): void {
  expect(parseFigure(figure)).toBe(figure);
  const parts = parseParts(figure);
  for (const [type, piece] of parts) {
    const set = findSet(C, type, piece.id);
    expect(set, `${type}-${piece.id}`).not.toBeNull();
    expect([gender, 'U'], `${type}-${piece.id}`).toContain(set!.gender);
    expect(piece.colors).toHaveLength(set!.colors);
    const palette = paletteOf(C, type).map((x) => x.id);
    for (const color of piece.colors) expect(palette).toContain(color);
  }
  for (const { type } of HABBO_TABS) if (isRequired(C, type, gender)) expect(parts.has(type), type).toBe(true);
}

describe('catálogo', () => {
  it('tem peças das 13 categorias para os dois gêneros', () => {
    expect(HABBO_TABS).toHaveLength(13);
    for (const { type } of HABBO_TABS) {
      for (const g of GENDERS) expect(setsFor(C, type, g).length, `${type} ${g}`).toBeGreaterThan(0);
      expect(paletteOf(C, type).length, type).toBeGreaterThan(0);
    }
  });

  it('as figuras padrão vestem o próprio gênero', () => {
    for (const g of GENDERS) expectWearable(defaultFigure(g), g);
  });
});

describe('figura', () => {
  it('lê e monta de volta, na ordem das categorias', () => {
    const f = 'hd-180-1.hr-828-45.ch-3030-92-1408';
    expect(formatFigure(parseParts(f))).toBe(f);
    expect(formatFigure(parseParts('lg-270-82.hd-180-1'))).toBe('hd-180-1.lg-270-82');
  });

  it('vestir uma peça de duas cores completa a segunda e mantém a primeira', () => {
    const two = setsFor(C, 'ch', 'M').find((s) => s.colors === 2)!;
    const f = withPiece(C, defaultFigure('M'), 'ch', two.id, 'M');
    expect(parseParts(f).get('ch')!.colors).toHaveLength(2);
    expect(parseParts(f).get('ch')!.colors[0]).toBe(92);
    expectWearable(f, 'M');
  });

  it('só tira o que não é obrigatório', () => {
    const f = defaultFigure('M');
    expect(withPiece(C, f, 'hr', null, 'M')).not.toContain('hr-');
    for (const type of ['hd', 'ch', 'lg']) expect(withPiece(C, f, type, null, 'M')).toBe(f);
  });

  it('troca só a cor pedida', () => {
    expect(withColor('hd-180-1.ch-3030-92-82', 'ch', 1, 1408)).toBe('hd-180-1.ch-3030-92-1408');
    expect(withColor('hd-180-1', 'ha', 0, 92)).toBe('hd-180-1');
  });

  it('descobre o gênero e troca sem deixar peça do outro', () => {
    expect(genderOf(C, defaultFigure('F'), 'M')).toBe('F');
    expect(genderOf(C, '', 'F')).toBe('F');
    const f = withGender(C, defaultFigure('M'), 'F');
    expectWearable(f, 'F');
    expect(genderOf(C, f, 'M')).toBe('F');
    expect(parseParts(f).get('ch')!.colors).toEqual([92]);
    expect(parseParts(f).has('hr')).toBe(true);
    expectWearable(withGender(C, f, 'M'), 'M');
  });

  it('o figure de exemplo vira feminino de camisa', () => {
    const f = withGender(C, 'hd-180-1.hr-828-45.ch-665-92', 'F');
    expect(parseParts(f).get('ch')!.id).toBe(665);
    expectWearable(f, 'F');
  });

  it('o sorteio sempre sai vestível e dentro do limite da figura', () => {
    let seed = 7;
    const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) expectWearable(randomFigure(C, GENDERS[i % 2], rng), GENDERS[i % 2]);
    for (const g of GENDERS) expectWearable(randomFigure(C, g, () => 0.999999), g);
    for (const g of GENDERS) expectWearable(randomFigure(C, g, () => 0), g);
  });

  it('a miniatura leva a cabeça de quem edita e a peça', () => {
    const set = findSet(C, 'ch', 3030)!;
    expect(thumbFigure(C, 'hd-180-8.hr-828-45', 'ch', set, 'M')).toMatch(/^hd-180-8\.ch-3030-\d+$/);
    expect(thumbFigure(C, '', 'ch', set, 'M')).toBe('hd-180-1.ch-3030-92');
  });
});
