import { describe, expect, it } from 'vitest';
import { FURNITURE, type FurnitureKind } from '../api';
import { furniDirection, furniImages, preloadHabboFurni } from './habbo-furni';
import { HABBO_FURNI, furniChoice, usedFurni } from './habbo-furni-map';

describe('mobis do escritório', () => {
  it('troca só móvel de chão de um desenho só: estados, telas e parede seguem os próprios', () => {
    for (const kind of Object.keys(HABBO_FURNI) as FurnitureKind[]) {
      expect([kind, FURNITURE[kind].mount, FURNITURE[kind].states]).toEqual([kind, 'floor', undefined]);
    }
    expect(HABBO_FURNI.arcade).toBeUndefined();
  });

  it('escolhe o mobi pela variante, com um de reserva', () => {
    expect(furniChoice('plant_tall', 'bonsai')?.name).toBe('plant_bonsai');
    expect(furniChoice('plant_tall', undefined)?.name).toBe('plant_yukka');
    expect(furniChoice('office_chair', 'blue')?.name).toBe('exe_chair2');
    expect(furniChoice('tv', undefined)).toBeNull();
    expect(new Set(usedFurni()).size).toBe(usedFurni().length);
  });

  it('vira cada assento para o lado certo', () => {
    expect(furniDirection('office_chair', 'black', 'down')).toBe(0);
    expect(furniDirection('office_chair_front', 'black', 'down')).toBe(4);
    expect(furniDirection('cafe_chair', 'left', 'down')).toBe(6);
    expect(furniDirection('bookshelf', undefined, 'right')).toBe(2);
  });

  it('sem os arquivos, fica o desenho próprio', async () => {
    const missing = async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) });
    expect(await preloadHabboFurni(['exe_sofa'], missing)).toBe(0);
    expect(furniImages('sofa', 'down', 'down')).toBeNull();
  });
});
