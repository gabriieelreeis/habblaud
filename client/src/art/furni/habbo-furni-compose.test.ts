import { describe, expect, it } from 'vitest';
import { availableDirection, composeFurni, furniPieces, halveFrame, parseFurni, type Pixels } from './habbo-furni-compose';

// XML inventado no formato dos mobis: nenhuma arte de terceiros aqui.
const spec = parseFurni({
  assets:
    '<assets><asset name="x_64_a_2_0" x="2" y="1"/><asset name="x_64_b_2_0" x="2" y="2"/><asset name="x_64_a_4_0" flipH="1" source="x_64_a_2_0" x="2" y="1"/><asset name="x_64_sd_2_0" x="1" y="0"/></assets>',
  visualization:
    '<visualizationData><graphics><visualization size="64" layerCount="2"><layers><layer id="1" z="600"/></layers><directions><direction id="2"><layer id="0" z="-10"/></direction><direction id="4"/></directions></visualization></graphics></visualizationData>',
  logic: '<objectData><model><dimensions x="3" y="1" z="1"/></model></objectData>',
});

const dot = (r: number): Pixels => ({ width: 1, height: 1, rgba: Uint8ClampedArray.from([r, 0, 0, 255]) });

describe('mobi do Habbo', () => {
  it('lê o tamanho e ordena as camadas por profundidade, com a sombra antes', () => {
    expect([spec.width, spec.length, spec.layerCount]).toEqual([3, 1, 2]);
    const pieces = furniPieces(spec, 'x', 2);
    expect(pieces.map((p) => [p.shadow, p.z])).toEqual([
      [true, -Infinity],
      [false, -10],
      [false, 600],
    ]);
  });

  it('separa o que fica na frente de quem senta e posiciona pelo ponto de apoio', () => {
    const pieces = furniPieces(spec, 'x', 2).filter((p) => !p.shadow);
    const frame = composeFurni(pieces, (source) => dot(source.includes('_a_') ? 10 : 20), true)!;
    expect([frame.ax, frame.ay, frame.base.width, frame.base.height]).toEqual([2, 2, 1, 2]);
    expect([...frame.base.rgba.subarray(4, 8)]).toEqual([10, 0, 0, 255]);
    expect([...frame.front!.rgba.subarray(0, 4)]).toEqual([20, 0, 0, 255]);
    expect(composeFurni(pieces, () => dot(1), false)!.front).toBeUndefined();
    expect(composeFurni(pieces, () => null, true)).toBeNull();
  });

  it('num mobi de dois tiles, mede a profundidade a partir do tile da peça', () => {
    const front = (z: number, tiles: number) => !!composeFurni([{ ...furniPieces(spec, 'x', 2)[1], z }], () => dot(1), true, tiles)!.front;
    expect([-1, 30, 500, 999, 1000, 1030, 1500].map((z) => front(z, 2))).toEqual([false, true, true, false, false, true, true]);
    expect(front(1000, 1)).toBe(true);
  });

  it('espelhado, apoia pelo outro lado', () => {
    const frame = composeFurni(furniPieces(spec, 'x', 4), () => dot(1), false)!;
    expect(frame.ax).toBe(-1);
  });

  it('usa a direção mais próxima que tem imagem', () => {
    expect(availableDirection(spec, 'x', 2)).toBe(2);
    expect(availableDirection(spec, 'x', 0)).toBe(4);
    expect(availableDirection(spec, 'x', 6)).toBe(2);
  });
});

describe('cor, luz e redução', () => {
  const colored = parseFurni({
    assets: '<assets><asset name="y_64_a_2_0" x="0" y="0"/><asset name="y_64_b_2_0" x="-1" y="0"/></assets>',
    visualization:
      '<visualizationData><graphics><visualization size="64" layerCount="2"><layers><layer id="1" z="1" ink="ADD"/></layers><directions><direction id="2"/></directions><colors><color id="2"><colorLayer id="0" color="000000"/></color><color id="1"><colorLayer id="0" color="80FFFF"/></color></colors></visualization></graphics></visualizationData>',
    logic: '<objectData><model><dimensions x="1" y="1" z="1"/></model></objectData>',
  });
  const pixel = (...rgba: number[]): Pixels => ({ width: 1, height: 1, rgba: Uint8ClampedArray.from(rgba) });

  it('pinta com a primeira cor do mobi, ou com a pedida', () => {
    const base = (color?: number) => {
      const pieces = furniPieces(colored, 'y', 2, 0, 64, color).slice(0, 1);
      return [...composeFurni(pieces, () => pixel(200, 100, 50, 255), false)!.base.rgba];
    };
    expect(base()).toEqual([100, 100, 50, 255]);
    expect(base(2)).toEqual([0, 0, 0, 255]);
  });

  it('a camada de luz não pinta onde não há mobi embaixo', () => {
    const frame = composeFurni(furniPieces(colored, 'y', 2), (source) => pixel(source.includes('_b_') ? 90 : 10, 0, 0, 255), false)!;
    expect(frame.base.width).toBe(2);
    expect([...frame.base.rgba]).toEqual([5, 0, 0, 255, 0, 0, 0, 0]);
  });

  it('reduz à metade guardando o contorno, sem pixel solto, com o apoio num pixel inteiro', () => {
    const rgba = new Uint8ClampedArray(4 * 2 * 4);
    rgba.set([200, 200, 200, 255], 0);
    rgba.set([10, 10, 10, 255], 4);
    rgba.set([200, 200, 200, 255], 8);
    const small = halveFrame({ width: 4, height: 2, rgba }, 2, 0);
    expect([small.ax, small.ay, small.pixels.width, small.pixels.height]).toEqual([1, 0, 2, 1]);
    expect([...small.pixels.rgba]).toEqual([10, 10, 10, 255, 0, 0, 0, 0]);
    expect(halveFrame({ width: 4, height: 2, rgba }, 3, 1).ax).toBe(2);
  });
});
