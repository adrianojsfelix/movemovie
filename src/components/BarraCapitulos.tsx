import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {cores, fontes} from '../brand/theme';

export type SegmentoCapitulo = {titulo: string; inicio: number; fim: number};

/** Barra fina de progresso dividida por capítulos, no rodapé. */
export const BarraCapitulos: React.FC<{segmentos: SegmentoCapitulo[]; escuro: boolean}> = ({segmentos, escuro}) => {
  const frame = useCurrentFrame();
  if (segmentos.length < 2) return null;
  const total = segmentos[segmentos.length - 1].fim;
  const atual = segmentos.find((s) => frame >= s.inicio && frame < s.fim);
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end'}}>
      {atual ? (
        <div
          style={{
            position: 'absolute',
            right: 40,
            bottom: 26,
            fontFamily: fontes.texto,
            fontWeight: 600,
            fontSize: 22,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: escuro ? '#ffffffaa' : cores.tinta + 'aa',
          }}
        >
          {atual.titulo}
        </div>
      ) : null}
      <div style={{display: 'flex', gap: 6, height: 6, margin: '0 0 12px', padding: '0 40px'}}>
        {segmentos.map((s, i) => {
          const progresso = Math.min(1, Math.max(0, (frame - s.inicio) / (s.fim - s.inicio)));
          return (
            <div
              key={i}
              style={{
                flex: (s.fim - s.inicio) / total,
                background: escuro ? '#ffffff33' : cores.tinta + '22',
                borderRadius: 3,
                overflow: 'hidden',
              }}
            >
              <div style={{width: `${progresso * 100}%`, height: '100%', background: cores.laranja}} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
