import { describe, expect, it } from 'vitest';
import { layoutCafe } from './core';
import { furnitureFacing } from './facing';

describe('copa', () => {
  const area = layoutCafe();
  const count = (kind: string) => area.spots.filter((s) => s.kind === kind).length;

  it('mantém café, água, lanche, geladeira, pia e os lugares para sentar', () => {
    expect([count('coffee'), count('water'), count('snack'), count('fridge'), count('sink'), count('talk')]).toEqual([2, 1, 1, 1, 1, 2]);
    expect(count('cafe_seat')).toBe(16);
  });

  it('a ilha tem banqueta de bar dos dois lados, de frente para ela', () => {
    const island = area.furniture.filter((f) => f.kind === 'counter' && f.ty - area.rect.y === 6);
    expect(island).toHaveLength(6);
    const stools = area.furniture.filter((f) => f.kind === 'stool');
    expect(stools).toHaveLength(12);
    expect(stools.every((f) => f.variant === 'bar')).toBe(true);
    for (const stool of stools) expect(furnitureFacing(area, stool)).toBe(stool.ty - area.rect.y === 5 ? 'down' : 'up');
  });
});
