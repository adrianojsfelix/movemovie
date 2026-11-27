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
      const resp = await fetch(staticFile(`${props.projeto}/roteiro.json`));
      if (!resp.ok) throw new Error(`Não achei projetos/${props.projeto}/roteiro.json`);
      const roteiro = schemaRoteiro.parse(await resp.json());
      const {totalFrames} = temporizar(roteiro, video.fps);
      return {durationInFrames: totalFrames, props: {...props, roteiro}};
    }}
  />
);
