import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'titulo_capitulo'}>;

/** Abertura de capítulo: faixa laranja varre a tela e revela o título. */
export const TituloCapitulo: React.FC<Props> = ({numero, titulo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const faixa = interpolate(frame, [0, 12], [0, 100], {extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3)});
  const s = spring({frame: frame - 8, fps, config: {damping: 13}});
  return (
    <Papel>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div style={{position: 'absolute', top: '38%', height: '24%', left: 0, width: `${faixa}%`, background: cores.laranja}} />
        <div style={{position: 'relative', textAlign: 'center', transform: `translateY(${(1 - s) * 40}px)`, opacity: s}}>
          <div style={{fontFamily: fontes.texto, fontWeight: 800, fontSize: 40, letterSpacing: 14, color: cores.papel}}>
            CAPÍTULO {String(numero).padStart(2, '0')}
          </div>
          <div style={{fontFamily: fontes.impacto, fontSize: 170, lineHeight: 1, color: cores.tinta, letterSpacing: 4}}>{titulo}</div>
        </div>
      </AbsoluteFill>
    </Papel>
  );
};
