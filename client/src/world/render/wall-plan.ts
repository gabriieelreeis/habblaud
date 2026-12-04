// Onde fica cada parede de uma área no plano isométrico e como pintá-la. Puro: usado pelo renderizador e pelos testes
// da camada estática.
import { TILE, type IsoWallSpec } from '../../art/api';
import { LOW_WALL_H, WALL_H, WALL_T, type WallPlane } from '../iso';
import type { AreaLayout, WallSegment } from '../layout/types';

export interface WallPlan {
  seg: WallSegment;
  plane: WallPlane;
  spec: IsoWallSpec;
  /** Espessura da caixa de cada fatia (px de mundo). */
  thick: number;
  /** Parede alta do fundo; senão, mureta baixa. */
  tall: boolean;
}

/** Distância do começo do trecho sul até a linha da mureta. */
const SOUTH_LINE = TILE / 2 - 2;

/** Vãos em px a partir do começo `a0` da parede. */
function doorsOf(seg: { doorways?: { x: number; w: number }[] }, a0: number): [number, number][] {
  return (seg.doorways ?? []).map((d) => [d.x - a0, d.x - a0 + d.w]);
}

/**
 * Paredes de uma área: a face do fundo e a lateral oeste ficam altas; a frente (sul), a lateral leste e as divisórias
 * viram mureta baixa, para dar para ver dentro.
 *
 * Todas têm a mesma espessura e ficam dentro do retângulo da área, com as laterais rentes às bordas: salas vizinhas se
 * encostam sem vão. Cada quadrado de canto é de uma parede só (noroeste e sudoeste: a lateral alta; nordeste: a face;
 * sudeste: a mureta sul).
 */
export function wallPlan(layout: AreaLayout): WallPlan[] {
  const left = layout.rect.x * TILE;
  const right = left + layout.rect.w * TILE;
  const centerX = (left + right) / 2;
  const faceBase = Math.min(...layout.walls.filter((w) => w.kind === 'face').map((w) => w.y + 2 * TILE), Infinity);
  const southTop = Math.min(...layout.walls.filter((w) => w.kind === 'south').map((w) => w.y + SOUTH_LINE), Infinity);
  const caps = layout.walls.filter((w) => w.kind === 'cap' && w.h >= w.w);
  const hasWest = caps.some((c) => c.kind === 'cap' && c.x + c.w / 2 < centerX);
  /** Trecho horizontal: o que chega à lateral vai até a borda da área (a oeste, até a parede alta). */
  const span = (seg: { x: number; w: number }): [number, number] => {
    const touches = (west: boolean) => caps.some((c) => c.kind === 'cap' && (west ? c.x + c.w === seg.x : c.x === seg.x + seg.w));
    const a0 = touches(true) || (hasWest && seg.x === left) ? left + WALL_T : seg.x;
    const a1 = touches(false) ? right : seg.x + seg.w;
    return [a0, a1];
  };
  const out: WallPlan[] = [];
  for (const seg of layout.walls) {
    if (seg.kind === 'face') {
      const [a0, a1] = span(seg);
      const plane: WallPlane = { facing: 'south', at: seg.y + 2 * TILE, a0, a1 };
      out.push({ seg, plane, spec: { facing: 'south', length: a1 - a0, height: WALL_H, thickness: WALL_T, doorways: doorsOf(seg, a0), seed: Math.round(seg.x) }, thick: WALL_T, tall: true });
    } else if (seg.kind === 'south') {
      const [a0, a1] = span(seg);
      const plane: WallPlane = { facing: 'south', at: seg.y + SOUTH_LINE + WALL_T, a0, a1 };
      out.push({ seg, plane, spec: { facing: 'south', low: true, length: a1 - a0, height: LOW_WALL_H, thickness: WALL_T, doorways: doorsOf(seg, a0) }, thick: WALL_T, tall: false });
    } else if (seg.h >= seg.w) {
      // lateral: a oeste vira parede alta voltada para leste; a leste, mureta baixa
      const west = seg.x + seg.w / 2 < centerX;
      const end = seg.y + seg.h;
      const y0 = Number.isFinite(faceBase) ? Math.max(seg.y, west ? faceBase - WALL_T : faceBase) : seg.y;
      const meetsSouth = Number.isFinite(southTop) && end >= southTop;
      const y1 = meetsSouth ? southTop + (west ? WALL_T : 0) : end;
      if (y1 - y0 < 2) continue;
      const plane: WallPlane = { facing: 'east', at: west ? left + WALL_T : right, a0: y0, a1: y1 };
      const spec: IsoWallSpec = west
        ? { facing: 'east', length: y1 - y0, height: WALL_H, thickness: WALL_T, seed: Math.round(seg.x) }
        : { facing: 'east', low: true, length: y1 - y0, height: LOW_WALL_H, thickness: WALL_T };
      out.push({ seg, plane, spec, thick: WALL_T, tall: west });
    } else {
      const plane: WallPlane = { facing: 'south', at: seg.y + seg.h / 2 + 2, a0: seg.x, a1: seg.x + seg.w };
      out.push({ seg, plane, spec: { facing: 'south', low: true, length: seg.w, height: LOW_WALL_H, thickness: WALL_T }, thick: WALL_T, tall: false });
    }
  }
  return out;
}
