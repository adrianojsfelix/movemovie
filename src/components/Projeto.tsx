import React, {createContext, useContext, useState} from 'react';
import {AbsoluteFill, Img, OffthreadVideo, staticFile} from 'remotion';
import type {Asset} from '../schema/roteiro';
import {cores, fontes} from '../brand/theme';

/**
 * projeto = pasta em projetos/; base = de onde servir os arquivos.
 * No render do Remotion a base é vazia (usa staticFile); no player da plataforma é "/arquivos".
 */
export const ProjetoContext = createContext<{projeto: string; base?: string}>({projeto: 'exemplo'});
export const useProjeto = () => useContext(ProjetoContext);

/** Arquivo compartilhado entre projetos (ex.: _sons/pop.wav). */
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
  const [erro, setErro] = useState<string | null>(null);
  if (asset.arquivo && erro) return <AvisoMidia arquivo={asset.arquivo} erro={erro} style={style} />;
  if (asset.arquivo) {
    const src = urlAsset(ctx, asset.arquivo);
    if (/\.(mp4|webm|mov)$/i.test(asset.arquivo)) {
      return <OffthreadVideo src={src} muted style={{...style, objectFit: 'cover'}} onError={(e) => setErro(e.message || 'formato não suportado')} />;
    }
    return <Img src={src} style={style} onError={() => setErro('imagem não encontrada ou corrompida')} />;
  }
  return <Placeholder asset={asset} style={style} modo={modo} />;
};

/** Mídia que não carregou: em vez de tela preta, diz qual arquivo e o que fazer. */
const AvisoMidia: React.FC<{arquivo: string; erro: string; style?: React.CSSProperties}> = ({arquivo, erro, style}) => {
  const video = /\.(mp4|webm|mov)$/i.test(arquivo);
  return (
    <div
      style={{
        ...style,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: 60,
        boxSizing: 'border-box',
        background: '#2a1215',
        border: '6px solid #e5484d',
        color: '#ffd5d6',
        fontFamily: fontes.texto,
        textAlign: 'center',
      }}
    >
      <div style={{fontFamily: fontes.impacto, fontSize: 60, letterSpacing: 2}}>{video ? 'VÍDEO NÃO TOCOU' : 'IMAGEM NÃO CARREGOU'}</div>
      <div style={{fontSize: 30, opacity: 0.9}}>{arquivo}</div>
      <div style={{fontSize: 26, opacity: 0.7, maxWidth: 1200}}>
        {video ? 'Formato provavelmente não suportado na pré-visualização (ex.: .mov de iPhone, HEVC/H.265). Converta para MP4 (H.264) e envie de novo.' : erro}
      </div>
    </div>
  );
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

