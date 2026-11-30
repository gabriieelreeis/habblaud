import { afterEach, describe, expect, it, vi } from 'vitest';
import { HabboParts, RETRY_MS, habboActionOf, habboDirection, habboFrameCount, habboSprite } from './habbo';

describe('habboActionOf', () => {
  it('sentado vira sit, andando/correndo vira wlk, o resto fica parado', () => {
    expect(habboActionOf('sit', false)).toBe('sit');
    expect(habboActionOf('type', false)).toBe('sit');
    expect(habboActionOf('wait', false)).toBe('sit');
    expect(habboActionOf('stand', true)).toBe('sit');
    expect(habboActionOf('walk', false)).toBe('wlk');
    expect(habboActionOf('run', false)).toBe('wlk');
    expect(habboActionOf('stand', false)).toBe('std');
    expect(habboActionOf('drink', false)).toBe('std');
  });
});

describe('quadros e direções', () => {
  it('só o wlk tem quatro quadros', () => {
    expect([habboFrameCount('std'), habboFrameCount('sit'), habboFrameCount('wlk')]).toEqual([1, 1, 4]);
  });

  it('converte as oito direções de tela', () => {
    const dirs = { s: 3, se: 2, e: 1, ne: 0, n: 7, nw: 6, w: 5, sw: 4 } as const;
    for (const [view, dir] of Object.entries(dirs)) expect(habboDirection(view as keyof typeof dirs, 'std')).toBe(dir);
  });

  it('sentado só usa as diagonais, que são as que o Habbo desenha', () => {
    const dirs = { s: 4, sw: 4, w: 6, nw: 6, n: 0, ne: 0, e: 2, se: 2 } as const;
    for (const [view, dir] of Object.entries(dirs)) expect(habboDirection(view as keyof typeof dirs, 'sit')).toBe(dir);
  });
});

describe('sem as peças baixadas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('segue sem sprite e não pede os arquivos a cada quadro, só depois da espera', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('document', {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const requests: string[] = [];
    const parts = new HabboParts(async (url) => {
      requests.push(url);
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    });
    const ask = () => habboSprite('hd-180-9', 's', 'std', 0, parts);
    expect(ask()).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 100; i++) expect(ask()).toBeNull();
    expect(requests).toEqual(['/habbo-assets/figuredata.xml', '/habbo-assets/figuremap.xml']);
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    ask();
    await vi.advanceTimersByTimeAsync(0);
    expect(requests).toHaveLength(4);
  });
});
