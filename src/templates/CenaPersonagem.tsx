import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {Papel} from '../components/Papel';
import {Mascote} from '../components/Mascote';
import {MidiaAsset} from '../components/Projeto';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'personagem'}> & {
  /** Frame em que os elementos começam a sair. */
  saidaEm?: number;
  /** O mascote sai de cena (a próxima cena não tem mascote). */
  sair?: boolean;
};

/** O mascote em cena, opcionalmente com um objeto ilustrado (Gemini) ao lado e um balão de fala. */
export const CenaPersonagem: React.FC<Props> = ({pose, posicao = 'centro', fala, objeto, saidaEm, sair}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const temObjeto = Boolean(objeto);
  const lado = temObjeto && posicao === 'centro' ? 'esquerda' : posicao;
  const xMascote = lado === 'esquerda' ? '-28%' : lado === 'direita' ? '28%' : '0%';
  // O balão fica do lado de dentro da tela
  const balaoAEsquerda = lado === 'direita';

  const progSaida = saidaEm === undefined ? 0 : interpolate(frame, [saidaEm, saidaEm + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const saiMascote = sair ? progSaida : 0;
  const objEntrada = spring({frame: frame - 8, fps, config: {damping: 12, stiffness: 110}}) * (1 - progSaida);
  const flutua = Math.sin(frame / 18) * 10;

  const letras = fala ? Math.floor(interpolate(frame, [10, 10 + fala.length * 1.2], [0, fala.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})) : 0;

  return (
    <Papel>
      {objeto ? (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', left: lado === 'esquerda' ? '30%' : '-30%'}}>
          <div style={{transform: `translateY(${flutua}px) scale(${objEntrada})`, opacity: objEntrada}}>
            <MidiaAsset asset={objeto} modo="ilustrado" style={{width: 820, height: 620, objectFit: 'contain', mixBlendMode: 'multiply'}} />
          </div>
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: 175,
          transform: `translateX(${xMascote}) translateY(${saiMascote * 120}px)`,
          opacity: 1 - saiMascote,
        }}
      >
        <Mascote pose={pose} altura={650} />
      </AbsoluteFill>
      {fala ? (
        <AbsoluteFill style={{transform: `translateX(${xMascote})`, alignItems: 'center'}}>
          <div
            style={{
              position: 'absolute',
              top: 270, // abaixo do texto de impacto, ao lado da cabeça do mascote
              left: balaoAEsquerda ? undefined : 'calc(50% + 110px)',
              right: balaoAEsquerda ? 'calc(50% + 110px)' : undefined,
              maxWidth: 560,
              padding: '26px 34px',
              background: cores.branco,
              border: `7px solid ${cores.tinta}`,
              borderRadius: 40,
              fontFamily: fontes.texto,
              fontWeight: 800,
              fontSize: 44,
              color: cores.tinta,
              opacity: frame > 8 ? 1 - progSaida : 0,
              transform: `scale(${1 - progSaida * 0.3})`,
            }}
          >
            {fala.slice(0, letras)}
            <span style={{opacity: 0}}>{fala.slice(letras)}</span>
          </div>
        </AbsoluteFill>
      ) : null}
    </Papel>
  );
};
