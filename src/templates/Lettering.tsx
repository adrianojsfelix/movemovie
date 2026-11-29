import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import {MidiaAsset} from '../components/Projeto';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'lettering'}> & {
  modo: 'ilustrado' | 'documental';
  /** Frame em que o texto começa a sair (fim da cena). */
  saidaEm?: number;
};

const ATRASO_PALAVRA = 3; // frames entre uma palavra e a próxima

const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%$]/g, '');

/** Índices das palavras do texto que formam o trecho em destaque (primeira ocorrência). */
function palavrasDestacadas(palavras: string[], destaque?: string): Set<number> {
  const alvo = (destaque ?? '').split(/\s+/).map(normalizar).filter(Boolean);
  if (!alvo.length) return new Set();
  const norm = palavras.map(normalizar);
  for (let i = 0; i + alvo.length <= norm.length; i++) {
    if (alvo.every((a, j) => norm[i + j] === a)) return new Set(alvo.map((_, j) => i + j));
  }
  return new Set();
}

/** Tamanho da letra pelo comprimento do texto (frases curtas ficam enormes). */
function tamanhoFonte(texto: string, estilo: Props['estilo'], comObjeto: boolean): number {
  const n = texto.length;
  const base = estilo === 'impacto' ? [270, 210, 160, 124, 100] : [190, 150, 118, 96, 80];
  const i = n <= 12 ? 0 : n <= 24 ? 1 : n <= 42 ? 2 : n <= 65 ? 3 : 4;
  return Math.round(base[i] * (comObjeto ? 0.78 : 1));
}

/**
 * Lettering: a frase toma o centro da tela. As palavras entram uma a uma, a palavra-chave ganha
 * cor e um sublinhado desenhado à mão, e formas geométricas compõem o fundo.
 */
export const Lettering: React.FC<Props> = ({texto, destaque, estilo = 'frase', apoio, cor = 'laranja', objeto, modo, saidaEm}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const escuro = modo === 'documental';
  const corTexto = escuro ? cores.branco : cores.tinta;
  const corDestaque = escuro ? cores.mostarda : cores[cor];
  const impacto = estilo === 'impacto';

  const palavras = texto.trim().split(/\s+/);
  const destacadas = palavrasDestacadas(palavras, destaque);
  const fonte = tamanhoFonte(texto, estilo, Boolean(objeto));
  const fimEntrada = palavras.length * ATRASO_PALAVRA + 10;

  // Saída: tudo sobe e some nos últimos frames
  const saida = saidaEm === undefined ? 0 : interpolate(frame, [saidaEm, saidaEm + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  // Respiração lenta do bloco inteiro (dá vida sem distrair)
  const deriva = interpolate(frame, [0, 300], [1, 1.035]);

  const formas = <FormasFundo frame={frame} escuro={escuro} estilo={estilo} cor={corDestaque} />;

  const bloco = (
    <div
      style={{
        maxWidth: objeto ? 1000 : 1560,
        textAlign: objeto ? 'left' : 'center',
        transform: `translateY(${-saida * 60}px) scale(${deriva})`,
        opacity: 1 - saida,
        position: 'relative',
      }}
    >
      {estilo === 'citacao' ? (
        <div
          style={{
            fontFamily: fontes.impacto,
            fontSize: 360,
            lineHeight: 0.6,
            height: 150,
            color: corDestaque,
            opacity: spring({frame, fps, config: {damping: 14}}),
          }}
        >
          “
        </div>
      ) : null}
      {apoio && estilo !== 'citacao' ? <Apoio texto={apoio} frame={frame} cor={corDestaque} escuro={escuro} /> : null}
      <div
        style={{
          fontFamily: impacto ? fontes.impacto : fontes.texto,
          fontWeight: impacto ? 400 : 800,
          fontStyle: estilo === 'citacao' ? 'italic' : 'normal',
          fontSize: fonte,
          lineHeight: impacto ? 0.95 : 1.12,
          letterSpacing: impacto ? 3 : -1,
          textTransform: impacto ? 'uppercase' : 'none',
          color: corTexto,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: objeto ? 'flex-start' : 'center',
          columnGap: impacto ? '0.22em' : '0.26em',
          rowGap: impacto ? '0.02em' : '0.08em',
        }}
      >
        {palavras.map((p, i) => {
          const s = spring({frame: frame - 4 - i * ATRASO_PALAVRA, fps, config: {damping: 13, stiffness: 150}});
          const ehDestaque = destacadas.has(i);
          // O sublinhado é desenhado depois que a frase inteira entrou
          const traco = interpolate(frame, [fimEntrada, fimEntrada + 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                position: 'relative',
                color: ehDestaque ? corDestaque : undefined,
                transform: `translateY(${(1 - s) * 50}px) rotate(${impacto ? (1 - s) * -6 : 0}deg)`,
                opacity: s,
              }}
            >
              {p}
              {ehDestaque ? <Sublinhado progresso={traco} cor={corDestaque} grosso={impacto} /> : null}
            </span>
          );
        })}
      </div>
      {apoio && estilo === 'citacao' ? (
        <div
          style={{
            marginTop: 34,
            fontFamily: fontes.texto,
            fontWeight: 600,
            fontSize: 38,
            color: escuro ? '#ffffffaa' : cores.tinta + 'aa',
            opacity: interpolate(frame, [fimEntrada, fimEntrada + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
          }}
        >
          — {apoio}
        </div>
      ) : null}
    </div>
  );

  const conteudo = (
    <>
      {formas}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: '120px 140px 200px', flexDirection: 'row', gap: 60}}>
        {bloco}
        {objeto ? <Objeto frame={frame} fps={fps} saida={saida} asset={objeto} /> : null}
      </AbsoluteFill>
    </>
  );
  return escuro ? <AbsoluteFill style={{backgroundColor: cores.noite}}>{conteudo}</AbsoluteFill> : <Papel>{conteudo}</Papel>;
};

/** Linha pequena acima da frase, com traço e espaçamento largo. */
const Apoio: React.FC<{texto: string; frame: number; cor: string; escuro: boolean}> = ({texto, frame, cor, escuro}) => {
  const p = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 16,
        marginBottom: 26,
        fontFamily: fontes.texto,
        fontWeight: 800,
        fontSize: 32,
        letterSpacing: 7,
        textTransform: 'uppercase',
        color: escuro ? '#ffffffcc' : cores.tinta,
        opacity: p,
      }}
    >
      <span style={{display: 'inline-block', width: 60 * p, height: 6, background: cor, borderRadius: 3}} />
      {texto}
    </div>
  );
};

