// Que mobi do Habbo faz o papel de cada móvel do escritório. Cada um ocupa o mesmo chão do móvel que substitui, então
// caminhos, lugares de sentar e interações não mudam. O que não está aqui segue com o desenho próprio: o que tem função
// que o mobi não faria (TV, quadro, relógio, cafeteira, fliperama, pingue-pongue, cabine, elevador, itens de parede) e o que não
// tem mobi do mesmo tamanho (pufe, micro-ondas, divisória).
import type { FurnitureKind } from '../api';

export interface HabboFurniChoice {
  name: string;
  /** Sobe (ou desce) o desenho, em px de mundo, para o assento ou o tampo cair na altura do escritório. */
  lift?: number;
  /** Direção fixa do Habbo, para o mobi que só tem o desenho certo numa delas. */
  direction?: number;
  /** Mobis empilhados em cima deste, cada um tantos px de mundo acima do chão. */
  stack?: readonly { name: string; up: number }[];
}

type Choice = HabboFurniChoice | Readonly<Record<string, HabboFurniChoice>>;

export const HABBO_FURNI: Partial<Record<FurnitureKind, Choice>> = {
  office_chair: { name: 'exe_chair2' },
  office_chair_front: { name: 'exe_chair2' },
  // Club (HC) antigo
  cafe_chair: { name: 'hc_chr' },
  armchair: { name: 'hc_chr' },
  sofa: { name: 'club_sofa' },
  bench: { name: 'hcsohva' },
  stool: { name: 'bar_chair_armas' },
  cafe_table: { name: 'table_silo_small' },
  coffee_table: { name: 'hc_trll', direction: 2 },
  meeting_table: { name: 'exe_table' },
  reception_desk: { name: 'market_c19_checkoutdesk' },
  desk: { name: 'army_c15_table' },
  desk_back: { name: 'army_c15_table' },
  bookshelf: { name: 'shelves_silo' },
  binder_shelf: { name: 'shelves_norja' },
  filing_cabinet: { name: 'safe_silo' },
  printer: { name: 'exe_copier' },
  trash_bin: { name: 'ktchn_trash' },
  plant_tall: {
    palm: { name: 'plant_yukka' },
    ficus: { name: 'plant_fruittree' },
    monstera: { name: 'plant_pineapple' },
    bonsai: { name: 'plant_bonsai' },
  },
  plant_small: {
    fern: { name: 'plant_cruddy' },
    succulent: { name: 'plant_small_cactus' },
    flower: { name: 'plant_sunflower' },
  },
  floor_lamp: { name: 'hc_lmpst' },
  club_decor: {
    totem: {
      name: 'totem_leg',
      stack: [
        { name: 'totem_head', up: 21 },
        { name: 'totem_planet', up: 50 },
      ],
    },
    butler: { name: 'hc_btlr' },
    chocomaster: { name: 'mocchamaster' },
  },
  fridge: { name: 'fridge' },
  vending_machine: { name: 'olympics_r16_vendingmchn' },
  water_cooler: { name: 'matic_water_dispenser' },
  counter: { name: 'exe_bardesk' },
  counter_sink: { name: 'bathroom_sinkmodule4' },
  sink: { name: 'bathroom_sinkmodule1' },
};

const namesOf = (c: HabboFurniChoice): string[] => [c.name, ...(c.stack ?? []).map((s) => s.name)];

const isSingle = (c: Choice): c is HabboFurniChoice => typeof (c as HabboFurniChoice).name === 'string';

export function furniChoice(kind: FurnitureKind, variant: string | undefined): HabboFurniChoice | null {
  const choice = HABBO_FURNI[kind];
  if (!choice) return null;
  if (isSingle(choice)) return choice;
  return choice[variant ?? ''] ?? Object.values(choice)[0] ?? null;
}

/** Todos os mobis usados, sem repetição (o que `npm run habbo:furni` baixa e o escritório carrega ao abrir). */
export function usedFurni(): string[] {
  return [...new Set(Object.values(HABBO_FURNI).flatMap((c) => (isSingle(c) ? [c] : Object.values(c)).flatMap(namesOf)))].sort();
}
