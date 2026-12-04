import { describe, expect, it } from 'vitest';
import { TILE } from '../../art/api';
import { HABBO_WALL, wallChoice } from '../../art/furni/habbo-wall-map';
import { FURNI_SCALE } from '../../art/furni/habbo-furni';
import { splitSignName } from './sign-name';

describe('placa com o nome da sala', () => {
  const sign = HABBO_WALL.sign as unknown as { shrink: number; rects: { sign: { w: number; h: number } } };

  it('é pouco mais da metade da lousa e a área do nome ainda cabe duas linhas no zoom 2', () => {
    expect(wallChoice('sign', undefined)).toBeTruthy();
    expect(sign.shrink).toBeLessThanOrEqual(0.6);
    expect(sign.rects.sign.h * sign.shrink * FURNI_SCALE * 2).toBeGreaterThanOrEqual(18);
    // pouco mais de 2 tiles de largura: fica entre o quadro e a TV
    expect(sign.rects.sign.w * sign.shrink * FURNI_SCALE).toBeLessThanOrEqual(2.2 * TILE);
  });

  it('quebra nomes longos no lugar natural', () => {
    expect(splitSignName('ReisCorp')).toEqual(['Reis', 'Corp']);
    expect(splitSignName('app-dhara-rdo')).toEqual(['app-', 'dhara-rdo']);
    expect(splitSignName('Beneficiamento')).toEqual(['Benefic', 'iamento']);
    expect(splitSignName('app')).toEqual(['app']);
  });
});
