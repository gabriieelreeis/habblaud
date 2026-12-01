// O que as peças de roupa do Habbo não têm (raquete, controle, pipoca, notebook, gorro de Natal...) continua sendo o
// desenho do próprio Habblaud, preso à mão ou à cabeça do avatar montado (puro).
import type { PixelBuf } from '../core/pixbuf';
import type { Composed, Point } from './habbo-compose';

/** Um desenho solto e o ponto dele que encosta no avatar (a mão que segura, o centro da cabeça). */
export interface Piece {
  buf: PixelBuf;
  x: number;
  y: number;
  /** Fica atrás do corpo (objeto na mão de quem está de costas). */
  behind: boolean;
}

/** O desenho próprio é feito em pixels de mundo; o quadro do Habbo tem o dobro de resolução. */
const ZOOM = 2;

/** Cola a peça no quadro, com o ponto dela sobre `at`. */
export function attach(frame: Composed, piece: Piece, at: Point): void {
  const { buf } = piece;
  const left = Math.round(at.x - piece.x * ZOOM);
  const top = Math.round(at.y - piece.y * ZOOM);
  for (let y = 0; y < buf.h * ZOOM; y++) {
    for (let x = 0; x < buf.w * ZOOM; x++) {
      const from = (Math.floor(y / ZOOM) * buf.w + Math.floor(x / ZOOM)) * 4;
      const alpha = buf.data[from + 3];
      const cx = left + x;
      const cy = top + y;
      if (!alpha || cx < 0 || cy < 0 || cx >= frame.width || cy >= frame.height) continue;
      const to = (cy * frame.width + cx) * 4;
      if (piece.behind && frame.rgba[to + 3] > 16) continue;
      for (let c = 0; c < 3; c++) frame.rgba[to + c] = Math.round((buf.data[from + c] * alpha + frame.rgba[to + c] * (255 - alpha)) / 255);
      frame.rgba[to + 3] = Math.max(frame.rgba[to + 3], alpha);
    }
  }
}

/** Onde a mão (ou o meio das duas) está no quadro. */
export function handPoint(frame: Composed, which: 'right' | 'both'): Point | undefined {
  const { leftHand: l, rightHand: r } = frame;
  if (which === 'both' && l && r) return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
  return r ?? l;
}
