import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRY_MS, habboActionOf, habboFrameCount, habboSprite, habboUrl } from './habbo';

const FIGURE = 'hd-180-1.hr-828-45.ch-665-92';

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

describe('habboFrameCount', () => {
  it('só o wlk tem quatro quadros', () => {
    expect(habboFrameCount('std')).toBe(1);
    expect(habboFrameCount('sit')).toBe(1);
    expect(habboFrameCount('wlk')).toBe(4);
  });
});

describe('habboUrl', () => {
  it('usa o serviço oficial, tamanho pequeno e a direção de tela convertida', () => {
    const u = new URL(habboUrl(FIGURE, 's', 'std', 0));
    expect(`${u.origin}${u.pathname}`).toBe('https://www.habbo.com.br/habbo-imaging/avatarimage');
    expect(u.searchParams.get('figure')).toBe(FIGURE);
    expect(u.searchParams.get('size')).toBe('s');
    expect(u.searchParams.get('action')).toBe('std');
    expect(u.searchParams.get('direction')).toBe('3');
    expect(u.searchParams.get('head_direction')).toBe('3');
    expect(u.searchParams.get('frame')).toBeNull();
  });

  it('mapeia as oito direções e manda frame só no wlk', () => {
    const dirs: Record<string, string> = { s: '3', se: '2', e: '1', ne: '0', n: '7', nw: '6', w: '5', sw: '4' };
    for (const [view, dir] of Object.entries(dirs)) {
      const u = new URL(habboUrl(FIGURE, view as 's', 'wlk', 2));
      expect(u.searchParams.get('direction')).toBe(dir);
      expect(u.searchParams.get('head_direction')).toBe(dir);
      expect(u.searchParams.get('frame')).toBe('2');
    }
    expect(new URL(habboUrl(FIGURE, 's', 'sit', 0)).searchParams.get('frame')).toBeNull();
  });

  it('sentado só pede as diagonais, que são as que o Habbo desenha', () => {
    const dirs: Record<string, string> = { s: '4', sw: '4', w: '6', nw: '6', n: '0', ne: '0', e: '2', se: '2' };
    for (const [view, dir] of Object.entries(dirs)) {
      const u = new URL(habboUrl(FIGURE, view as 's', 'sit', 0));
      expect(u.searchParams.get('direction')).toBe(dir);
      expect(u.searchParams.get('head_direction')).toBe(dir);
    }
  });
});

describe('habboSprite enquanto carrega', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('segura o último sprite da mesma figura e postura até o próximo chegar', async () => {
    const pending: (() => void)[] = [];
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        naturalWidth = 33;
        naturalHeight = 56;
        set src(_url: string) {
          pending.push(() => this.onload?.());
        }
      },
    );
    const ctx = { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(33 * 56 * 4) }) };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const url = (view: 's' | 'e', action: 'std' | 'sit') => habboUrl('hd-180-3', view, action, 0);
    expect(habboSprite(url('s', 'std'), 'std')).toBeNull();
    pending.shift()!();
    const front = habboSprite(url('s', 'std'), 'std');
    expect(front).not.toBeNull();
    expect(habboSprite(url('e', 'std'), 'std')).toBe(front);
    // sentado não pega emprestado o sprite em pé
    expect(habboSprite(url('s', 'sit'), 'sit')).toBeNull();
  });
});

describe('habboSprite sem conexão', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('não pede a imagem de novo a cada quadro, só depois da espera', () => {
    vi.useFakeTimers();
    const requests: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(url: string) {
          requests.push(url);
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    const url = habboUrl('hd-180-2', 's', 'std', 0);
    expect(habboSprite(url, 'std')).toBeNull();
    return Promise.resolve().then(() => {
      for (let i = 0; i < 100; i++) expect(habboSprite(url, 'std')).toBeNull();
      expect(requests).toHaveLength(1);
      vi.advanceTimersByTime(RETRY_MS);
      habboSprite(url, 'std');
      expect(requests).toHaveLength(2);
    });
  });
});
