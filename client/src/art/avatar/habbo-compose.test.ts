import { describe, expect, it } from 'vitest';
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  choicesFor,
  composeFigure,
  decodeBitmap,
  drawOrder,
  figureParts,
  findLayer,
  libraryOf,
  parseFigureData,
  parseFigureMap,
  parseManifest,
  parseSwf,
  type Layer,
} from './habbo-compose';

async function pipe(data: Uint8Array, through: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(through)).arrayBuffer());
}
const inflate = (d: Uint8Array) => pipe(d, new DecompressionStream('deflate'));

// Dados inventados, no formato dos arquivos do Habbo: nenhuma arte de terceiros aqui.
const FIGUREDATA =
  '<figuredata><colors><palette id="1"><color id="5" index="0" club="0" selectable="1">804020</color></palette></colors><sets>' +
  '<settype type="hd" paletteid="1"><set id="1" gender="U"><part id="1" type="hd" colorable="1" colorindex="1"/><part id="1" type="ey" colorable="1" colorindex="1"/></set></settype>' +
  '<settype type="ha" paletteid="1"><set id="9" gender="U"><part id="3" type="ha" colorable="0" colorindex="0"/><hiddenlayers><layer parttype="hr"/></hiddenlayers></set></settype>' +
  '<settype type="hr" paletteid="1"><set id="2" gender="U"><part id="7" type="hr" colorable="0" colorindex="0"/><part id="7" type="hrb" colorable="0" colorindex="0"/></set></settype>' +
  '</sets></figuredata>';
const FIGUREMAP = '<map><lib id="heads" revision="1"><part id="1" type="hd"/></lib><lib id="hair" revision="1"><part id="7" type="hr"/></lib></map>';

describe('catálogo das peças', () => {
  const data = parseFigureData(FIGUREDATA);
  const map = parseFigureMap(FIGUREMAP);

  it('tinge a pele, nunca os olhos', () => {
    expect(figureParts(data, 'hd-1-5')).toEqual([
      { type: 'hd', id: '1', color: '804020' },
      { type: 'ey', id: '1', color: undefined },
    ]);
  });

  it('o chapéu esconde o cabelo e a figura ignora peça desconhecida', () => {
    expect(figureParts(data, 'hr-2.ha-9').map((p) => p.type)).toEqual(['hrb', 'ha']);
    expect(figureParts(data, 'hr-999.zz-1')).toEqual([]);
  });

  it('a parte de trás do cabelo vem da biblioteca da frente', () => {
    expect(libraryOf(map, { type: 'hrb', id: '7' })).toBe('hair');
  });

  it('lê deslocamentos e apelidos do manifesto', () => {
    const m = parseManifest(
      "<manifest><assets><asset name='h_std_hd_1_2_0' mimeType='image/png'><param key='offset' value='-4,9' /></asset></assets><aliases><alias name='h_std_hd_1_4_0' link='h_std_hd_1_2_0' fliph='1'/></aliases></manifest>",
    );
    expect(m.offsets.get('h_std_hd_1_2_0')).toEqual([-4, 9]);
    expect(m.aliases.get('h_std_hd_1_4_0')).toEqual({ link: 'h_std_hd_1_2_0', flip: true });
  });
});

describe('leitura do .swf', () => {
  const tag = (code: number, body: number[]): number[] => {
    const head = (code << 6) | 63;
    const n = body.length;
    return [head & 255, head >> 8, n & 255, (n >> 8) & 255, 0, 0, ...body];
  };

  it('acha os símbolos e decodifica o bitmap com transparência', async () => {
    // 2 x 1: um pixel vermelho meio transparente (com a cor já multiplicada) e um vazio
    const pixels = [...(await pipe(Uint8Array.from([128, 128, 0, 0, 0, 0, 0, 0]), new CompressionStream('deflate')))];
    const body = [0, 0, 24, 1, 0, ...tag(36, [3, 0, 5, 2, 0, 1, 0, ...pixels]), ...tag(76, [1, 0, 3, 0, 97, 0]), 0, 0];
    const file = Uint8Array.from([70, 87, 83, 10, 0, 0, 0, 0, ...body]);
    const swf = await parseSwf(file, inflate);
    expect(swf.names.get('a')).toBe(3);
    const image = await decodeBitmap(swf.bitmaps.get(3)!, inflate);
    expect([...image.rgba]).toEqual([255, 0, 0, 128, 0, 0, 0, 0]);
  });

  it('recusa o que não é .swf', async () => {
    await expect(parseSwf(Uint8Array.from([1, 2, 3, 4]), inflate)).rejects.toThrow();
  });
});

