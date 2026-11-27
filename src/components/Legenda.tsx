import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Palavra} from '../schema/roteiro';
import {cores, fontes} from '../brand/theme';

const POR_BLOCO = 5;

/** Legenda em blocos curtos com a palavra falada destacada (estilo "karaokê"). */
export const Legenda: React.FC<{palavras: Palavra[]; modo: 'ilustrado' | 'documental'}> = ({palavras, modo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (palavras.length === 0) return null;

  // Bloco = grupo de até 5 palavras, quebrando também em pontuação.
  const blocos: Palavra[][] = [];
  let atual: Palavra[] = [];
  for (const p of palavras) {
    atual.push(p);
    if (atual.length >= POR_BLOCO || /[.,;:!?]$/.test(p.texto)) {
      blocos.push(atual);
      atual = [];
    }
  }
  if (atual.length) blocos.push(atual);

  const bloco = blocos.find((b) => t < b[b.length - 1].fim + 0.05) ?? blocos[blocos.length - 1];
  if (t < bloco[0].inicio - 0.1) return null;

  const escuro = modo === 'documental';
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 90}}>
      <div
        style={{
          fontFamily: fontes.texto,
          fontWeight: 800,
          fontSize: 50,
          lineHeight: 1.2,
          padding: '12px 28px',
          borderRadius: 14,
          background: escuro ? 'rgba(0,0,0,0.55)' : 'transparent',
          color: escuro ? cores.branco : cores.tinta,
          textShadow: escuro ? 'none' : `0 0 18px ${cores.papel}, 0 0 6px ${cores.papel}`,
          maxWidth: 1500,
          textAlign: 'center',
        }}
      >
        {bloco.map((p, i) => {
          const falando = t >= p.inicio && t < p.fim + 0.05;
          return (
            <span key={i} style={{color: falando ? (escuro ? cores.mostarda : cores.laranja) : undefined}}>
              {p.texto}
              {i < bloco.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
