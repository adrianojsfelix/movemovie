import React, {useState} from 'react';
import type {Asset, Roteiro} from '../../src/schema/roteiro';
import {linkPexels, montarPromptImagem} from '../../src/brand/prompts';
import {referenciaEstilo} from '../../src/brand/theme';
import {copiar, urlArquivo} from '../api';
import {assetsDoVisual, ehVideo} from '../../src/assets';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

type Item = {cenaId: string; modo: 'ilustrado' | 'documental'; tipo: string; asset: Asset; narracao: string};

/**
 * Central de imagens no modo manual: para cada asset, copie o prompt para o app do Gemini
 * (ou abra a busca do Pexels), baixe e arraste o arquivo de volta.
 */
export const CentralAssets: React.FC<{
  slug: string;
  roteiro: Roteiro;
  onFechar: () => void;
  onIr: (cenaId: string) => void;
  onEnviar: (id: string, arquivo: File) => Promise<void>;
}> = ({slug, roteiro, onFechar, onIr, onEnviar}) => {
  const [soPendentes, setSoPendentes] = useState(true);
  const itens: Item[] = roteiro.cenas.flatMap((c) =>
    assetsDoVisual(c.visual).map((asset) => ({cenaId: c.id, modo: c.modo, tipo: c.visual.tipo, asset, narracao: c.narracao})),
  );
  const visiveis = soPendentes ? itens.filter((i) => !i.asset.arquivo) : itens;
  const prontos = itens.filter((i) => i.asset.arquivo).length;

  return (
    <Modal titulo={`Imagens e vídeos · ${prontos}/${itens.length} prontos`} largo onFechar={onFechar}>
      <div className="linha" style={{marginBottom: 12, justifyContent: 'space-between'}}>
        <p className="dica" style={{margin: 0}}>
          Gemini: copie o prompt, cole no app do Gemini, baixe a imagem e arraste para o quadro. Pexels: abra a busca, baixe e arraste.
        </p>
        <label className="dica" style={{display: 'flex', gap: 6, alignItems: 'center', whiteSpace: 'nowrap'}}>
          <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} /> só pendentes
        </label>
      </div>
      {visiveis.length === 0 ? <p className="dica">Tudo pronto por aqui. 🎉</p> : null}
      {visiveis.map((i) => (
        <LinhaAsset key={i.asset.id} slug={slug} item={i} onIr={onIr} onEnviar={onEnviar} />
      ))}
    </Modal>
  );
};

const LinhaAsset: React.FC<{slug: string; item: Item; onIr: (id: string) => void; onEnviar: (id: string, f: File) => Promise<void>}> = ({
  slug,
  item,
  onIr,
  onEnviar,
}) => {
  const avisar = useAvisar();
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const {asset} = item;
  const video = ehVideo(asset, item.tipo);

  const enviar = async (f?: File) => {
    if (!f) return;
    setEnviando(true);
    try {
      await onEnviar(asset.id, f);
      avisar(`${asset.id} enviado.`);
    } catch (e) {
      avisar((e as Error).message, true);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="item-lista" style={{display: 'grid', gridTemplateColumns: '220px 1fr', gap: 14, alignItems: 'start'}}>
      <label
        className="miniatura"
        style={{margin: 0, cursor: 'pointer', outline: arrastando ? '2px dashed var(--laranja)' : undefined}}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          enviar(e.dataTransfer.files[0]);
        }}
        title="Arraste o arquivo aqui ou clique para escolher"
      >
        {asset.arquivo ? (
          /\.(mp4|webm|mov)$/i.test(asset.arquivo) ? (
            <video src={urlArquivo(slug, asset.arquivo)} muted loop autoPlay playsInline />
          ) : (
            <img src={`${urlArquivo(slug, asset.arquivo)}?v=${asset.credito ?? ''}`} alt={asset.id} />
          )
        ) : (
          <span style={{whiteSpace: "pre-line"}}>{enviando ? "Enviando…" : "Arraste o arquivo aqui\nou clique"}</span>
        )}
        <input type="file" hidden accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => enviar(e.target.files?.[0])} />
      </label>
      <div style={{minWidth: 0}}>
        <div className="linha" style={{marginBottom: 6}}>
          <b>{asset.id}</b>
          <span className="etiqueta">{asset.fonte === 'gemini' ? 'Gemini' : asset.fonte === 'pexels' ? (video ? 'Pexels · vídeo' : 'Pexels · foto') : 'Arquivo'}</span>
          <button className="btn fantasma pequeno" onClick={() => onIr(item.cenaId)} style={{marginLeft: 'auto'}}>
            ir para a cena {item.cenaId} →
          </button>
        </div>
        <p className="dica" style={{margin: '0 0 8px'}}>“{item.narracao}”</p>
        <AcoesManuais asset={asset} modo={item.modo} tipo={item.tipo} />
      </div>
    </div>
  );
};

/** Botões do modo manual: copiar prompt + abrir Gemini, ou abrir a busca do Pexels. */
export const AcoesManuais: React.FC<{asset: Asset; modo: 'ilustrado' | 'documental'; tipo: string}> = ({asset, modo, tipo}) => {
  const avisar = useAvisar();
  if (asset.fonte === 'gemini') {
    const prompt = montarPromptImagem({prompt: asset.prompt, modo, tipo});
    return (
      <>
        <div className="bloco-copiar" style={{fontSize: 12, marginBottom: 8, paddingRight: 80}}>
          {prompt}
          <button
            className="btn pequeno"
            onClick={async () => avisar((await copiar(prompt)) ? 'Prompt copiado: cole no Gemini.' : 'Selecione e copie com Ctrl+C.', false)}
          >
            Copiar
          </button>
        </div>
        <div className="linha" style={{flexWrap: 'wrap'}}>
          <a className="btn pequeno" href="https://gemini.google.com/app" target="_blank" rel="noreferrer" style={{textDecoration: 'none'}}>
            Abrir Gemini ↗
          </a>
          {modo === 'ilustrado' ? (
            <a className="btn pequeno" href={`/arquivos/${referenciaEstilo}`} download="referencia-estilo-engrenagem.png" style={{textDecoration: 'none'}}>
              ⬇ Referência de estilo
            </a>
          ) : null}
        </div>
        {modo === 'ilustrado' ? (
          <p className="dica" style={{margin: '6px 0 0'}}>No Gemini, anexe a referência de estilo junto com o prompt para manter o traço do mascote.</p>
        ) : null}
      </>
    );
  }
  if (asset.fonte === 'pexels') {
    const busca = asset.busca ?? asset.prompt ?? '';
    return (
      <a className="btn pequeno" href={linkPexels(busca, ehVideo(asset, tipo))} target="_blank" rel="noreferrer" style={{textDecoration: 'none'}}>
        Buscar “{busca}” no Pexels{ehVideo(asset, tipo) ? ' (vídeos)' : ''} ↗
      </a>
    );
  }
  return <p className="dica">Envie o seu arquivo: {asset.prompt ?? asset.id}</p>;
};
