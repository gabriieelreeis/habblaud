// As 20 poses do escritório montadas com os movimentos das peças do Habbo (puro). O corpo vem parado, sentado ou
// andando; por cima, cada braço, a cabeça, o rosto e os olhos podem usar outro movimento oficial (acenar, beber,
// carregar, mandar beijo, falar, expressões), e pequenos deslocamentos dão o ritmo (pulo, digitação, cochilo).
import type { HeldItem, Pose } from '../api';

export type HabboAction = 'std' | 'sit' | 'wlk';

export interface ArmMove {
  /** Movimento do braço: `wav` (levantado, 2 quadros), `crr` (à frente), `drk` (na boca), `blw` (no rosto). */
  action: 'wav' | 'crr' | 'drk' | 'blw';
  frame: number;
  /** Braço direito sem desenho próprio do movimento: usa o espelho do esquerdo. */
  mirrored?: boolean;
}

/** Como montar um quadro. Os deslocamentos são em pixels do quadro montado (2 por pixel de mundo); y negativo sobe. */
export interface Recipe {
  body: HabboAction;
  frame: number;
  left?: ArmMove;
  right?: ArmMove;
  /** Boca falando (`spk`, 2 quadros). */
  talking?: number;
  face?: 'sml' | 'sad' | 'srp' | 'agr';
  eyesClosed?: boolean;
  headDy?: number;
  leftDy?: number;
  rightDy?: number;
  /** O boneco inteiro (pulo, agachada). */
  lift?: number;
}

const wave = (frame: number): ArmMove => ({ action: 'wav', frame });
const raiseRight = (frame: number): ArmMove => ({ action: 'wav', frame, mirrored: true });
const carry: ArmMove = { action: 'crr', frame: 0 };
const sip: ArmMove = { action: 'drk', frame: 0 };
const blow = (frame: number): ArmMove => ({ action: 'blw', frame });

const SITTING: ReadonlySet<Pose> = new Set<Pose>(['sit', 'type', 'sleep']);
const TWO_HANDED: ReadonlySet<HeldItem> = new Set<HeldItem>(['papers', 'book', 'box', 'laptop']);

/** `frame` vai de 0 a POSE_FRAMES[pose] - 1; `seated` é a regra do jogo (já resolvida). */
export function habboRecipe(pose: Pose, frame: number, seated: boolean, held: HeldItem = 'none'): Recipe {
  const k = frame % 2;
  const walking = pose === 'walk' || pose === 'run';
  const body: HabboAction = walking ? 'wlk' : seated || SITTING.has(pose) ? 'sit' : 'std';
  const r: Recipe = { body, frame: walking ? frame % 4 : 0 };
  const standing = body === 'std';
  const holding = (): void => {
    if (held === 'none') return;
    r.right = carry;
    if (TWO_HANDED.has(held)) r.left = carry;
  };

  switch (pose) {
    case 'stand':
    case 'sit':
      r.headDy = k;
      holding();
      break;
    case 'walk':
      holding();
      break;
    case 'run':
      holding();
      r.lift = frame % 2 ? -3 : 0;
      break;
    case 'type':
      r.left = carry;
      r.right = carry;
      r.leftDy = [-2, 0, 1, 0][frame % 4];
      r.rightDy = [1, 0, -2, 0][frame % 4];
      break;
    case 'sleep':
      r.eyesClosed = true;
      r.headDy = 4 + k;
      break;
    case 'drink':
      r.right = k ? sip : carry;
      r.eyesClosed = !!k;
      break;
    case 'use':
      r.right = carry;
      r.rightDy = k ? -2 : 0;
      break;
    case 'raise_hand':
      r.left = wave(k);
      break;
    case 'talk':
      r.talking = k;
      r.face = 'sml';
      if (held !== 'none') holding();
      else if (k) r.left = carry;
      break;
    case 'stretch':
      r.left = wave(0);
      r.right = raiseRight(0);
      r.eyesClosed = true;
      r.lift = k ? -2 : 0;
      break;
    case 'read':
      r.left = carry;
      r.right = carry;
      r.headDy = 2;
      r.leftDy = k ? -1 : 0;
      r.rightDy = k ? -1 : 0;
      break;
    case 'play':
      // raquete vai e volta, pernas trocando o apoio
      r.body = 'wlk';
      r.frame = k ? 1 : 3;
      // a mão fica à frente do corpo: o gesto de beber levava a raquete à boca
      r.right = carry;
      r.rightDy = k ? -4 : 2;
      r.lift = k ? 0 : 2;
      break;
    case 'wait':
      if (held === 'popcorn') {
        r.left = carry;
        r.right = k ? sip : carry;
        r.talking = k;
      } else {
        r.left = carry;
        r.right = carry;
        r.leftDy = k ? -2 : 0;
      }
      break;
    case 'cheer':
      // os dois braços para o alto, alternando, com pulo: é a dança da festa
      r.left = wave(k);
      r.right = raiseRight(1 - k);
      r.face = 'sml';
      r.lift = standing && k ? -6 : 0;
      r.headDy = !standing && k ? -2 : 0;
      break;
    case 'laugh':
      r.talking = k;
      r.face = 'sml';
      r.eyesClosed = !!k;
      r.right = carry;
      r.lift = standing && k ? -2 : 0;
      r.headDy = k ? -1 : 1;
      break;
    case 'game':
      r.left = carry;
      r.right = carry;
      r.leftDy = k ? -2 : 0;
      r.rightDy = k ? 0 : -2;
      r.headDy = 1;
      break;
    case 'rps':
      r.right = k ? sip : carry;
      r.rightDy = k ? 0 : 3;
      break;
    case 'groom':
      r.right = blow(k);
      r.eyesClosed = !!k;
      break;
    case 'sulk':
      r.face = 'sad';
      r.headDy = 4 + k;
      break;
  }
  return r;
}

/** Onde vai o que a pose segura: entre as duas mãos, na direita (a do copo) ou em lugar nenhum. */
export function itemHand(held: HeldItem, pose: Pose): 'right' | 'both' | null {
  if (held === 'none') return null;
  if (TWO_HANDED.has(held) || held === 'controller') return pose === 'game' || TWO_HANDED.has(held) ? 'both' : 'right';
  return 'right';
}
