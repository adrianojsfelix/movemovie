import React from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import {assetsDaCena, capitulosComTempo, mmss} from '../modelos';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

/** Tudo o que vai para o YouTube: títulos, descrição com capítulos e fontes, tags e créditos. */
export const Publicar: React.FC<{roteiro: Roteiro; onFechar: () => void}> = ({roteiro, onFechar}) => {
  const avisar = useAvisar();
  const m = roteiro.metadados;
  const capitulos = capitulosComTempo(roteiro);
  const creditos = [...new Set(roteiro.cenas.flatMap(assetsDaCena).map((a) => a.credito).filter((c): c is string => Boolean(c) && c!.includes('Pexels')))];
  const sincronizado = roteiro.cenas.every((c) => c.tempo);

  const descricao = [
    m?.descricao ?? '',
    capitulos.length >= 3 ? `\nCapítulos\n${capitulos.map((c) => `${mmss(c.inicio)} ${c.titulo}`).join('\n')}` : '',
    m?.fontes?.length ? `\nFontes\n${m.fontes.map((f) => `• ${f.titulo}: ${f.url}`).join('\n')}` : '',
    creditos.length ? `\nImagens\n${creditos.map((c) => `• ${c}`).join('\n')}` : '',
    roteiro.musica?.credito ? `\nMúsica\n• ${roteiro.musica.credito}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .trim();

  const copiar = async (texto: string) => {
    await navigator.clipboard.writeText(texto);
    avisar('Copiado!');
  };

  return (
    <Modal titulo="Publicar no YouTube" largo onFechar={onFechar}>
      {!sincronizado ? (
        <div className="erros" style={{background: '#f1b33c14', borderColor: '#f1b33c55', color: '#f5d48e'}}>
          Os tempos dos capítulos são estimados. Sincronize a narração para obter os tempos reais.
        </div>
      ) : null}
      <div className="secao">
        <h3>Opções de título</h3>
        {(m?.titulos_youtube?.length ? m.titulos_youtube : [roteiro.titulo]).map((t) => (
          <div key={t} className="bloco-copiar">
            {t} <span className="dica">({t.length}/100)</span>
            <button className="btn pequeno" onClick={() => copiar(t)}>
              Copiar
            </button>
          </div>
        ))}
      </div>
      <div className="secao">
        <h3>Descrição</h3>
        <div className="bloco-copiar">
          {descricao || <span className="dica">Sem descrição: peça ao Claude para preencher os metadados.</span>}
          {descricao ? (
            <button className="btn pequeno" onClick={() => copiar(descricao)}>
              Copiar
            </button>
          ) : null}
        </div>
      </div>
      {m?.tags?.length ? (
        <div className="secao">
          <h3>Tags</h3>
          <div className="bloco-copiar">
            {m.tags.join(', ')}
            <button className="btn pequeno" onClick={() => copiar(m.tags.join(', '))}>
              Copiar
            </button>
          </div>
        </div>
      ) : null}
      {m?.ideias_thumbnail?.length ? (
        <div className="secao">
          <h3>Ideias de thumbnail</h3>
          <ul style={{margin: 0, paddingLeft: 18, lineHeight: 1.6}}>
            {m.ideias_thumbnail.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </Modal>
  );
};
