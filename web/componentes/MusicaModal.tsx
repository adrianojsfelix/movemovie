import React, {useState} from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import {api, urlArquivo} from '../api';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

/** Trilha de fundo: enviar, volume, ducking (abaixa quando você fala) e crédito. */
export const MusicaModal: React.FC<{
  slug: string;
  roteiro: Roteiro;
  onMudar: (mudar: (r: Roteiro) => Roteiro) => void;
  onEnviado: () => void;
  onFechar: () => void;
}> = ({slug, roteiro, onMudar, onEnviado, onFechar}) => {
  const avisar = useAvisar();
  const [enviando, setEnviando] = useState(false);
  const m = roteiro.musica;

  const enviar = async (f?: File) => {
    if (!f) return;
    setEnviando(true);
    try {
      await api.enviarMusica(slug, f, m?.credito ?? '');
      avisar('Música adicionada.');
      onEnviado();
    } catch (e) {
      avisar((e as Error).message, true);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo="Música de fundo" onFechar={onFechar}>
      <label className="btn" style={{marginBottom: 14}}>
        {enviando ? 'Enviando…' : m ? 'Trocar música…' : 'Escolher arquivo de música…'}
        <input type="file" hidden accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" onChange={(e) => enviar(e.target.files?.[0])} />
      </label>
      {m ? (
        <>
          <audio src={urlArquivo(slug, m.arquivo)} controls style={{width: '100%', marginBottom: 14}} />
          <label className="campo">
            <span>Volume · {Math.round(m.volume * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(m.volume * 100)}
              onChange={(e) => onMudar((r) => ({...r, musica: {...r.musica!, volume: Number(e.target.value) / 100}}))}
            />
          </label>
          <label className="dica" style={{display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12}}>
            <input type="checkbox" checked={m.ducking} onChange={(e) => onMudar((r) => ({...r, musica: {...r.musica!, ducking: e.target.checked}}))} />
            Abaixar a música automaticamente enquanto eu falo (ducking)
          </label>
          <label className="campo">
            <span>Crédito (vai na descrição do YouTube)</span>
            <input
              value={m.credito ?? ''}
              onChange={(e) => onMudar((r) => ({...r, musica: {...r.musica!, credito: e.target.value || undefined}}))}
              placeholder='Ex.: "Nome da faixa" – Artista (YouTube Audio Library)'
            />
          </label>
          <button className="btn pequeno perigo" onClick={() => onMudar((r) => ({...r, musica: undefined}))}>
            Remover música
          </button>
        </>
      ) : (
        <p className="dica">
          Use músicas livres de direitos: a Biblioteca de Áudio do YouTube Studio é gratuita e segura para o canal. A música entra e sai
          com fade e abaixa sozinha quando você fala.
        </p>
      )}
    </Modal>
  );
};
