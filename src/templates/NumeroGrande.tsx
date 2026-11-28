import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'numero_grande'}> & {modo: 'ilustrado' | 'documental'};

/** Número gigante que "conta" até o valor final. Ex.: 1,43 bilhão / 700 / $1200. */
export const NumeroGrande: React.FC<Props> = ({valor, prefixo, sufixo, rotulo, cor = 'laranja', modo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const entrada = spring({frame, fps, config: {damping: 13, stiffness: 120}});
  const contagem = interpolate(frame, [0, fps * 1.1], [0, 1], {extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3)});

  // Conta só se o valor for numérico; mantém o formato (vírgula decimal, separador de milhar).
  // Só conta números no formato brasileiro (1.234.567,89). "11.11" ou "24/7" aparecem como estão.
  const formatoNumero = /^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(valor);
  const alvo = formatoNumero ? Number(valor.replace(/\./g, '').replace(',', '.')) : NaN;
  const casas = valor.includes(',') ? valor.split(',')[1].length : 0;
  const exibido = Number.isFinite(alvo)
    ? (alvo * contagem).toLocaleString('pt-BR', {minimumFractionDigits: casas, maximumFractionDigits: casas})
    : valor;

  const escuro = modo === 'documental';
  const conteudo = (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', flexDirection: 'column'}}>
      <div
        style={{
          fontFamily: fontes.impacto,
          fontSize: 340,
          lineHeight: 0.9,
          color: escuro ? cores.mostarda : cores[cor],
          transform: `scale(${0.7 + 0.3 * entrada})`,
          opacity: entrada,
          letterSpacing: 6,
          textShadow: escuro ? 'none' : `10px 10px 0 ${cores.tinta}22`,
        }}
      >
        {prefixo}
        {exibido}
        {sufixo ? <span style={{fontSize: 170, marginLeft: 20}}>{sufixo}</span> : null}
      </div>
      {rotulo ? (
        <div
          style={{
            fontFamily: fontes.texto,
            fontWeight: 800,
            fontSize: 54,
            textTransform: 'uppercase',
            letterSpacing: 6,
            marginTop: 20,
            color: escuro ? cores.branco : cores.tinta,
            opacity: interpolate(frame, [12, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
            transform: `translateY(${interpolate(frame, [12, 24], [30, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}px)`,
          }}
        >
          {rotulo}
        </div>
      ) : null}
    </AbsoluteFill>
  );
  return escuro ? <AbsoluteFill style={{backgroundColor: cores.noite}}>{conteudo}</AbsoluteFill> : <Papel>{conteudo}</Papel>;
};
