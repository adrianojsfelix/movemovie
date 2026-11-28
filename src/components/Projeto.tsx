import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Img, OffthreadVideo, staticFile} from 'remotion';
import type {Asset} from '../schema/roteiro';
import {cores, fontes} from '../brand/theme';

/**
 * projeto = pasta em projetos/; base = de onde servir os arquivos.
 * No render do Remotion a base é vazia (usa staticFile); no player da plataforma é "/arquivos".
 */
export const ProjetoContext = createContext<{projeto: string; base?: string}>({projeto: 'exemplo'});
export const useProjeto = () => useContext(ProjetoContext);

/** Arquivo compartilhado entre projetos (ex.: _mascote/ensinando.png). */
export const urlGlobal = ({base}: {base?: string}, caminho: string) => (base ? `${base}/${caminho}` : staticFile(caminho));

export const urlAsset = ({projeto, base}: {projeto: string; base?: string}, arquivo: string) => {
  if (/^https?:\/\//.test(arquivo)) return arquivo;
  return base ? `${base}/${projeto}/${arquivo}` : staticFile(`${projeto}/${arquivo}`);
};

/**
 * Mostra um asset. Se ele ainda não foi gerado, mostra um "placeholder" com o prompt,
 * assim dá para pré-visualizar o vídeo inteiro antes de gastar com geração.
 */
export const MidiaAsset: React.FC<{asset: Asset; style?: React.CSSProperties; modo: 'ilustrado' | 'documental'}> = ({
  asset,
  style,
  modo,
}) => {
  const ctx = useProjeto();
  if (asset.arquivo) {
    const src = urlAsset(ctx, asset.arquivo);
    if (/\.(mp4|webm|mov)$/i.test(asset.arquivo)) {
      return <OffthreadVideo src={src} muted style={{...style, objectFit: 'cover'}} />;
    }
    return <Img src={src} style={style} />;
  }
  return <Placeholder asset={asset} style={style} modo={modo} />;
};

const Placeholder: React.FC<{asset: Asset; style?: React.CSSProperties; modo: 'ilustrado' | 'documental'}> = ({
  asset,
  style,
  modo,
}) => {
  const escuro = modo === 'documental';
  return (
    <div
      style={{
        ...style,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: 60,
        boxSizing: 'border-box',
        border: `6px dashed ${escuro ? '#ffffff55' : cores.tinta + '55'}`,
        borderRadius: escuro ? 0 : 36,
        background: escuro
          ? `repeating-linear-gradient(45deg, ${cores.noiteClara}, ${cores.noiteClara} 30px, ${cores.noite} 30px, ${cores.noite} 60px)`
          : `${cores.papelSombra}88`,
        color: escuro ? '#ffffffcc' : cores.tinta,
        fontFamily: fontes.texto,
        textAlign: 'center',
      }}
    >
      <div style={{fontFamily: fontes.impacto, fontSize: 56, letterSpacing: 2}}>
        {asset.fonte === 'gemini' ? 'GERAR NO GEMINI' : asset.fonte === 'pexels' ? 'BUSCAR NO PEXELS' : 'ARQUIVO PENDENTE'}
      </div>
      <div style={{fontSize: 30, maxWidth: 1100, lineHeight: 1.35, opacity: 0.85}}>
        {asset.prompt ?? asset.busca ?? asset.id}
      </div>
      <div style={{fontSize: 22, opacity: 0.5}}>{asset.id}</div>
    </div>
  );
};

