import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {cores, fontes} from '../brand/theme';
import {AcabamentoDocumental} from '../components/Papel';
import {MidiaAsset} from '../components/Projeto';
import {EFEITOS_FUNDO_CARD, escalaDesfoque, filtroCss} from '../components/efeitos';
import type {Visual} from '../schema/roteiro';

type Props = Extract<Visual, {tipo: 'card_manchete'}>;

/** Borda de papel rasgado, gerada de forma determinística (mesma forma em todo frame). */
function bordaRasgada(largura: number, altura: number, semente: number): string {
  let s = semente;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const passos = 46;
  const topo: string[] = [];
  const base: string[] = [];
  for (let i = 0; i <= passos; i++) {
    const x = (i / passos) * largura;
    topo.push(`${x.toFixed(1)},${(rnd() * 22).toFixed(1)}`);
    base.push(`${(largura - x).toFixed(1)},${(altura - rnd() * 22).toFixed(1)}`);
  }
  return [...topo, ...base].join(' ');
}

/**
 * Card de manchete REAL: veículo, manchete com marca-texto animado, data e domínio da fonte.
 * O roteiro precisa trazer a URL da notícia; o canal nunca inventa manchetes.
 */
export const CardManchete: React.FC<Props> = ({veiculo, manchete, destaque, data, url, imagem, fundo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const entrada = spring({frame, fps, config: {damping: 15, stiffness: 90}});
  const marcador = interpolate(frame, [18, 38], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const deriva = interpolate(frame, [0, 300], [1, 1.04]);

  const L = 1560;
  const A = 640;
  const i = destaque ? manchete.toLowerCase().indexOf(destaque.toLowerCase()) : -1;
  const antes = i >= 0 ? manchete.slice(0, i) : manchete;
  const meio = i >= 0 ? manchete.slice(i, i + destaque!.length) : '';
  const depois = i >= 0 ? manchete.slice(i + destaque!.length) : '';
  let dominio = url;
  try {
    dominio = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    // mantém a URL crua
  }

  const efeitosFundo = fundo?.efeitos ?? EFEITOS_FUNDO_CARD;
  return (
    <AbsoluteFill style={{backgroundColor: cores.noite}}>
      {fundo ? (
        <AbsoluteFill style={{transform: `scale(${interpolate(frame, [0, 300], [1.06, 1.14]) * escalaDesfoque(efeitosFundo)})`, filter: filtroCss(efeitosFundo)}}>
          <MidiaAsset asset={fundo.asset} modo="documental" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div
          style={{
            position: 'relative',
            width: L,
            height: A,
            transform: `translateY(${(1 - entrada) * 700}px) rotate(${-1.5 + (1 - entrada) * 6}deg) scale(${deriva})`,
          }}
        >
          <svg width={L} height={A} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.5))'}}>
            <polygon points={bordaRasgada(L, A, 17)} fill="#F2EFE8" />
          </svg>
          {imagem ? (
            <div
              style={{
                position: 'absolute',
                left: 70,
                top: 110,
                width: 420,
                height: 420,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `10px solid ${cores.ceu}`,
                filter: 'grayscale(1) contrast(1.1)',
              }}
            >
              <MidiaAsset asset={imagem} modo="documental" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
            </div>
          ) : null}
          <div
            style={{
              position: 'absolute',
              left: imagem ? 560 : 110,
              right: 100,
              top: 90,
              bottom: 80,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 26,
              fontFamily: fontes.texto,
              color: cores.noite,
            }}
          >
            <div style={{fontWeight: 800, fontSize: 40, letterSpacing: 6, textTransform: 'uppercase', color: cores.laranja}}>{veiculo}</div>
            <div style={{fontWeight: 800, fontSize: 62, lineHeight: 1.18}}>
              {antes}
              {meio ? (
                <span
                  style={{
                    backgroundImage: `linear-gradient(${cores.mostarda}, ${cores.mostarda})`,
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: `${marcador}% 78%`,
                    backgroundPosition: '0 70%',
                  }}
                >
                  {meio}
                </span>
              ) : null}
              {depois}
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 600, opacity: 0.6}}>
              <span>{data}</span>
              <span>{dominio}</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
      <AcabamentoDocumental />
    </AbsoluteFill>
  );
};
