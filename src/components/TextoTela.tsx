import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';

/** Palavra(s) de impacto na tela. Ilustrado: grande no topo. Documental: tarja no canto. */
export const TextoTela: React.FC<{texto: string; modo: 'ilustrado' | 'documental'}> = ({texto, modo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 6, fps, config: {damping: 14, stiffness: 160}});

  if (modo === 'documental') {
    return (
      <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'flex-start', padding: '90px 110px'}}>
        <div
          style={{
            fontFamily: fontes.impacto,
            fontSize: 96,
            letterSpacing: 3,
            color: cores.noite,
            background: cores.mostarda,
            padding: '6px 26px 0',
            transform: `translateX(${(1 - s) * -60}px)`,
            opacity: s,
            clipPath: `inset(0 ${(1 - s) * 100}% 0 0)`,
          }}
        >
          {texto}
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: 80}}>
      <div
        style={{
          fontFamily: fontes.impacto,
          fontSize: 130,
          letterSpacing: 4,
          color: cores.tinta,
          transform: `scale(${0.6 + 0.4 * s}) rotate(${(1 - s) * -4}deg)`,
          opacity: s,
        }}
      >
        {texto}
      </div>
    </AbsoluteFill>
  );
};
