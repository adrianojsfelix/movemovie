import React from 'react';
import {AbsoluteFill} from 'remotion';
import {cores} from '../brand/theme';

/** Fundo de papel do modo ilustrado: cor quente + granulado fixo + vinheta leve. */
export const Papel: React.FC<{children?: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{backgroundColor: cores.papel}}>
    {children}
    <Granulado opacidade={0.09} />
    <AbsoluteFill
      style={{background: `radial-gradient(ellipse at center, transparent 55%, ${cores.papelSombra}AA 100%)`, pointerEvents: 'none'}}
    />
  </AbsoluteFill>
);

/** Textura de ruído em SVG (sem arquivos externos). */
export const Granulado: React.FC<{opacidade?: number; semente?: number}> = ({opacidade = 0.08, semente = 3}) => (
  <AbsoluteFill style={{opacity: opacidade, mixBlendMode: 'multiply', pointerEvents: 'none'}}>
    <svg width="100%" height="100%">
      <filter id={`grao-${semente}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed={semente} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#grao-${semente})`} />
    </svg>
  </AbsoluteFill>
);

/** Acabamento do modo documental: vinheta e granulado de filme. */
export const AcabamentoDocumental: React.FC = () => (
  <>
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.55) 100%)'}} />
    <AbsoluteFill style={{opacity: 0.12, mixBlendMode: 'overlay'}}>
      <svg width="100%" height="100%">
        <filter id="filme">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={7} />
        </filter>
        <rect width="100%" height="100%" filter="url(#filme)" />
      </svg>
    </AbsoluteFill>
  </>
);
