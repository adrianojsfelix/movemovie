import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores} from '../brand/theme';

/**
 * Nino: o personagem do canal Engrenagem.
 * Feito em SVG por partes (braços, olhos, boca) para ser animado direto no Remotion,
 * sem depender de geração de imagem. É ele quem representa "você" nos vídeos.
 */
export type Pose = 'parado' | 'apontando' | 'pensando' | 'surpreso' | 'comemorando';

const PELE = '#F6D7B8';
const STROKE = 9;

// Ângulos em graus: [braço, antebraço]. Positivo = para fora do corpo.
const POSES: Record<Pose, {esq: [number, number]; dir: [number, number]; boca: 'sorriso' | 'o' | 'reta' | 'aberta'}> = {
  parado: {esq: [10, -6], dir: [10, -6], boca: 'sorriso'},
  apontando: {esq: [10, -6], dir: [100, -10], boca: 'aberta'},
  pensando: {esq: [28, -95], dir: [30, -125], boca: 'reta'},
  surpreso: {esq: [140, 25], dir: [140, 25], boca: 'o'},
  comemorando: {esq: [155, -15], dir: [155, -15], boca: 'aberta'},
};

const Braco: React.FC<{x: number; y: number; lado: 1 | -1; angulos: [number, number]}> = ({x, y, lado, angulos}) => {
  const [a, b] = angulos;
  return (
    <g transform={`translate(${x} ${y}) rotate(${lado * a})`}>
      <line x1={0} y1={0} x2={0} y2={92} stroke={cores.tinta} strokeWidth={STROKE + 3} strokeLinecap="round" />
      <g transform={`translate(0 92) rotate(${lado * b})`}>
        <line x1={0} y1={0} x2={0} y2={84} stroke={cores.tinta} strokeWidth={STROKE + 3} strokeLinecap="round" />
        <circle cx={0} cy={92} r={14} fill={PELE} stroke={cores.tinta} strokeWidth={6} />
      </g>
    </g>
  );
};

export const Nino: React.FC<{pose: Pose; altura?: number; espelhar?: boolean}> = ({pose, altura = 720, espelhar = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = POSES[pose];

  const entrada = spring({frame, fps, config: {damping: 11, stiffness: 140}});
  const respira = Math.sin(frame / 9) * 4;
  const balanco = Math.sin(frame / 12) * 4;
  const festa = pose === 'comemorando' ? Math.sin(frame / 3) * 14 : 0;
  const pulo = pose === 'comemorando' ? Math.abs(Math.sin(frame / 6)) * -26 : 0;
  // Piscar a cada ~3 s, durante 4 frames
  const piscando = frame % 95 > 90 ? 0.1 : 1;
  const pontoX = interpolate(Math.sin(frame / 40), [-1, 1], [-3, 3]);

  const esq: [number, number] = [p.esq[0] + balanco + festa, p.esq[1]];
  const dir: [number, number] = [p.dir[0] - balanco + festa, p.dir[1]];

  return (
    <svg
      viewBox="0 0 400 700"
      style={{
        height: altura,
        overflow: 'visible',
        transform: `translateY(${(1 - entrada) * 120 + pulo}px) scale(${espelhar ? -1 : 1}, ${0.85 + 0.15 * entrada})`,
        transformOrigin: 'bottom center',
        opacity: Math.min(1, entrada * 2),
      }}
    >
      {/* sombra */}
      <ellipse cx={200} cy={668} rx={95} ry={13} fill={cores.tinta} opacity={0.12} />
      {/* pernas */}
      <path d="M172 470 L160 640" stroke={cores.tinta} strokeWidth={STROKE + 5} strokeLinecap="round" />
      <path d="M228 470 L240 640" stroke={cores.tinta} strokeWidth={STROKE + 5} strokeLinecap="round" />
      <ellipse cx={150} cy={648} rx={30} ry={14} fill={cores.tinta} />
      <ellipse cx={250} cy={648} rx={30} ry={14} fill={cores.tinta} />

      <g transform={`translate(0 ${respira})`}>
        {/* braço de trás (esquerdo do personagem) */}
        <Braco x={140} y={318} lado={1} angulos={esq} />
        {/* corpo: suéter laranja */}
        <rect x={122} y={290} width={156} height={198} rx={58} fill={cores.laranja} stroke={cores.tinta} strokeWidth={STROKE} />
        <path d="M168 296 Q200 330 232 296" fill="none" stroke={cores.tinta} strokeWidth={7} strokeLinecap="round" />
        <rect x={150} y={400} width={100} height={16} rx={8} fill={cores.mostarda} stroke={cores.tinta} strokeWidth={5} />
        {/* braço da frente */}
        <Braco x={260} y={318} lado={-1} angulos={dir} />

        {/* cabeça */}
        <g transform={`rotate(${pose === 'pensando' ? -6 : Math.sin(frame / 20) * 2} 200 280)`}>
          <circle cx={200} cy={205} r={80} fill={PELE} stroke={cores.tinta} strokeWidth={STROKE} />
          {/* cabelo */}
          <path
            d="M124 190 Q130 115 205 118 Q280 120 278 185 Q255 150 215 158 Q228 140 210 132 Q200 160 160 158 Q138 165 124 190 Z"
            fill={cores.tinta}
          />
          {/* óculos redondos */}
          <circle cx={170} cy={212} r={25} fill="#ffffff66" stroke={cores.tinta} strokeWidth={6} />
          <circle cx={232} cy={212} r={25} fill="#ffffff66" stroke={cores.tinta} strokeWidth={6} />
          <path d="M195 210 Q201 204 207 210" fill="none" stroke={cores.tinta} strokeWidth={5} />
          {/* olhos */}
          <g transform={`translate(${pontoX} 0)`}>
            <ellipse cx={172} cy={214} rx={6} ry={8 * piscando} fill={cores.tinta} />
            <ellipse cx={230} cy={214} rx={6} ry={8 * piscando} fill={cores.tinta} />
          </g>
          {/* sobrancelhas */}
          {pose === 'surpreso' || pose === 'pensando' ? (
            <>
              <path d="M150 178 Q168 166 186 176" fill="none" stroke={cores.tinta} strokeWidth={6} strokeLinecap="round" />
              <path
                d={pose === 'pensando' ? 'M216 182 Q234 178 252 184' : 'M216 176 Q234 166 252 178'}
                fill="none"
                stroke={cores.tinta}
                strokeWidth={6}
                strokeLinecap="round"
              />
            </>
          ) : null}
          {/* boca */}
          {p.boca === 'sorriso' && <path d="M178 252 Q200 270 222 252" fill="none" stroke={cores.tinta} strokeWidth={6} strokeLinecap="round" />}
          {p.boca === 'reta' && <path d="M184 258 L214 254" stroke={cores.tinta} strokeWidth={6} strokeLinecap="round" />}
          {p.boca === 'o' && <ellipse cx={201} cy={258} rx={11} ry={14} fill={cores.tinta} />}
          {p.boca === 'aberta' && <path d="M176 248 Q200 284 224 248 Z" fill={cores.tinta} />}
        </g>
        {/* "?" flutuando quando está pensando */}
        {pose === 'pensando' ? (
          <text
            x={300}
            y={110 + Math.sin(frame / 10) * 8}
            fontFamily='"Bebas Neue", sans-serif'
            fontSize={110}
            fill={cores.laranja}
            opacity={interpolate(frame, [8, 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
            transform={`rotate(12 300 110)${espelhar ? " translate(600 0) scale(-1 1)" : ""}`}
          >
            ?
          </text>
        ) : null}
      </g>
    </svg>
  );
};
