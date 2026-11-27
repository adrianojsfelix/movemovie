import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'comparacao'}> & {modo: 'ilustrado' | 'documental'};

/** Barras que crescem uma a uma, para comparar valores (preços, populações, salários...). */
export const Comparacao: React.FC<Props> = ({itens, modo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const max = Math.max(...itens.map((i) => i.valor));
  const escuro = modo === 'documental';
  const paleta = ['ceu', 'laranja', 'mostarda', 'verde', 'tinta'] as const;

  const conteudo = (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'flex-end', flexDirection: 'row', gap: 70, paddingBottom: 220, paddingTop: 260}}>
      {itens.map((item, i) => {
        const s = spring({frame: frame - 6 - i * 7, fps, config: {damping: 14, stiffness: 90}});
        const altura = (item.valor / max) * 430 * s;
        const cor = cores[item.cor ?? paleta[i % paleta.length]];
        return (
          <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: 230}}>
            <div style={{fontFamily: fontes.impacto, fontSize: 84, color: escuro ? cores.branco : cores.tinta, opacity: s}}>
              {item.texto ?? item.valor.toLocaleString('pt-BR')}
            </div>
            <div
              style={{
                width: 190,
                height: altura,
                background: cor,
                border: escuro ? 'none' : `7px solid ${cores.tinta}`,
                borderRadius: '18px 18px 4px 4px',
              }}
            />
            <div
              style={{
                fontFamily: fontes.texto,
                fontWeight: 800,
                fontSize: 34,
                textTransform: 'uppercase',
                letterSpacing: 2,
                color: escuro ? '#ffffffcc' : cores.tinta,
                textAlign: 'center',
                height: 86,
                opacity: s,
              }}
            >
              {item.rotulo}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
  return escuro ? <AbsoluteFill style={{backgroundColor: cores.noite}}>{conteudo}</AbsoluteFill> : <Papel>{conteudo}</Papel>;
};
