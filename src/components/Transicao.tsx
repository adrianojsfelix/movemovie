import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import type {Transicao} from '../schema/roteiro';

/** Quantos frames a cena nova entra por cima da anterior. */
export const FRAMES_TRANSICAO = 10;

/** Anima a entrada da cena nos primeiros frames (o frame é o da Sequence que começa antes do corte). */
export const EntradaTransicao: React.FC<{tipo: Transicao; children: React.ReactNode}> = ({tipo, children}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, FRAMES_TRANSICAO], [0, 1], {extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3)});
  let style: React.CSSProperties = {};
  switch (tipo) {
    case 'fade':
      style = {opacity: p};
      break;
    case 'deslizar':
      style = {transform: `translateX(${(1 - p) * 100}%)`};
      break;
    case 'zoom':
      style = {opacity: p, transform: `scale(${1.25 - 0.25 * p})`};
      break;
    case 'desfoque':
      style = {opacity: p, filter: p < 1 ? `blur(${(1 - p) * 24}px)` : undefined};
      break;
    default:
      break;
  }
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};
