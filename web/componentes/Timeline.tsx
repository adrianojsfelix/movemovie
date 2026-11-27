import React, {useRef} from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import type {CenaTemporizada} from '../../src/tempo';
import {iconeTipo, mmss} from '../modelos';

const PX_POR_SEGUNDO_MIN = 14;

export const Timeline: React.FC<{
  roteiro: Roteiro;
  tempo: {cenas: CenaTemporizada[]; totalFrames: number};
  frame: number;
  selecionada: string | null;
  narracao: string | null;
  onSelecionar: (id: string) => void;
  onBuscar: (frame: number) => void;
}> = ({roteiro, tempo, frame, selecionada, narracao, onSelecionar, onBuscar}) => {
  const ref = useRef<HTMLDivElement>(null);
  const total = Math.max(1, tempo.totalFrames);
  const segundos = total / 30;
  const largura = `max(100%, ${Math.round(segundos * PX_POR_SEGUNDO_MIN)}px)`;
  const pct = (f: number) => `${(f / total) * 100}%`;

  // Marcas da régua a cada 5, 10 ou 30 s conforme a duração
  const passo = segundos > 600 ? 60 : segundos > 180 ? 30 : segundos > 60 ? 10 : 5;
  const marcas = Array.from({length: Math.floor(segundos / passo) + 1}, (_, i) => i * passo);

  const capitulos: {titulo: string; inicio: number}[] = [];
  for (const c of tempo.cenas) {
    const cap = roteiro.capitulos.find((k) => k.id === c.capitulo);
    if (cap && capitulos.at(-1)?.titulo !== cap.titulo) capitulos.push({titulo: cap.titulo, inicio: c.inicioFrame});
  }

  const buscarPeloClique = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    onBuscar(Math.round(((e.clientX - r.left) / r.width) * total));
  };

  return (
    <div className="timeline" aria-label="Linha do tempo">
      <div className="timeline-rolagem">
        <div className="timeline-trilhas" ref={ref} style={{width: largura}}>
          <div className="regua" onClick={buscarPeloClique}>
            {marcas.map((s) => (
              <span key={s} style={{left: pct(s * 30), transform: s === 0 ? 'none' : undefined}}>
                {mmss(s)}
              </span>
            ))}
          </div>
          <div className="trilha capitulos">
            {capitulos.map((c) => (
              <div key={c.inicio} className="capitulo" style={{left: pct(c.inicio)}}>
                {c.titulo}
              </div>
            ))}
          </div>
          <div className="trilha">
            {tempo.cenas.map((c) => (
              <div
                key={c.id}
                className={`bloco ${c.modo} ${c.id === selecionada ? 'ativo' : ''}`}
                style={{left: `calc(${pct(c.inicioFrame)} + 1px)`, width: `calc(${pct(c.duracaoFrames)} - 2px)`}}
                onClick={() => onSelecionar(c.id)}
                title={c.narracao}
              >
                <b>
                  {iconeTipo(c.visual.tipo)} {c.id}
                </b>
                <span>{c.texto_tela ?? c.narracao}</span>
              </div>
            ))}
          </div>
          <div className="trilha audio" onClick={buscarPeloClique}>
            <div className={`audio-barra ${narracao ? '' : 'vazia'}`}>
              {narracao ? `🎙 ${narracao}` : 'Narração ainda não gravada: as durações são estimadas pelo texto'}
            </div>
          </div>
          <div className="cabeca-leitura" style={{left: pct(frame)}} />
        </div>
      </div>
    </div>
  );
};
