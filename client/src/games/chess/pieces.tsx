import { msg } from '@lingui/core/macro';
import { chessSide, chessType, type ChessPiece, type ChessPieceType } from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { tr } from '../../i18n';
import bB from './pieces/bB.svg';
import bK from './pieces/bK.svg';
import bN from './pieces/bN.svg';
import bP from './pieces/bP.svg';
import bQ from './pieces/bQ.svg';
import bR from './pieces/bR.svg';
import wB from './pieces/wB.svg';
import wK from './pieces/wK.svg';
import wN from './pieces/wN.svg';
import wP from './pieces/wP.svg';
import wQ from './pieces/wQ.svg';
import wR from './pieces/wR.svg';

const IMAGES: Record<ChessPiece, string> = {
  K: wK,
  Q: wQ,
  R: wR,
  B: wB,
  N: wN,
  P: wP,
  k: bK,
  q: bQ,
  r: bR,
  b: bB,
  n: bN,
  p: bP,
};

/** Italian keys: translate with tr() at render. */
const NAMES = {
  white: {
    k: msg`re bianco`,
    q: msg`donna bianca`,
    r: msg`torre bianca`,
    b: msg`alfiere bianco`,
    n: msg`cavallo bianco`,
    p: msg`pedone bianco`,
  },
  black: {
    k: msg`re nero`,
    q: msg`donna nera`,
    r: msg`torre nera`,
    b: msg`alfiere nero`,
    n: msg`cavallo nero`,
    p: msg`pedone nero`,
  },
} as const;

export const SIDE_NAMES = [msg`bianco`, msg`nero`] as const;

export const sideColor = (side: number) => (side === 0 ? 'var(--chess-0)' : 'var(--chess-1)');

export const pieceName = (p: ChessPiece) => tr(NAMES[chessSide(p) === 0 ? 'white' : 'black'][chessType(p)]);

export const pieceOf = (type: ChessPieceType, side: number) => (side === 0 ? type.toUpperCase() : type) as ChessPiece;

/** A piece drawn as an image; decorative unless `label` is set. */
export function PieceImg({
  piece,
  className = '',
  label,
  style,
}: {
  piece: ChessPiece;
  className?: string;
  label?: boolean;
  style?: CSSProperties;
}) {
  return (
    <img
      className={`chess-piece ${className}`}
      src={IMAGES[piece]}
      alt={label ? pieceName(piece) : ''}
      aria-hidden={label ? undefined : true}
      draggable={false}
      style={style}
    />
  );
}
