import React, {useEffect, useRef, useState} from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import {api} from '../api';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

/**
 * Teleprompter + gravador. Grava direto no navegador (sem pós-processamento automático:
 * sem cancelamento de eco nem ganho automático, para preservar a sua voz) e envia para o servidor.
 */
export const Gravador: React.FC<{
  slug: string;
  roteiro: Roteiro;
  podeSincronizar: boolean;
  onFechar: () => void;
  onEnviado: (sincronizar: boolean) => void;
}> = ({slug, roteiro, podeSincronizar, onFechar, onEnviado}) => {
  const avisar = useAvisar();
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [mic, setMic] = useState('');
  const [estado, setEstado] = useState<'pronto' | 'gravando' | 'revisar' | 'enviando'>('pronto');
  const [velocidade, setVelocidade] = useState(45);
  const [rolando, setRolando] = useState(false);
  const [espelho, setEspelho] = useState(false);
  const [nivel, setNivel] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [gravacao, setGravacao] = useState<Blob | null>(null);
  const [erro, setErro] = useState('');

  const caixa = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLDivElement>(null);
  const deslocamento = useRef(0);
  const gravador = useRef<MediaRecorder | null>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const partes = useRef<Blob[]>([]);
  const inicio = useRef(0);
  const arquivoAudio = useRef<HTMLInputElement>(null);

  // Lista os microfones (pede permissão uma vez para ver os nomes)
  useEffect(() => {
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({audio: true});
        s.getTracks().forEach((t) => t.stop());
        const lista = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
        setMics(lista);
        setMic(lista[0]?.deviceId ?? '');
      } catch {
        setErro('Permita o acesso ao microfone no navegador para gravar (ou envie um arquivo de áudio).');
      }
    })();
    return () => fluxo.current?.getTracks().forEach((t) => t.stop());
  }, []);

  // Rolagem do teleprompter + cronômetro
  useEffect(() => {
    let anterior = performance.now();
    let id = 0;
    const passo = (agora: number) => {
      const dt = (agora - anterior) / 1000;
      anterior = agora;
      if (rolando && texto.current && caixa.current) {
        const max = texto.current.scrollHeight - caixa.current.clientHeight * 0.5;
        deslocamento.current = Math.min(max, deslocamento.current + velocidade * dt);
        texto.current.style.transform = `translateY(${-deslocamento.current}px)`;
      }
      if (estado === 'gravando') setSegundos((Date.now() - inicio.current) / 1000);
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [rolando, velocidade, estado]);

  // Atalhos: espaço pausa a rolagem, setas mudam a velocidade
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setRolando((r) => !r);
      } else if (e.code === 'ArrowUp') setVelocidade((v) => Math.min(200, v + 6));
      else if (e.code === 'ArrowDown') setVelocidade((v) => Math.max(5, v - 6));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const voltarAoInicio = () => {
    deslocamento.current = 0;
    if (texto.current) texto.current.style.transform = 'translateY(0)';
  };

  const comecar = async () => {
    setErro('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {deviceId: mic ? {exact: mic} : undefined, echoCancellation: false, autoGainControl: false, noiseSuppression: true, channelCount: 1},
      });
      fluxo.current = s;
      // Medidor de nível
      const ctx = new AudioContext();
      const analisador = ctx.createAnalyser();
      analisador.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(analisador);
      const buf = new Uint8Array(analisador.fftSize);
      const medir = () => {
        if (!fluxo.current) return ctx.close();
        analisador.getByteTimeDomainData(buf);
        let pico = 0;
        for (const x of buf) pico = Math.max(pico, Math.abs(x - 128) / 128);
        setNivel(pico);
        requestAnimationFrame(medir);
      };
      medir();

      const tipo = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      const rec = new MediaRecorder(s, tipo ? {mimeType: tipo, audioBitsPerSecond: 192000} : undefined);
      partes.current = [];
      rec.ondataavailable = (e) => e.data.size && partes.current.push(e.data);
      rec.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        fluxo.current = null;
        setNivel(0);
        setGravacao(new Blob(partes.current, {type: rec.mimeType || 'audio/webm'}));
        setEstado('revisar');
        setRolando(false);
      };
      gravador.current = rec;
      voltarAoInicio();
      inicio.current = Date.now();
      rec.start(1000);
      setEstado('gravando');
      setTimeout(() => setRolando(true), 1200);
    } catch (e) {
      setErro(`Não consegui abrir o microfone: ${(e as Error).message}`);
    }
  };

  const enviar = async (blob: Blob, extensao: string) => {
    setEstado('enviando');
    try {
      await api.enviarNarracao(slug, blob, extensao);
      onEnviado(podeSincronizar);
    } catch (e) {
      avisar((e as Error).message, true);
      setEstado('revisar');
    }
  };

  const urlGravacao = React.useMemo(() => (gravacao ? URL.createObjectURL(gravacao) : null), [gravacao]);
  const mm = `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;

  return (
    <Modal
      titulo="Gravar narração"
      largo
      onFechar={() => {
        if (estado === 'gravando' && !confirm('Parar e descartar a gravação?')) return;
        gravador.current?.state === 'recording' && gravador.current.stop();
        onFechar();
      }}
      rodape={
        <>
          <button className="btn fantasma" onClick={() => arquivoAudio.current?.click()} style={{marginRight: 'auto'}} disabled={estado === 'gravando'}>
            Enviar arquivo de áudio…
          </button>
          <input
            ref={arquivoAudio}
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg,.flac"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) enviar(f, (f.name.split('.').pop() ?? 'wav').toLowerCase());
            }}
          />
          {estado === 'pronto' ? (
            <button className="btn primario" onClick={comecar} disabled={!mics.length}>
              ● Começar a gravar
            </button>
          ) : null}
          {estado === 'gravando' ? (
            <button className="btn primario" onClick={() => gravador.current?.stop()}>
              ■ Parar
            </button>
          ) : null}
          {estado === 'revisar' || estado === 'enviando' ? (
            <>
              <button className="btn" onClick={() => setEstado('pronto')} disabled={estado === 'enviando'}>
                Gravar de novo
              </button>
              <button className="btn primario" onClick={() => gravacao && enviar(gravacao, 'webm')} disabled={estado === 'enviando'}>
                {estado === 'enviando' ? 'Enviando…' : podeSincronizar ? 'Usar e sincronizar' : 'Usar esta gravação'}
              </button>
            </>
          ) : null}
        </>
      }
    >
      <div className="linha" style={{marginBottom: 12, flexWrap: 'wrap'}}>
        <select className="entrada" style={{width: 260}} value={mic} onChange={(e) => setMic(e.target.value)} disabled={estado === 'gravando'} aria-label="Microfone">
          {mics.map((m) => (
            <option key={m.deviceId} value={m.deviceId}>
              {m.label || 'Microfone'}
            </option>
          ))}
        </select>
        <div className="medidor" title="Nível do microfone: fale no volume normal e mantenha longe do vermelho">
          <div style={{width: `${Math.min(100, nivel * 140)}%`}} />
        </div>
        {estado === 'gravando' ? <span className="gravando">{mm}</span> : null}
        <label className="dica" style={{display: 'flex', alignItems: 'center', gap: 6}}>
          Velocidade
          <input type="range" min={5} max={200} value={velocidade} onChange={(e) => setVelocidade(Number(e.target.value))} />
        </label>
        <button className="btn pequeno" onClick={() => setRolando((r) => !r)}>
          {rolando ? 'Pausar' : 'Rolar'}
        </button>
        <button className="btn pequeno" onClick={voltarAoInicio}>
          Início
        </button>
        <button className="btn pequeno" onClick={() => setEspelho((x) => !x)} title="Para vidro de teleprompter">
          Espelhar
        </button>
      </div>

      {erro ? <div className="erros">{erro}</div> : null}

      {estado === 'revisar' && urlGravacao ? (
        <div style={{marginBottom: 12}}>
          <audio src={urlGravacao} controls style={{width: '100%'}} />
          <p className="dica">Ouça antes de enviar. O sincronizador identifica cada cena pela fala, mesmo que você improvise um pouco.</p>
        </div>
      ) : null}

      <div className={`teleprompter ${espelho ? 'espelho' : ''}`} ref={caixa}>
        <div className="texto" ref={texto}>
          {roteiro.cenas.map((c) => (
            <React.Fragment key={c.id}>
              <p>{c.narracao}</p>
              {c.nota_gravacao ? <div className="nota">🎙 {c.nota_gravacao}</div> : null}
            </React.Fragment>
          ))}
        </div>
        <div className="guia" />
      </div>
      <p className="dica" style={{marginTop: 8}}>
        Espaço pausa a rolagem · ↑/↓ ajustam a velocidade. Por enquanto, um trecho errado fica no áudio: se errar, é melhor gravar de novo ou editar o arquivo antes de enviar.
      </p>
    </Modal>
  );
};
