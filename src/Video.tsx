import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Freeze, Sequence, continueRender, delayRender} from 'remotion';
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
import {Lettering} from './templates/Lettering';
import {CenaImagem} from './templates/CenaImagem';
import {CenaVideo} from './templates/CenaVideo';
import {CardManchete} from './templates/CardManchete';
import {Comparacao} from './templates/Comparacao';
import {TituloCapitulo} from './templates/TituloCapitulo';
import {EntradaTransicao, FRAMES_TRANSICAO} from './components/Transicao';
import {curvaMusica} from './musica';
import {ErroCena} from './components/ErroCena';

export type VideoProps = {
  projeto: string;
  roteiro?: Roteiro;
  /** Base URL dos arquivos do projeto (usada pelo player da plataforma). Vazio = staticFile do Remotion. */
  baseArquivos?: string;
};

const Visual: React.FC<{cena: CenaTemporizada}> = ({cena}) => {
  const v = cena.visual;
  switch (v.tipo) {
    case 'numero_grande':
      return <NumeroGrande {...v} modo={cena.modo} />;
    case 'lettering':
      return <Lettering {...v} modo={cena.modo} saidaEm={cena.duracaoFrames - FRAMES_SAIDA} />;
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
  const {cenas, totalFrames} = temporizar(roteiro, 30);
  const ctx = {projeto, base: baseArquivos};
  const musica = roteiro.musica;
  const curva = musica ? curvaMusica(cenas, totalFrames, 30, musica.volume, musica.ducking) : null;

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
        {cenas.map((cena, i) => {
          const conteudo = (
            <ErroCena id={cena.id}>
              <Visual cena={cena} />
              {cena.texto_tela && cena.visual.tipo !== 'lettering' ? <TextoTela texto={cena.texto_tela} modo={cena.modo} saidaEm={cena.duracaoFrames - FRAMES_SAIDA} /> : null}
              {cena.legenda && cena.visual.tipo !== 'card_manchete' && cena.visual.tipo !== 'titulo_capitulo' ? (
                <Legenda palavras={cena.palavrasRel} modo={cena.modo} />
              ) : null}
              <BarraCapitulosRelativa segmentos={segmentos} offset={cena.inicioFrame} escuro={cena.modo === 'documental'} />
            </ErroCena>
          );
          const tipo = cena.transicao ?? roteiro.transicao_padrao ?? 'corte';
          // Com transição, a cena começa alguns frames antes do corte, por cima da anterior,
          // mostrando o primeiro quadro congelado até o corte (a narração não se move).
          const T = tipo !== 'corte' && i > 0 ? Math.min(FRAMES_TRANSICAO, cenas[i - 1].duracaoFrames - 1) : 0;
          if (!T) {
            return (
              <Sequence key={cena.id} from={cena.inicioFrame} durationInFrames={cena.duracaoFrames} name={`${cena.id} · ${cena.visual.tipo}`} premountFor={45}>
                {conteudo}
              </Sequence>
            );
          }
          return (
            <Sequence key={cena.id} from={cena.inicioFrame - T} durationInFrames={cena.duracaoFrames + T} name={`${cena.id} · ${cena.visual.tipo} (${tipo})`} premountFor={45}>
              <EntradaTransicao tipo={tipo}>
                <Freeze frame={T} active={(f) => f < T}>
                  <Sequence from={T} durationInFrames={cena.duracaoFrames}>
                    {conteudo}
                  </Sequence>
                </Freeze>
              </EntradaTransicao>
            </Sequence>
          );
        })}
        {sonsAtivos(roteiro)
          ? cenas.flatMap((cena, i) =>
              sonsDaCena(cena, cenas[i - 1], cenas[i + 1], cena.transicao ?? roteiro.transicao_padrao ?? 'corte').map((som, j) => (
                <Sequence key={`${cena.id}-som-${j}`} from={Math.max(0, cena.inicioFrame + som.frame)} durationInFrames={40} name={`♪ ${som.som}`} layout="none">
                  <Audio src={urlGlobal(ctx, `_sons/${som.som}.wav`)} volume={volumeSom(roteiro, som.volume)} />
                </Sequence>
              )),
            )
          : null}
        {roteiro.narracao ? <Audio src={urlAsset(ctx, roteiro.narracao.arquivo)} /> : null}
        {musica && curva ? <Audio src={urlAsset(ctx, musica.arquivo)} volume={(f) => curva[Math.min(curva.length - 1, Math.max(0, f))]} loop /> : null}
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
