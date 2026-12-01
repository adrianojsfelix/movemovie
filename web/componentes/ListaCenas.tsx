import React from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import {assetsDaCena, duplicarCena, iconeTipo, nomeTipo, novaCena} from '../modelos';

export const ListaCenas: React.FC<{
  roteiro: Roteiro;
  selecionada: string | null;
  onSelecionar: (id: string) => void;
  onMudar: (mudar: (r: Roteiro) => Roteiro) => void;
  onApagarProjeto: () => void;
}> = ({roteiro, selecionada, onSelecionar, onMudar, onApagarProjeto}) => {
  const idx = roteiro.cenas.findIndex((c) => c.id === selecionada);

  const inserir = (copiar: boolean) => {
    const base = roteiro.cenas[idx];
    const nova = copiar && base ? duplicarCena(roteiro, base) : novaCena(roteiro, base);
    onMudar((r) => {
      const cenas = [...r.cenas];
      cenas.splice(idx + 1, 0, nova);
      return {...r, cenas};
    });
    setTimeout(() => onSelecionar(nova.id));
  };
  const mover = (delta: number) => {
    const alvo = idx + delta;
    if (idx < 0 || alvo < 0 || alvo >= roteiro.cenas.length) return;
    onMudar((r) => {
      const cenas = [...r.cenas];
      [cenas[idx], cenas[alvo]] = [cenas[alvo], cenas[idx]];
      return {...r, cenas};
    });
  };
  const apagar = () => {
    if (idx < 0 || roteiro.cenas.length <= 1) return;
    const prox = roteiro.cenas[idx + 1] ?? roteiro.cenas[idx - 1];
    onMudar((r) => ({...r, cenas: r.cenas.filter((c) => c.id !== selecionada)}));
    onSelecionar(prox.id);
  };

  return (
    <>
      <div className="painel-cabeca">
        {roteiro.cenas.length} cenas
        <button className="btn fantasma pequeno perigo" onClick={onApagarProjeto} title="Mover o projeto para a lixeira">
          🗑
        </button>
      </div>
      <div className="lista-cenas" role="listbox" aria-label="Cenas do roteiro">
        {roteiro.cenas.map((c) => {
          const cap = roteiro.capitulos.find((k) => k.id === c.capitulo);
          const pendentes = assetsDaCena(c).filter((a) => !a.arquivo).length;
          return (
            <div
              key={c.id}
              role="option"
              aria-selected={c.id === selecionada}
              tabIndex={0}
              className={`cena-item ${c.modo} ${c.id === selecionada ? 'ativa' : ''}`}
              onClick={() => onSelecionar(c.id)}
              onKeyDown={(e) => e.key === 'Enter' && onSelecionar(c.id)}
            >
              <div className="faixa" />
              <div style={{minWidth: 0}}>
                <div className="cab">
                  <b>{c.id}</b>
                  <span title={nomeTipo(c.visual.tipo)}>{iconeTipo(c.visual.tipo)}</span>
                  {cap ? <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{cap.titulo}</span> : null}
                  {pendentes ? <span className="etiqueta pendente">{pendentes} asset</span> : null}
                </div>
                <div className="txt">{c.narracao}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="acoes-cenas">
        <button className="btn pequeno" onClick={() => inserir(false)} title="Nova cena depois da selecionada">
          + Cena
        </button>
        <button className="btn pequeno" onClick={() => inserir(true)} disabled={idx < 0} title="Duplicar">
          ⧉
        </button>
        <button className="btn pequeno" onClick={() => mover(-1)} disabled={idx <= 0} title="Mover para cima">
          ↑
        </button>
        <button className="btn pequeno" onClick={() => mover(1)} disabled={idx < 0 || idx >= roteiro.cenas.length - 1} title="Mover para baixo">
          ↓
        </button>
        <button className="btn pequeno perigo" onClick={apagar} disabled={roteiro.cenas.length <= 1} title="Apagar cena" style={{marginLeft: 'auto'}}>
          Apagar
        </button>
      </div>
    </>
  );
};
