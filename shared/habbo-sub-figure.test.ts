import { describe, expect, it } from 'vitest';
import { parseFigure } from './appearance';
import { subFigure } from './habbo-sub-figure';

describe('subFigure', () => {
  it('é estável: o mesmo id sempre dá a mesma figura válida', () => {
    for (const id of ['s1:abc', 's1:def', '.codex:t2', 'acc:session:agent', '']) {
      const figure = subFigure(id);
      expect(subFigure(id)).toBe(figure);
      expect(parseFigure(figure)).toBe(figure);
    }
  });

  it('sorteia entre as figuras disponíveis', () => {
    const figures = new Set<string>();
    for (let i = 0; i < 300; i++) figures.add(subFigure(`session:agent-${i}`));
    expect(figures.size).toBeGreaterThan(10);
  });
});
