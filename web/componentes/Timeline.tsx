import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import type {CenaTemporizada} from '../../src/tempo';
import {iconeTipo, mmss} from '../modelos';
import {OndaAudio} from './OndaAudio';

const NOMES_TRANSICAO: Record<string, string> = {corte: '', fade: 'Fade', deslizar: 'Deslizar', zoom: 'Zoom', desfoque: 'Desfoque'};

/**
 * Linha do tempo de editor de vídeo: zoom (Ctrl+rolagem), agulha arrastável, blocos que se
 * reordenam arrastando, borda para aparar a duração (ou mover o corte, depois de sincronizar),
 * forma de onda da narração, trilha de música e marcas de transição.
 */
export const Timeline: React.FC<{
  slug: string;
  roteiro: Roteiro;
  tempo: {cenas: CenaTemporizada[]; totalFrames: number};
  frame: number;
  selecionada: string | null;
  narracao: string | null;
  onSelecionar: (id: string) => void;
  onBuscar: (frame: number) => void;
  onReordenar: (de: number, para: number) => void;
  onAparar: (id: string, segundos: number) => void;
  onMoverCorte: (indiceCena: number, segundos: number) => void;
  onAbrirMusica: () => void;
  onSoltarMidia: (idCena: string, arquivo: string) => void;
}> = (p) => {
  const {roteiro, tempo, frame, selecionada, narracao} = p;
  const rolagem = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(1000);
  const [zoom, setZoom] = useState<number | null>(null); // px por segundo (null = caber na tela)
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const total = Math.max(1, tempo.totalFrames);
  const segundos = total / 30;
  const sincronizado = roteiro.cenas.every((c) => c.tempo);

  useLayoutEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setLargura(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const caber = Math.max(2, (largura - 4) / segundos);
  const pxs = zoom ?? caber;
  const larguraTotal = Math.max(largura - 4, segundos * pxs);
  const x = (f: number) => (f / 30) * pxs;

  // Ctrl + rolagem = zoom em volta do mouse
  useEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const tMouse = (el.scrollLeft + e.clientX - r.left) / pxs;
      const novo = Math.min(240, Math.max(caber, pxs * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      setZoom(novo <= caber * 1.01 ? null : novo);
      requestAnimationFrame(() => (el.scrollLeft = tMouse * novo - (e.clientX - r.left)));
    };
    el.addEventListener('wheel', roda, {passive: false});
    return () => el.removeEventListener('wheel', roda);
  }, [pxs, caber]);

  // Mantém a agulha visível durante a reprodução
  useEffect(() => {
    const el = rolagem.current;
    if (!el || zoom === null) return;
    const px = x(frame);
    if (px < el.scrollLeft || px > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = px - 80;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  // Agulha: clicar ou arrastar na régua
  const arrastarAgulha = (e: React.PointerEvent) => {
    const el = rolagem.current!;
    const r = el.getBoundingClientRect();
    const mover = (cx: number) => p.onBuscar(Math.max(0, Math.min(total - 1, Math.round(((el.scrollLeft + cx - r.left) / pxs) * 30))));
    mover(e.clientX);
    const mv = (ev: PointerEvent) => mover(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  // Aparar: arrastar a borda direita do bloco
  const aparar = (e: React.PointerEvent, i: number) => {
    e.stopPropagation();
    e.preventDefault();
    const c = tempo.cenas[i];
    const x0 = e.clientX;
    const dur0 = c.duracaoFrames / 30;
    const fim0 = (c.inicioFrame + c.duracaoFrames) / 30;
    const mv = (ev: PointerEvent) => {
      const dt = (ev.clientX - x0) / pxs;
      if (c.tempo) p.onMoverCorte(i + 1, fim0 + dt);
      else p.onAparar(c.id, Math.max(0.5, Math.round((dur0 + dt) * 10) / 10));
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  // Régua: marcas conforme o zoom
  const passo = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * pxs >= 70) ?? 300;
  const marcas = Array.from({length: Math.floor(segundos / passo) + 1}, (_, i) => i * passo);
  const capitulos: {titulo: string; inicio: number}[] = [];
  for (const c of tempo.cenas) {
    const cap = roteiro.capitulos.find((k) => k.id === c.capitulo);
    if (cap && capitulos.at(-1)?.titulo !== cap.titulo) capitulos.push({titulo: cap.titulo, inicio: c.inicioFrame});
  }

  return (
    <div className="timeline" aria-label="Linha do tempo">
      <div className="timeline-barra">
        <span className="dica">
          {mmss(frame / 30)} / {mmss(segundos)}
        </span>
        <span className="dica" style={{marginLeft: 'auto'}}>
          {sincronizado ? 'Arraste a borda de um bloco para mover o corte' : 'Arraste blocos para reordenar · borda direita para aparar'}
        </span>
        <label className="dica" style={{display: 'flex', gap: 6, alignItems: 'center'}} title="Zoom (Ctrl + rolagem do mouse)">
          🔍
          <input
            type="range"
            min={0}
            max={100}
            value={zoom === null ? 0 : Math.round((Math.log(zoom / caber) / Math.log(240 / caber)) * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              setZoom(v === 0 ? null : caber * Math.pow(240 / caber, v));
            }}
            style={{width: 110}}
          />
        </label>
      </div>
      <div className="timeline-rolagem" ref={rolagem}>
        <div className="timeline-trilhas" style={{width: larguraTotal}}>
          <div className="regua" onPointerDown={arrastarAgulha}>
            {marcas.map((s) => (
              <span key={s} style={{left: s * pxs, transform: s === 0 ? 'none' : undefined}}>
                {mmss(s)}
              </span>
            ))}
          </div>
          <div className="trilha capitulos">
            {capitulos.map((c) => (
              <div key={c.inicio} className="capitulo" style={{left: x(c.inicio)}}>
                {c.titulo}
              </div>
            ))}
          </div>
          <div className="trilha">
            {tempo.cenas.map((c, i) => {
              const trans = c.transicao ?? roteiro.transicao_padrao ?? 'corte';
              return (
                <div
                  key={c.id}
                  className={`bloco ${c.modo} ${c.id === selecionada ? 'ativo' : ''} ${alvo === i && arrastando !== i ? 'alvo' : ''}`}
                  style={{left: x(c.inicioFrame) + 1, width: Math.max(4, x(c.duracaoFrames) - 2)}}
                  onClick={() => p.onSelecionar(c.id)}
                  title={`${c.id} · ${(c.duracaoFrames / 30).toFixed(1)}s\n${c.narracao}`}
                  draggable={!sincronizado}
                  onDragStart={(e) => {
                    setArrastando(i);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (arrastando === null && !e.dataTransfer.types.includes('application/x-midia')) return;
                    e.preventDefault();
                    setAlvo(i);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const midia = e.dataTransfer.getData('application/x-midia');
                    if (midia) {
                      p.onSoltarMidia(c.id, midia);
                      setAlvo(null);
                      return;
                    }
                    if (arrastando !== null && arrastando !== i) p.onReordenar(arrastando, i);
                    setArrastando(null);
                    setAlvo(null);
                  }}
                  onDragLeave={() => setAlvo((a) => (a === i ? null : a))}
                  onDragEnd={() => {
                    setArrastando(null);
                    setAlvo(null);
                  }}
                >
                  <b>
                    {iconeTipo(c.visual.tipo)} {c.id}
                  </b>
                  <span>{c.visual.tipo === 'lettering' ? c.visual.texto : (c.texto_tela ?? c.narracao)}</span>
                  {i > 0 && trans !== 'corte' ? <i className="marca-transicao" title={`Transição: ${NOMES_TRANSICAO[trans]}`} /> : null}
                  <div className="alca" onPointerDown={(e) => aparar(e, i)} title={c.tempo ? 'Arraste para mover o corte' : 'Arraste para mudar a duração'} />
                </div>
              );
            })}
          </div>
          <div className="trilha audio" onPointerDown={arrastarAgulha}>
            {narracao ? (
              <div className="audio-barra">
                <OndaAudio url={`/arquivos/${p.slug}/${narracao}`} cor="#3E9C74" duracaoTotal={segundos} />
                <span>🎙 narração</span>
              </div>
            ) : (
              <div className="audio-barra vazia">Narração ainda não gravada: as durações são estimadas pelo texto</div>
            )}
          </div>
          <div className="trilha audio">
            {roteiro.musica ? (
              <div className="audio-barra musica" onClick={p.onAbrirMusica}>
                <OndaAudio url={`/arquivos/${p.slug}/${roteiro.musica.arquivo}`} cor="#4F9BD9" duracaoTotal={segundos} repetir />
                <span>♫ música {roteiro.musica.ducking ? '· abaixa quando você fala' : ''}</span>
              </div>
            ) : (
              <div className="audio-barra vazia" onClick={p.onAbrirMusica} style={{cursor: 'pointer'}}>
                + Adicionar música de fundo
              </div>
            )}
          </div>
          <div className="cabeca-leitura" style={{left: x(frame)}} />
        </div>
      </div>
    </div>
  );
};
