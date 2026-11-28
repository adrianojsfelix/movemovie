import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender} from 'remotion';
import './brand/fonts';
import {cores} from './brand/theme';
import type {Roteiro} from './schema/roteiro';
import {temporizar, type CenaTemporizada} from './tempo';
import {FRAMES_SAIDA, sonsAtivos, sonsDaCena, volumeSom} from './sons';
import {ProjetoContext, urlAsset, urlGlobal} from './components/Projeto';
import {Legenda} from './components/Legenda';
import {TextoTela} from './components/TextoTela';
import {BarraCapitulos, type SegmentoCapitulo} from './components/BarraCapitulos';
import {NumeroGrande} from './templates/NumeroGrande';
import {CenaPersonagem} from './templates/CenaPersonagem';
import {CenaImagem} from './templates/CenaImagem';
import {CenaVideo} from './templates/CenaVideo';
import {CardManchete} from './templates/CardManchete';
import {Comparacao} from './templates/Comparacao';
import {TituloCapitulo} from './templates/TituloCapitulo';

export type VideoProps = {
  projeto: string;
  roteiro?: Roteiro;
  /** Base URL dos arquivos do projeto (usada pelo player da plataforma). Vazio = staticFile do Remotion. */
  baseArquivos?: string;
};

const Visual: React.FC<{cena: CenaTemporizada; proxima?: CenaTemporizada}> = ({cena, proxima}) => {
  const v = cena.visual;
  switch (v.tipo) {
    case 'numero_grande':
      return <NumeroGrande {...v} modo={cena.modo} />;
    case 'personagem':
      return (
        <CenaPersonagem
          {...v}
          saidaEm={cena.duracaoFrames - FRAMES_SAIDA}
          sair={!proxima || proxima.visual.tipo !== 'personagem'}
        />
      );
    case 'imagem':
      return <CenaImagem {...v} modo={cena.modo} />;
    case 'video':
      return <CenaVideo {...v} />;
    case 'card_manchete':
      return <CardManchete {...v} />;
    case 'comparacao':
      return <Comparacao {...v} modo={cena.modo} comTextoTela={Boolean(cena.texto_tela)} />;
    case 'titulo_capitulo':
      return <TituloCapitulo {...v} />;
  }
};

const useFontes = () => {
  const [handle] = useState(() => delayRender('carregando fontes'));
  useEffect(() => {
    Promise.all([
      document.fonts.load('100px "Bebas Neue"'),
      document.fonts.load('800 50px "Archivo"'),
      document.fonts.load('600 50px "Archivo"'),
    ]).finally(() => continueRender(handle));
  }, [handle]);
};

export const Video: React.FC<VideoProps> = ({projeto, roteiro, baseArquivos}) => {
  useFontes();
  if (!roteiro) return <AbsoluteFill style={{backgroundColor: cores.noite}} />;
  const {cenas} = temporizar(roteiro, 30);
  const ctx = {projeto, base: baseArquivos};

  // Segmentos da barra de capítulos
  const segmentos: SegmentoCapitulo[] = [];
  for (const c of cenas) {
    const titulo = roteiro.capitulos.find((cap) => cap.id === c.capitulo)?.titulo ?? '';
    const ultimo = segmentos[segmentos.length - 1];
    if (ultimo && ultimo.titulo === titulo) ultimo.fim = c.inicioFrame + c.duracaoFrames;
    else segmentos.push({titulo, inicio: c.inicioFrame, fim: c.inicioFrame + c.duracaoFrames});
  }

  return (
    <ProjetoContext.Provider value={ctx}>
      <AbsoluteFill style={{backgroundColor: cores.noite}}>
        {cenas.map((cena, i) => (
          <Sequence key={cena.id} from={cena.inicioFrame} durationInFrames={cena.duracaoFrames} name={`${cena.id} · ${cena.visual.tipo}`}>
            <Visual cena={cena} proxima={cenas[i + 1]} />
            {cena.texto_tela ? <TextoTela texto={cena.texto_tela} modo={cena.modo} saidaEm={cena.duracaoFrames - FRAMES_SAIDA} /> : null}
            {cena.legenda && cena.visual.tipo !== 'card_manchete' && cena.visual.tipo !== 'titulo_capitulo' ? (
              <Legenda palavras={cena.palavrasRel} modo={cena.modo} />
            ) : null}
            <BarraCapitulosRelativa segmentos={segmentos} offset={cena.inicioFrame} escuro={cena.modo === 'documental'} />
          </Sequence>
        ))}
        {sonsAtivos(roteiro)
          ? cenas.flatMap((cena, i) =>
              sonsDaCena(cena, cenas[i - 1], cenas[i + 1]).map((som, j) => (
                <Sequence key={`${cena.id}-som-${j}`} from={cena.inicioFrame + som.frame} durationInFrames={40} name={`♪ ${som.som}`} layout="none">
                  <Audio src={urlGlobal(ctx, `_sons/${som.som}.wav`)} volume={volumeSom(roteiro, som.volume)} />
                </Sequence>
              )),
            )
          : null}
        {roteiro.narracao ? <Audio src={urlAsset(ctx, roteiro.narracao.arquivo)} /> : null}
        {roteiro.musica ? <Audio src={urlAsset(ctx, roteiro.musica.arquivo)} volume={roteiro.musica.volume} loop /> : null}
      </AbsoluteFill>
    </ProjetoContext.Provider>
  );
};

/** Dentro de uma Sequence o frame é relativo; ajusta para a barra usar o tempo global. */
const BarraCapitulosRelativa: React.FC<{segmentos: SegmentoCapitulo[]; offset: number; escuro: boolean}> = ({segmentos, offset, escuro}) => (
  <BarraCapitulos
    segmentos={segmentos.map((s) => ({...s, inicio: s.inicio - offset, fim: s.fim - offset}))}
    escuro={escuro}
  />
);
