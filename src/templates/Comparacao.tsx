import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'comparacao'}> & {modo: 'ilustrado' | 'documental'; comTextoTela?: boolean};

/** Barras que crescem uma a uma, para comparar valores (preços, populações, salários...). */
export const Comparacao: React.FC<Props> = ({itens, modo, comTextoTela}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const max = Math.max(...itens.map((i) => i.valor));
  const escuro = modo === 'documental';
  const paleta = ['ceu', 'laranja', 'mostarda', 'verde', 'tinta'] as const;
  // Poucas barras: colunas mais largas (rótulos longos cabem); com texto de impacto: barras mais baixas
  const largura = itens.length <= 2 ? 380 : itens.length <= 3 ? 300 : 230;
  const alturaMax = comTextoTela ? 360 : 430;

  const conteudo = (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'flex-end', flexDirection: 'row', gap: 70, paddingBottom: 220, paddingTop: comTextoTela ? 300 : 260}}>
      {itens.map((item, i) => {
        const s = spring({frame: frame - 6 - i * 7, fps, config: {damping: 14, stiffness: 90}});
        const altura = (item.valor / max) * alturaMax * s;
        const cor = cores[item.cor ?? paleta[i % paleta.length]];
        return (
          <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: largura}}>
            <div style={{fontFamily: fontes.impacto, fontSize: 84, whiteSpace: 'nowrap', color: escuro ? cores.branco : cores.tinta, opacity: s}}>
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
