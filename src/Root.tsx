import React from 'react';
import {Composition, staticFile} from 'remotion';
import {Video, type VideoProps} from './Video';
import {roteiro as schemaRoteiro} from './schema/roteiro';
import {temporizar} from './tempo';
import {video} from './brand/theme';

/**
 * Uma composição por formato. O projeto (pasta em projetos/) é escolhido pela prop "projeto".
 * O roteiro é lido de projetos/<projeto>/roteiro.json e validado antes de renderizar.
 */
export const Root: React.FC = () => (
  <Composition
    id="Video"
    component={Video}
    width={video.largura}
    height={video.altura}
    fps={video.fps}
    durationInFrames={300}
    defaultProps={{projeto: 'exemplo'} as VideoProps}
    calculateMetadata={async ({props}: {props: VideoProps}) => {
      // No servidor da plataforma, os arquivos vêm por HTTP (sem copiar a pasta de projetos)
      const url = props.baseArquivos ? `${props.baseArquivos}/${props.projeto}/roteiro.json` : staticFile(`${props.projeto}/roteiro.json`);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Não achei projetos/${props.projeto}/roteiro.json`);
      const roteiro = schemaRoteiro.parse(await resp.json());
      const {totalFrames} = temporizar(roteiro, video.fps);
      return {durationInFrames: totalFrames, props: {...props, roteiro}};
    }}
  />
);
