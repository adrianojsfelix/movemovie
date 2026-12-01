import React, {useCallback, useEffect, useState} from 'react';
import {api, urlArquivo, type Midia} from '../api';
import {useAvisar} from './avisos';

/**
 * Biblioteca de mídia do projeto: tudo que está em assets/ (gerado, baixado ou enviado).
 * Arraste arquivos do computador para cá; clique para usar na cena selecionada, ou arraste
 * o item até um bloco da linha do tempo.
 */
export const BibliotecaMidia: React.FC<{slug: string; cenaSelecionada: string | null; versao: number; onUsar: (arquivo: string) => void}> = ({
  slug,
  cenaSelecionada,
  versao,
  onUsar,
}) => {
  const avisar = useAvisar();
  const [itens, setItens] = useState<Midia[]>([]);
  const [soltando, setSoltando] = useState(false);
  const [enviando, setEnviando] = useState(0);

  const carregar = useCallback(() => {
    api.midia(slug).then(setItens).catch(() => {});
  }, [slug]);
  useEffect(() => {
    carregar();
  }, [carregar, versao]);

  const enviar = async (arquivos: FileList | File[]) => {
    const lista = [...arquivos].filter((f) => /^(image|video)\//.test(f.type));
    if (!lista.length) return avisar('Envie imagens ou vídeos.', true);
    setEnviando(lista.length);
    for (const f of lista) {
      try {
        await api.enviarMidia(slug, f);
      } catch (e) {
        avisar(`${f.name}: ${(e as Error).message}`, true);
      }
      setEnviando((n) => n - 1);
    }
    carregar();
  };

  return (
    <div
      className={`biblioteca ${soltando ? 'soltando' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setSoltando(true);
        }
      }}
      onDragLeave={() => setSoltando(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSoltando(false);
        if (e.dataTransfer.files.length) enviar(e.dataTransfer.files);
      }}
    >
      <label className="btn pequeno" style={{justifyContent: 'center', margin: '0 0 8px'}}>
        {enviando ? `Enviando ${enviando}…` : '+ Importar imagens e vídeos'}
        <input type="file" hidden multiple accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => e.target.files && enviar(e.target.files)} />
      </label>
      {itens.length === 0 ? <p className="dica">Arraste arquivos do computador para cá.</p> : null}
      <div className="grade-midia">
        {itens.map((m) => (
          <button
            key={m.arquivo}
            className="item-midia"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-midia', m.arquivo);
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => (cenaSelecionada ? onUsar(m.arquivo) : avisar('Selecione uma cena primeiro.', true))}
            title={`${m.nome}\nClique para usar na cena ${cenaSelecionada ?? ''} · ou arraste até a linha do tempo`}
          >
            {m.video ? <video src={urlArquivo(slug, m.arquivo)} muted preload="metadata" /> : <img src={`${urlArquivo(slug, m.arquivo)}?v=${m.data}`} alt={m.nome} loading="lazy" />}
            {m.video ? <span className="etiqueta" style={{position: 'absolute', left: 4, bottom: 4}}>vídeo</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
};
