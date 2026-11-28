import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Papel, AcabamentoDocumental} from '../components/Papel';
import {MidiaAsset} from '../components/Projeto';
import {cores} from '../brand/theme';
import {escalaDesfoque, filtroCss} from '../components/efeitos';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'imagem'}> & {modo: 'ilustrado' | 'documental'};

/**
 * Documental: foto em tela cheia com movimento lento de câmera (Ken Burns).
 * Ilustrado: ilustração do Gemini sobre o papel, entrando com "pop" e flutuando.
 */
export const CenaImagem: React.FC<Props> = ({asset, movimento = 'zoom_in', modo, efeitos}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const p = interpolate(frame, [0, durationInFrames], [0, 1]);

  if (modo === 'documental') {
    const escala = movimento === 'zoom_out' ? 1.18 - 0.13 * p : movimento === 'zoom_in' ? 1.05 + 0.13 * p : 1.12;
    const x = movimento === 'pan_esquerda' ? 40 - 80 * p : movimento === 'pan_direita' ? -40 + 80 * p : 0;
    return (
      <AbsoluteFill style={{backgroundColor: cores.noite, overflow: 'hidden'}}>
        <AbsoluteFill style={{transform: `scale(${escala * escalaDesfoque(efeitos)}) translateX(${x}px)`, filter: filtroCss(efeitos)}}>
          <MidiaAsset asset={asset} modo="documental" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        </AbsoluteFill>
        <AcabamentoDocumental />
      </AbsoluteFill>
    );
  }

  const entrada = spring({frame, fps, config: {damping: 12, stiffness: 100}});
  const flutua = Math.sin(frame / 20) * 12;
  const escala = movimento === 'zoom_in' ? 0.96 + 0.06 * p : movimento === 'zoom_out' ? 1.02 - 0.06 * p : 1;
  return (
    <Papel>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div style={{transform: `translateY(${flutua + (1 - entrada) * 80}px) scale(${escala * (0.8 + 0.2 * entrada)})`, opacity: entrada, filter: filtroCss(efeitos)}}>
          <MidiaAsset asset={asset} modo="ilustrado" style={{width: 1400, height: 800, objectFit: 'contain', mixBlendMode: 'multiply'}} />
        </div>
      </AbsoluteFill>
    </Papel>
  );
};