describe('montagem', () => {
  const map = parseFigureMap(FIGUREMAP);
  // desenho de 2 x 1: branco à esquerda, preto à direita, a partir de x=10, y=90 da montagem
  const layer: Layer = { width: 2, height: 1, rgba: Uint8ClampedArray.from([255, 255, 255, 255, 0, 0, 0, 255]), offset: [-10, 10], flip: false };
  const only = (name: string) => (_: string, asset: string) => (asset === name ? layer : null);
  const at = (rgba: Uint8ClampedArray, x: number) => [...rgba.subarray((90 * AVATAR_WIDTH + x) * 4, (90 * AVATAR_WIDTH + x) * 4 + 4)];
  const head = [{ type: 'hd', id: '1', color: '804020' }];

  it('posiciona pelo deslocamento e multiplica pela cor', () => {
    const out = composeFigure(head, map, only('h_std_hd_1_2_0'), { body: 'std', frame: 0 }, 2);
    expect(out.width * out.height).toBe(AVATAR_WIDTH * AVATAR_HEIGHT);
    expect(at(out.rgba, 10)).toEqual([128, 64, 32, 255]);
    expect(at(out.rgba, 11)).toEqual([0, 0, 0, 255]);
  });

  it('as direções 4 a 6 espelham o desenho da 2 a 0', () => {
    const out = composeFigure(head, map, only('h_std_hd_1_2_0'), { body: 'std', frame: 0 }, 4);
    expect(at(out.rgba, AVATAR_WIDTH - 11)).toEqual([128, 64, 32, 255]);
    expect(at(out.rgba, AVATAR_WIDTH - 12)).toEqual([0, 0, 0, 255]);
  });

  it('sem desenho próprio da ação, usa o parado', () => {
    const out = composeFigure(head, map, only('h_std_hd_1_2_0'), { body: 'wlk', frame: 3 }, 2);
    expect(at(out.rgba, 10)[3]).toBe(255);
  });

  it('devolve o centro da cabeça e a desce junto com os deslocamentos', () => {
    const still = composeFigure(head, map, only('h_std_hd_1_2_0'), { body: 'std', frame: 0 }, 2);
    const low = composeFigure(head, map, only('h_std_hd_1_2_0'), { body: 'std', frame: 0, headDy: 4, lift: -1 }, 2);
    expect(still.head).toEqual({ x: 11, y: 90.5 });
    expect(low.head).toEqual({ x: 11, y: 93.5 });
  });

  it('o braço levantado usa o aceno e, no direito, o espelho do esquerdo', () => {
    const r = { body: 'std', frame: 0, left: { action: 'wav', frame: 1 }, right: { action: 'wav', frame: 0, mirrored: true } } as const;
    expect(choicesFor('ls', r)[0]).toEqual({ action: 'wav', frame: 1, crossed: undefined });
    expect(choicesFor('rs', r)[0]).toEqual({ action: 'wav', frame: 0, crossed: true });
    const asked: string[] = [];
    findLayer((_, asset) => (asked.push(asset), null), 'lib', { type: 'rs', id: '9' }, choicesFor('rs', r), 2);
    expect(asked[0]).toBe('h_wav_ls_9_4_0');
  });

  it('sentado de frente, o sapato vai por cima', () => {
    const order = drawOrder('sit', 2);
    expect(order.indexOf('sh')).toBeGreaterThan(order.indexOf('lg'));
    expect(order.indexOf('sh')).toBeGreaterThan(order.indexOf('rs'));
    expect(drawOrder('std', 2).indexOf('sh')).toBeLessThan(drawOrder('std', 2).indexOf('lg'));
    expect([...order].sort()).toEqual([...drawOrder('std', 2)].sort());
  });
});

describe('ordem das mangas do casaco', () => {
  const at = (direction: number, type: string) => drawOrder('std', direction).indexOf(type);

  it('cada manga do casaco vem depois do braço, também sentado', () => {
    for (const action of ['std', 'sit'] as const) {
      for (let direction = 0; direction < 8; direction++) {
        const order = drawOrder(action, direction);
        for (const side of ['l', 'r']) expect(order.indexOf(`${side}c`), `${action} ${direction} ${side}`).toBeGreaterThan(order.indexOf(`${side}h`));
        expect(new Set(order).size).toBe(order.length);
      }
    }
  });

  it('o braço de trás fica atrás do casaco e o da frente na frente, inclusive nas direções espelhadas', () => {
    expect(at(2, 'lc')).toBeLessThan(at(2, 'cc'));
    expect(at(2, 'rc')).toBeGreaterThan(at(2, 'cc'));
    expect(at(4, 'rc')).toBeLessThan(at(4, 'cc'));
    expect(at(4, 'lc')).toBeGreaterThan(at(4, 'cc'));
    expect(at(7, 'rc')).toBeLessThan(at(7, 'cc'));
  });
});
