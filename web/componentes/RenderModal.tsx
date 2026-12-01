import React, {useState} from 'react';
import type {Tarefa} from '../api';
import {Modal, Progresso} from './Modal';

export const RenderModal: React.FC<{
  tarefa: Tarefa | null;
  video: {url: string; data: number} | null;
  est: {assetsTotal: number; assetsProntos: number; sincronizado: boolean};
  temNarracao: boolean;
  onIniciar: (q: 'final' | 'rascunho') => void;
  onExportarQuadro: () => Promise<string>;
  onFechar: () => void;
}> = ({tarefa, video, est, temNarracao, onIniciar, onExportarQuadro, onFechar}) => {
  const [qualidade, setQualidade] = useState<'final' | 'rascunho'>('rascunho');
  const [quadro, setQuadro] = useState<{estado: 'gerando' | 'pronto' | 'erro'; url?: string; erro?: string} | null>(null);
  const exportarQuadro = async () => {
    setQuadro({estado: 'gerando'});
    try {
      setQuadro({estado: 'pronto', url: await onExportarQuadro()});
    } catch (e) {
      setQuadro({estado: 'erro', erro: (e as Error).message});
    }
  };
  const rodando = tarefa?.estado === 'rodando';
  const url = tarefa?.estado === 'concluida' && tarefa.resultado?.url ? tarefa.resultado.url : video?.url;
  const avisos = [
    est.assetsProntos < est.assetsTotal && `${est.assetsTotal - est.assetsProntos} asset(s) ainda não gerados aparecem como quadro tracejado.`,
    !temNarracao && 'Sem narração: o vídeo sai mudo, com durações estimadas.',
    temNarracao && !est.sincronizado && 'A narração não foi sincronizada: as cenas podem não bater com a fala.',
  ].filter(Boolean) as string[];

  return (
    <Modal
      titulo="Renderizar vídeo"
      largo
      onFechar={onFechar}
      rodape={
        <>
          {url && !rodando ? (
            <a className="btn" href={url} download style={{textDecoration: 'none'}}>
              ⬇ Baixar MP4
            </a>
          ) : null}
          <button className="btn" onClick={exportarQuadro} disabled={quadro?.estado === 'gerando'} style={{marginRight: 'auto'}} title="Salva o quadro da agulha em PNG 1920×1080, para usar de base na thumbnail">
            {quadro?.estado === 'gerando' ? 'Gerando PNG…' : '🖼 Quadro atual em PNG'}
          </button>
          <select className="entrada" style={{width: 220}} value={qualidade} onChange={(e) => setQualidade(e.target.value as 'final' | 'rascunho')} disabled={rodando}>
            <option value="rascunho">Rascunho (540p, rápido)</option>
            <option value="final">Final (1080p)</option>
          </select>
          <button className="btn primario" disabled={rodando} onClick={() => onIniciar(qualidade)}>
            {rodando ? 'Renderizando…' : 'Renderizar'}
          </button>
        </>
      }
    >
      {avisos.length ? (
        <div className="erros" style={{background: '#f1b33c14', borderColor: '#f1b33c55', color: '#f5d48e'}}>
          <ul style={{margin: 0}}>
            {avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {rodando ? (
        <>
          <Progresso valor={tarefa?.progresso ?? null} />
          <p className="dica" style={{marginTop: 8}}>
            {tarefa?.progresso ? `${Math.round(tarefa.progresso * 100)}%` : tarefa?.log.at(-1)?.m}. Pode fechar esta janela e continuar editando.
          </p>
        </>
      ) : null}
      {tarefa?.estado === 'erro' ? <div className="erros">{tarefa.erro}</div> : null}
      {quadro?.estado === 'pronto' && quadro.url ? (
        <div className="cartao-asset" style={{marginBottom: 12, display: 'flex', gap: 12, alignItems: 'center'}}>
          <img src={quadro.url} alt="Quadro exportado" style={{width: 220, borderRadius: 6}} />
          <div>
            <p className="dica" style={{marginTop: 0}}>Quadro em 1920×1080, pronto para virar base da thumbnail.</p>
            <a className="btn pequeno" href={quadro.url} download style={{textDecoration: 'none'}}>
              ⬇ Baixar PNG
            </a>
          </div>
        </div>
      ) : null}
      {quadro?.estado === 'erro' ? <div className="erros">{quadro.erro}</div> : null}
      {url && !rodando ? (
        <video key={url} src={`${url}?t=${video?.data ?? Date.now()}`} controls style={{width: '100%', borderRadius: 8, background: '#000'}} />
      ) : !rodando ? (
        <p className="dica">Nenhum vídeo renderizado ainda. Comece com um rascunho para conferir o ritmo.</p>
      ) : null}
    </Modal>
  );
};
