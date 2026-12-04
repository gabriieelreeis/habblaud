// Que mobi do Habbo faz o papel de cada item de parede. O arquivo do Habbo já vem em perspectiva; o jogo desfaz a
// inclinação (`unshearWall`) e inclina de novo na parede, como faz com os outros itens. `rects` são as áreas de conteúdo
// vivo (o céu na janela, os ponteiros do relógio, o quadro de tarefas), em px nativos a partir do canto superior
// esquerdo da arte desinclinada. Sem o arquivo, vale o desenho próprio.
import type { FurnitureKind } from '../api';

export interface HabboWallChoice {
  name: string;
  rects?: Readonly<Record<string, { x: number; y: number; w: number; h: number }>>;
  /** Fração do tamanho normal do mobi. */
  shrink?: number;
}

type Choice = HabboWallChoice | Readonly<Record<string, HabboWallChoice>>;

export const HABBO_WALL: Partial<Record<FurnitureKind, Choice>> = {
  window: { name: 'window_single_default', rects: { glass: { x: 22, y: 31, w: 36, h: 47 } } },
  clock: { name: 'pixel_clock_black', rects: { face: { x: 9, y: 19, w: 21, h: 29 } } },
  tv: {
    room: { name: 'xm09_infotv', rects: { tv: { x: 7, y: 35, w: 42, h: 37 } } },
    wide: { name: 'army15_largescreen', rects: { tv: { x: 6, y: 66, w: 109, h: 71 } } },
  },
  whiteboard: { name: 'school_chalkboard2', rects: { board: { x: 9, y: 68, w: 112, h: 68 } } },
  sign: { name: 'school_chalkboard', shrink: 0.55, rects: { sign: { x: 9, y: 68, w: 112, h: 70 } } },
  mirror: { name: 'wallmirror', rects: { glass: { x: 8, y: 17, w: 17, h: 41 } } },
  painting: { name: 'attic15_painting' },
  shelf_wall: { name: 'waasa_wall_shelf2' },
  light_switch: { name: 'dimmer_fuse2' },
  poster: {
    code: { name: 'uni_poster1' },
    coffee: { name: 'diner_poster' },
    rocket: { name: 'uni_poster1' },
    cat: { name: 'pixel_poster2' },
    bug: { name: 'pixel_poster2' },
    ship_it: { name: 'diner_poster' },
  },
};

const isSingle = (c: Choice): c is HabboWallChoice => typeof (c as HabboWallChoice).name === 'string';

export function wallChoice(kind: FurnitureKind, variant: string | undefined): HabboWallChoice | null {
  const choice = HABBO_WALL[kind];
  if (!choice) return null;
  if (isSingle(choice)) return choice;
  return choice[variant ?? ''] ?? Object.values(choice)[0] ?? null;
}

/** Todos os mobis de parede usados, sem repetição. */
export function usedWall(): string[] {
  return [...new Set(Object.values(HABBO_WALL).flatMap((c) => (isSingle(c) ? [c.name] : Object.values(c).map((x) => x.name))))].sort();
}
