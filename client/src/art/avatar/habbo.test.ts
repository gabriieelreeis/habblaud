import { afterEach, describe, expect, it, vi } from 'vitest';
import { appearanceFromSeed } from '../character/appearance';
import { lookFromAppearance } from './from-appearance';
import { HabboParts, RETRY_MS, habboDirection, habboSprite } from './habbo';

describe('quadros e direções', () => {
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
    const look = lookFromAppearance(appearanceFromSeed(1));
    const ask = () => habboSprite('hd-180-9', 's', { pose: 'stand', frame: 0, seated: false, held: 'none', look }, parts);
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
