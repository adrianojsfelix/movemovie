import React from 'react';
import {Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {POSES} from '../schema/roteiro';
import {cores} from '../brand/theme';
import {urlGlobal, useProjeto} from './Projeto';

export type Pose = (typeof POSES)[number];

/** Proporção das imagens em projetos/_mascote/ (largura / altura). */
const PROPORCAO = 484 / 1300;

/**
 * O mascote do canal: uma imagem por pose (projetos/_mascote/<pose>.png, fundo transparente),
 * animada no Remotion: entrada com mola, respiração, balanço leve e um "tique" por emoção.
 */
export const Mascote: React.FC<{pose: Pose; altura?: number; espelhar?: boolean}> = ({pose, altura = 760, espelhar = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ctx = useProjeto();

  const entrada = spring({frame, fps, config: {damping: 12, stiffness: 130}});
  // Respiração: estica levemente a partir dos pés
  const respira = 1 + Math.sin(frame / 14) * 0.008;
  // Balanço de peso de um pé para o outro
  let giro = Math.sin(frame / 32) * 0.8;
  let dx = 0;
  let dy = 0;
  if (pose === 'irritado') {
    // tremidinha de raiva nos primeiros segundos
    dx = frame < fps * 1.2 ? Math.sin(frame * 2.1) * interpolate(frame, [0, fps * 1.2], [5, 0]) : 0;
  } else if (pose === 'espantado') {
    // pulinho de susto na entrada
    dy = -Math.max(0, Math.sin(Math.min(frame, 12) / 12 * Math.PI)) * 28;
  } else if (pose === 'ensinando') {
    giro += Math.sin(frame / 9) * 0.6; // gesticulando
  } else if (pose === 'cinico') {
    giro = Math.sin(frame / 45) * 0.5; // calmo
  }

  const largura = altura * PROPORCAO;
  return (
    <div style={{position: 'relative', width: largura, height: altura}}>
      {/* sombra no chão */}
      <div
        style={{
          position: 'absolute',
          left: '12%',
          right: '12%',
          bottom: -6,
          height: 26,
          borderRadius: '50%',
          background: cores.tinta,
          opacity: 0.14 * entrada,
          filter: 'blur(4px)',
        }}
      />
      <Img
        src={urlGlobal(ctx, `_mascote/${pose}.png`)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          transformOrigin: 'bottom center',
          transform: [
            `translate(${dx}px, ${dy + (1 - entrada) * 140}px)`,
            `rotate(${giro}deg)`,
            `scale(${espelhar ? -1 : 1}, ${respira * (0.9 + 0.1 * entrada)})`,
          ].join(' '),
          opacity: Math.min(1, entrada * 1.8),
        }}
      />
    </div>
  );
};
