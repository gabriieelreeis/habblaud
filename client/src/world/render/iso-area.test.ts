import { describe, expect, it } from 'vitest';
import type { ArtModule, Sprite } from '../../art/api';
import { wallOverlaySprite } from './iso-area';
import type { WallVis } from './scene';

const sprite = (h: number): Sprite => ({ canvas: {} as HTMLCanvasElement, ax: 19, ay: h - 3 });
const tall = sprite(68);
const small = sprite(28);

const art = {
  isoWallSprite: () => tall,
  furnitureSprites: () => ({ base: small }),
} as unknown as ArtModule;

const wall = (kind: WallVis['kind']): WallVis => ({
  id: `w:${kind}`, kind, seed: 1, cx: 3, baseY: 0, on: 'face', order: 0, areaId: 'a',
});

describe('wallOverlaySprite', () => {
  it('usa a arte alta do elevador, para a caixa da overlay cobrir o que é pintado', () => {
    expect(wallOverlaySprite(art, wall('elevator'))).toBe(tall);
  });

  it('usa a arte pequena dos outros itens de parede', () => {
    for (const kind of ['clock', 'window', 'sign'] as const) expect(wallOverlaySprite(art, wall(kind))).toBe(small);
  });
});
