// Regras puras da câmera do mundo.
import { describe, expect, it } from 'vitest';
import { Camera, renderDpr } from './camera';
import { RASTER, rasterFromQuery } from './constants';

describe('renderDpr', () => {
  it('usa a densidade da tela, de 1 a 3', () => {
    expect(renderDpr(2, false)).toBe(2);
    expect(renderDpr(4, false)).toBe(3);
    expect(renderDpr(undefined, false)).toBe(1);
    expect(renderDpr(0.5, false)).toBe(1);
  });
  it('economia de energia: 1 com zoom ≥ 0,7; mais densidade só abaixo disso, até a da tela', () => {
    expect(renderDpr(3, true)).toBe(1);
    expect(renderDpr(3, true, 2)).toBe(1);
    expect(renderDpr(3, true, 0.77)).toBe(1);
    expect(renderDpr(3, true, 0.35)).toBe(2);
    expect(renderDpr(3, true, 0.2)).toBe(3);
    expect(renderDpr(2, true, 0.2)).toBe(2);
    expect(renderDpr(1, true, 0.2)).toBe(1);
  });
});

describe('níveis de zoom nítidos', () => {
  it.each([1, 1.5, 2, 3])('com dpr %s, cada amostra da camada cobre pixels inteiros do dispositivo', (dpr) => {
    const camera = new Camera();
    camera.dpr = dpr;
    for (const z of camera.levels().filter((l) => l >= (RASTER / dpr) * 0.99 && !(dpr === 3 && l === 1))) {
      const per = (z * dpr) / RASTER;
      expect(Math.abs(per - Math.round(per)), `zoom ${z}`).toBeLessThan(0.01);
    }
    expect(camera.snapZoom(2.3)).toBe(camera.levels().reduce((a, b) => (Math.abs(b - 2.3) < Math.abs(a - 2.3) ? b : a)));
  });

  it('a resolução da camada vem da consulta e só aceita 1 a 4', () => {
    expect(rasterFromQuery('')).toBe(2);
    expect(rasterFromQuery('?raster=1')).toBe(1);
    expect(rasterFromQuery('?raster=9')).toBe(2);
    expect(rasterFromQuery('?x=1&raster=3')).toBe(3);
  });
});
