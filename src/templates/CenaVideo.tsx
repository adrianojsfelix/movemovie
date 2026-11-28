import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {AcabamentoDocumental} from '../components/Papel';
import {MidiaAsset} from '../components/Projeto';
import {cores} from '../brand/theme';
import {escalaDesfoque, filtroCss} from '../components/efeitos';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'video'}>;

/** Clipe de arquivo (Pexels ou seu) em tela cheia, com leve zoom e acabamento de filme. */
export const CenaVideo: React.FC<Props> = ({asset, efeitos}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const escala = interpolate(frame, [0, durationInFrames], [1.04, 1.12]);
  return (
    <AbsoluteFill style={{backgroundColor: cores.noite, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${escala * escalaDesfoque(efeitos)})`, filter: filtroCss(efeitos)}}>
        <MidiaAsset asset={asset} modo="documental" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AcabamentoDocumental />
    </AbsoluteFill>
  );
};