/** Sublinhado "à mão" embaixo da palavra em destaque, revelado da esquerda para a direita. */
const Sublinhado: React.FC<{progresso: number; cor: string; grosso: boolean}> = ({progresso, cor, grosso}) => (
  <svg
    viewBox="0 0 100 12"
    preserveAspectRatio="none"
    style={{
      position: 'absolute',
      left: '-4%',
      bottom: grosso ? '-0.04em' : '-0.14em',
      width: '108%',
      height: '0.24em',
      overflow: 'visible',
      clipPath: `inset(-50% ${(1 - progresso) * 100}% -50% 0)`,
    }}
  >
    <path d="M2 8 C 25 3, 55 2, 98 6" fill="none" stroke={cor} strokeWidth={grosso ? 3.2 : 2.6} strokeLinecap="round" />
  </svg>
);

/** Formas geométricas de fundo: dão composição sem competir com o texto. */
const FormasFundo: React.FC<{frame: number; escuro: boolean; estilo: Props['estilo']; cor: string}> = ({frame, escuro, estilo, cor}) => {
  const s = (atraso: number) => interpolate(frame, [atraso, atraso + 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3)});
  const giro = frame * 0.15;
  const tom = escuro ? '#ffffff' : cores.tinta;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* círculo grande suave */}
      <div
        style={{
          position: 'absolute',
          right: -180,
          top: -160,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: cor,
          opacity: (escuro ? 0.1 : 0.13) * s(0),
          transform: `scale(${0.6 + 0.4 * s(0)})`,
        }}
      />
      {/* grade de pontos */}
      <svg style={{position: 'absolute', left: 90, bottom: 110, opacity: 0.22 * s(4)}} width={220} height={140}>
        {Array.from({length: 6 * 4}, (_, i) => (
          <circle key={i} cx={10 + (i % 6) * 40} cy={10 + Math.floor(i / 6) * 40} r={5} fill={tom} />
        ))}
      </svg>
      {/* anel girando devagar */}
      <svg style={{position: 'absolute', left: 150, top: 120, opacity: 0.35 * s(6), transform: `rotate(${giro}deg)`}} width={130} height={130}>
        <circle cx={65} cy={65} r={50} fill="none" stroke={cor} strokeWidth={10} strokeDasharray="60 24" />
      </svg>
      {/* "?" gigante vazado no estilo pergunta */}
      {estilo === 'pergunta' ? (
        <div
          style={{
            position: 'absolute',
            right: 120,
            bottom: -120,
            fontFamily: fontes.impacto,
            fontSize: 900,
            lineHeight: 1,
            color: 'transparent',
            WebkitTextStroke: `10px ${cor}`,
            opacity: 0.35 * s(2),
            transform: `rotate(${12 - s(2) * 4}deg)`,
          }}
        >
          ?
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Ilustração opcional ao lado da frase. */
const Objeto: React.FC<{frame: number; fps: number; saida: number; asset: NonNullable<Props['objeto']>}> = ({frame, fps, saida, asset}) => {
  const s = spring({frame: frame - 10, fps, config: {damping: 12, stiffness: 110}}) * (1 - saida);
  return (
    <div style={{flex: 'none', transform: `translateY(${Math.sin(frame / 18) * 10}px) scale(${s})`, opacity: s}}>
      <MidiaAsset asset={asset} modo="ilustrado" style={{width: 620, height: 560, objectFit: 'contain', mixBlendMode: 'multiply'}} />
    </div>
  );
};
