import { describe, expect, it } from 'vitest';
import type { HeldItem, Pose } from '../api';
import { appearanceFromSeed } from '../character/appearance';
import { lookFromAppearance } from './from-appearance';
import { attach, handPoint } from './habbo-overlay';
import { armTip } from './habbo-compose';
import { habboRecipe, itemHand } from './habbo-poses';
import { POSE_FRAMES } from './poses';
import { SCREEN_DIRS, renderCostume, renderHeld } from './render';

const POSES = Object.keys(POSE_FRAMES) as Pose[];
const animation = (pose: Pose, seated: boolean) => Array.from({ length: POSE_FRAMES[pose] }, (_, f) => JSON.stringify(habboRecipe(pose, f, seated)));

describe('punho', () => {
  it('é a ponta do braço mais distante do ombro, também espelhado', () => {
    // um braço em L: desce do ombro e dobra para a direita
    const rgba = new Uint8ClampedArray(12 * 12 * 4);
    for (let i = 0; i < 12; i++) {
      rgba[(Math.min(i, 8) * 12 + 1) * 4 + 3] = 255;
      if (i > 0) rgba[(8 * 12 + i) * 4 + 3] = 255;
    }
    expect(armTip({ width: 12, height: 12, rgba })!.x).toBeGreaterThan(8);
    expect(armTip({ width: 12, height: 12, rgba }, true)!.x).toBeLessThan(3);
    expect(armTip({ width: 2, height: 2, rgba: new Uint8ClampedArray(16) })).toBeUndefined();
  });
});

describe('as 20 poses no avatar do Habbo', () => {
  it('todas se mexem', () => {
    for (const pose of POSES) expect(new Set(animation(pose, false)).size, pose).toBeGreaterThan(1);
  });

  it('nenhuma fica igual a outra (andar e correr diferem no pulo)', () => {
    const seen = new Map<string, Pose>();
    for (const pose of POSES) {
      // parado e sentado são a mesma animação sentada, de propósito
      if (pose === 'sit') continue;
      const key = animation(pose, false).join();
      expect(seen.get(key), pose).toBeUndefined();
      seen.set(key, pose);
    }
  });

  it('comemorar levanta os dois braços, alternando, e pula em pé', () => {
    const [a, b] = [habboRecipe('cheer', 0, false), habboRecipe('cheer', 1, false)];
    expect([a.left?.action, a.right?.action, a.right?.mirrored]).toEqual(['wav', 'wav', true]);
    expect([a.left?.frame, b.left?.frame]).toEqual([0, 1]);
    expect(b.lift).toBeLessThan(0);
    expect(habboRecipe('cheer', 1, true).lift).toBe(0);
  });

  it('ping pong troca o apoio das pernas e mexe o braço', () => {
    const [a, b] = [habboRecipe('play', 0, false, 'paddle'), habboRecipe('play', 1, false, 'paddle')];
    expect([a.body, b.body]).toEqual(['wlk', 'wlk']);
    expect(a.frame).not.toBe(b.frame);
    // o braço balança, mas nunca faz o gesto de beber: a raquete ia parar na boca
    expect(a.rightDy).not.toBe(b.rightDy);
    expect([a.right, b.right].map((r) => r?.action)).toEqual(['crr', 'crr']);
    expect(itemHand('paddle', 'play')).toBe('right');
  });

  it('sentado continua sentado em qualquer pose de roda', () => {
    for (const pose of ['talk', 'laugh', 'cheer', 'game', 'drink', 'wait'] as const) expect(habboRecipe(pose, 0, true).body, pose).toBe('sit');
    expect(habboRecipe('sleep', 0, false).eyesClosed).toBe(true);
  });
});

describe('objetos e fantasias do Habblaud sobre o avatar', () => {
  const look = lookFromAppearance(appearanceFromSeed(11));

  it('cada objeto tem desenho solto em todas as direções', () => {
    const cases: [Pose, HeldItem][] = [
      ['play', 'paddle'],
      ['game', 'controller'],
      ['drink', 'coffee'],
      ['drink', 'water'],
      ['wait', 'popcorn'],
      ['read', 'laptop'],
      ['read', 'book'],
      ['read', 'phone'],
      ['walk', 'papers'],
      ['walk', 'box'],
      ['groom', 'lipstick'],
      ['groom', 'comb'],
      ['rps', 'rock'],
      ['rps', 'paper'],
      ['rps', 'scissors'],
    ];
    for (const [pose, held] of cases) {
      for (const dir of SCREEN_DIRS) {
        const piece = renderHeld(look, dir, { pose, frame: 0, held });
        expect(piece, `${held} ${dir}`).not.toBeNull();
        expect(piece!.buf.data.some((v, i) => i % 4 === 3 && v > 0), `${held} ${dir}`).toBe(true);
      }
    }
    expect(renderHeld(look, 's', { pose: 'stand', frame: 0 })).toBeNull();
  });

  it('o gorro sai solto, com o centro da cabeça', () => {
    const piece = renderCostume(look, 's', { pose: 'stand', frame: 0, costume: 'santa' });
    expect(piece).not.toBeNull();
    expect(piece!.y).toBeLessThan(piece!.buf.h / 2);
    expect(renderCostume(look, 's', { pose: 'stand', frame: 0 })).toBeNull();
  });

  it('prende pelo ponto, em dobro, e respeita quem está atrás', () => {
    const frame = { width: 8, height: 8, rgba: new Uint8ClampedArray(8 * 8 * 4), leftHand: { x: 2, y: 2 }, rightHand: { x: 6, y: 4 } };
    const buf = renderHeld(look, 's', { pose: 'drink', frame: 0, held: 'coffee' })!.buf;
    const dot = Object.assign(Object.create(Object.getPrototypeOf(buf)), { w: 1, h: 1, data: Uint8ClampedArray.from([9, 8, 7, 255]) });
    attach(frame, { buf: dot, x: 0, y: 0, behind: false }, handPoint(frame, 'both')!);
    const painted = [...frame.rgba.keys()].filter((i) => i % 4 === 3 && frame.rgba[i]).map((i) => (i - 3) / 4);
    expect(painted).toEqual([3 * 8 + 4, 3 * 8 + 5, 4 * 8 + 4, 4 * 8 + 5]);
    attach(frame, { buf: Object.assign(Object.create(Object.getPrototypeOf(buf)), { w: 1, h: 1, data: Uint8ClampedArray.from([1, 1, 1, 255]) }), x: 0, y: 0, behind: true }, handPoint(frame, 'both')!);
    expect(frame.rgba[(3 * 8 + 4) * 4]).toBe(9);
    expect(handPoint(frame, 'right')).toEqual({ x: 6, y: 4 });
  });
});
