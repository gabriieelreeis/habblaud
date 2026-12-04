import { describe, expect, it } from 'vitest';
import { HABBO_WALL } from './furni/habbo-wall-map';
import { drawBoard } from './dynamic';

function record(r: { x: number; y: number; w: number; h: number }, statuses: ('pending' | 'in_progress' | 'completed')[]) {
  const rects: { x: number; y: number; w: number; h: number; c: string }[] = [];
  let k = 1;
  let dx = 0;
  let dy = 0;
  const ctx = {
    fillStyle: '',
    save() {},
    restore() {},
    translate(x: number, y: number) { dx = x; dy = y; },
    scale(s: number) { k = s; },
    fillRect(x: number, y: number, w: number, h: number) { rects.push({ x: dx + x * k, y: dy + y * k, w: w * k, h: h * k, c: this.fillStyle }); },
  };
  drawBoard(ctx as unknown as CanvasRenderingContext2D, r, statuses.map((status) => ({ status })), 0);
  return rects;
}

describe('quadro branco do Habbo', () => {
  const board = (HABBO_WALL.whiteboard as { rects: Record<string, { x: number; y: number; w: number; h: number }> }).rects.board;

  it('o kanban cobre a área viva do quadro inteira e não sai dela', () => {
    const drawn = record(board, ['pending', 'in_progress', 'completed']);
    expect(drawn[0].c).toBe('#fbfcfd');
    expect(drawn[0].w).toBeGreaterThanOrEqual(board.w - 3);
    expect(drawn[0].h).toBeGreaterThanOrEqual(board.h - 3);
    for (const d of drawn) {
      expect(d.x).toBeGreaterThanOrEqual(board.x);
      expect(d.y).toBeGreaterThanOrEqual(board.y);
      expect(d.x + d.w).toBeLessThanOrEqual(board.x + board.w + 2);
      expect(d.y + d.h).toBeLessThanOrEqual(board.y + board.h + 2);
    }
  });

  it('os post-its são grandes o bastante para ler e o excesso vira pontinhos', () => {
    const notes = record(board, Array(15).fill('pending')).filter((d) => d.w > 8 && d.w < 14);
    expect(notes.length).toBeGreaterThanOrEqual(8);
    expect(record(board, Array(15).fill('pending')).some((d) => d.c === '#9aa4b2')).toBe(true);
  });
});
