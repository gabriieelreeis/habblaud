import { describe, expect, it } from 'vitest';
import { renderIsoWall } from '../../art/iso/walls';
import { WALL_T, isoX, type Box } from '../iso';
import { assembleBuilding } from '../layout/building';
import { layoutProjectRoom } from '../layout/room';
import { roomTheme } from '../../art/theme';
import { TILE } from '../constants';
import { wallPlan, type WallPlan } from './wall-plan';

const boxOf = ({ plane, thick }: WallPlan): Box =>
  plane.facing === 'south' ? { x0: plane.a0, y0: plane.at - thick, x1: plane.a1, y1: plane.at } : { x0: plane.at - thick, y0: plane.a0, x1: plane.at, y1: plane.a1 };
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const touch = (a: Box, b: Box) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

const rooms = [0, 1, 2, 3, 4].map((slot) => layoutProjectRoom({ id: `sala${slot}`, slot, seed: slot * 7 + 1 }, roomTheme(slot)));
const building = assembleBuilding(5, rooms);
const areas = [...building.core, ...building.rooms];

describe('emendas das paredes', () => {
  it('as paredes de uma área não se sobrepõem, têm a mesma espessura e não saem dela', () => {
    for (const area of areas) {
      const plan = wallPlan(area);
      const boxes = plan.map(boxOf);
      for (const p of plan) expect(p.thick).toBe(WALL_T);
      boxes.forEach((a, i) => {
        expect(a.x0).toBeGreaterThanOrEqual(area.rect.x * TILE);
        expect(a.x1).toBeLessThanOrEqual((area.rect.x + area.rect.w) * TILE);
        for (const b of boxes.slice(i + 1)) expect(overlap(a, b), `${area.id} ${JSON.stringify([a, b])}`).toBe(false);
      });
    }
  });

  it('toda ponta de parede lateral fecha o canto com a parede do fundo e com a da frente, nas bordas da área', () => {
    for (const area of areas) {
      const plan = wallPlan(area);
      const across = plan.filter((p) => p.plane.facing === 'south').map(boxOf);
      const sides = plan.filter((p) => p.plane.facing === 'east');
      expect(sides.map((p) => boxOf(p).x0).sort((a, b) => a - b)).toEqual([area.rect.x * TILE, (area.rect.x + area.rect.w) * TILE - WALL_T]);
      for (const side of sides) {
        const b = boxOf(side);
        expect(across.filter((a) => touch(a, b)).length, `${area.id} ${JSON.stringify(b)}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('a ponta da parede alta é fechada, sem miolo vazio', () => {
    const style = { base: '#eeeeee' };
    const south = renderIsoWall(style, { facing: 'south', length: 32, height: 64, thickness: WALL_T });
    // meio da face leste da ponta: x = comprimento, y = meia espessura, a meia altura
    const x = south.ax + isoX(32, WALL_T / 2) * (1 / (south.scale ?? 1));
    const y = south.ay + ((32 + WALL_T / 2) / 2 - 32) / (south.scale ?? 1);
    // pixels da folha: x e y já vêm na resolução do sprite
    const alpha = south.buf.data[(Math.floor(y) * south.buf.w + Math.floor(x)) * 4 + 3];
    expect(alpha).toBe(255);
  });
});
