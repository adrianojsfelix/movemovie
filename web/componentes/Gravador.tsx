import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {Roteiro} from '../../src/schema/roteiro';
import {api} from '../api';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

type Etapa = 'pronto' | 'gravando' | 'revisar' | 'marcar' | 'enviando';

/**
 * Teleprompter + gravador com marcação de cenas.
 * Enquanto você lê, aperte → (ou espaço) ao começar cada cena: o teleprompter avança e o tempo
 * fica marcado. Assim o vídeo sincroniza com a sua voz sem transcrição (e sem custo).
 * Também dá para marcar ouvindo um áudio gravado em outro app.
 */
export const Gravador: React.FC<{
  slug: string;
  roteiro: Roteiro;
  /** URL da narração já enviada: abre direto no modo "marcar ouvindo". */
  narracaoAtual: string | null;
  podeTranscrever: boolean;
  onFechar: () => void;
  onEnviado: (transcrever: boolean) => void;
}> = ({slug, roteiro, narracaoAtual, podeTranscrever, onFechar, onEnviado}) => {
  const avisar = useAvisar();
  const n = roteiro.cenas.length;
  const [etapa, setEtapa] = useState<Etapa>(narracaoAtual ? 'marcar' : 'pronto');
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [mic, setMic] = useState('');
  const [nivel, setNivel] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [marcas, setMarcas] = useState<number[]>([]);
  const [espelho, setEspelho] = useState(false);
  const [erro, setErro] = useState('');
  /** Áudio a enviar: gravação nova ou arquivo escolhido. null = narração já está no servidor. */
  const [audio, setAudio] = useState<{blob: Blob; extensao: string} | null>(null);
  const [duracao, setDuracao] = useState(0);
  const [tocando, setTocando] = useState(false);

  const caixa = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const gravador = useRef<MediaRecorder | null>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const inicio = useRef(0);
  const arquivoAudio = useRef<HTMLInputElement>(null);

  const urlAudio = useMemo(() => (audio ? URL.createObjectURL(audio.blob) : narracaoAtual), [audio, narracaoAtual]);
  const atual = Math.max(0, marcas.length - 1);

  // Microfones (pede permissão uma vez para ver os nomes)
  useEffect(() => {
    if (narracaoAtual) return;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({audio: true});
        s.getTracks().forEach((t) => t.stop());
        const lista = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
        setMics(lista);
        setMic(lista[0]?.deviceId ?? '');
      } catch {
        setErro('Permita o acesso ao microfone para gravar aqui, ou envie um áudio gravado em outro app.');
      }
    })();
    return () => fluxo.current?.getTracks().forEach((t) => t.stop());
  }, [narracaoAtual]);

  // Teleprompter acompanha a cena atual
  useEffect(() => {
    const sec = texto.current?.querySelector<HTMLElement>(`[data-i="${atual}"]`);
    if (sec && caixa.current && texto.current) {
      texto.current.style.transform = `translateY(${-(sec.offsetTop - caixa.current.clientHeight * 0.3)}px)`;
    }
  }, [atual, etapa]);

  // Cronômetro da gravação
  useEffect(() => {
    if (etapa !== 'gravando') return;
    const id = setInterval(() => setSegundos((Date.now() - inicio.current) / 1000), 200);
    return () => clearInterval(id);
  }, [etapa]);

  const agora = useCallback(() => {
    if (etapa === 'gravando') return (Date.now() - inicio.current) / 1000;
    return player.current?.currentTime ?? 0;
  }, [etapa]);

  const marcandoAgora = etapa === 'gravando' || (etapa === 'marcar' && tocando);
  const proxima = useCallback(() => {
    if (!marcandoAgora) return;
    setMarcas((m) => (m.length >= n ? m : [...m, agora()]));
  }, [marcandoAgora, agora, n]);
  const desfazer = useCallback(() => setMarcas((m) => (m.length > 1 ? m.slice(0, -1) : m)), []);

  // Atalhos: → ou espaço = próxima cena; ← = desfaz a última marca
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (['SELECT', 'INPUT', 'TEXTAREA', 'BUTTON'].includes(alvo.tagName) && e.code === 'Space') return;
      if (e.code === 'ArrowRight' || e.code === 'Space') {
        e.preventDefault();
        proxima();
      } else if (e.code === 'ArrowLeft' && marcandoAgora) {
        e.preventDefault();
        desfazer();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [proxima, desfazer, marcandoAgora]);

  const gravar = async () => {
    setErro('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {deviceId: mic ? {exact: mic} : undefined, echoCancellation: false, autoGainControl: false, noiseSuppression: true, channelCount: 1},
      });
      fluxo.current = s;
      const ctx = new AudioContext();
      const analisador = ctx.createAnalyser();
      analisador.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(analisador);
      const buf = new Uint8Array(analisador.fftSize);
      const medir = () => {
        if (!fluxo.current) return void ctx.close();
        analisador.getByteTimeDomainData(buf);
        let pico = 0;
        for (const x of buf) pico = Math.max(pico, Math.abs(x - 128) / 128);
        setNivel(pico);
        requestAnimationFrame(medir);
      };
      medir();

      const tipo = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      const rec = new MediaRecorder(s, tipo ? {mimeType: tipo, audioBitsPerSecond: 192000} : undefined);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      rec.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        fluxo.current = null;
        setNivel(0);
        setDuracao((Date.now() - inicio.current) / 1000);
        setAudio({blob: new Blob(partes, {type: rec.mimeType || 'audio/webm'}), extensao: 'webm'});
        setEtapa('revisar');
      };
      gravador.current = rec;
      inicio.current = Date.now();
      setMarcas([0]);
      rec.start(1000);
      setEtapa('gravando');
    } catch (e) {
      setErro(`Não consegui abrir o microfone: ${(e as Error).message}`);
    }
  };

  const comecarMarcacao = () => {
    const p = player.current;
    if (!p) return;
    p.currentTime = 0;
    setMarcas([0]);
    p.play();
  };

  const enviar = async () => {
    setEtapa('enviando');
    try {
      if (audio) await api.enviarNarracao(slug, audio.blob, audio.extensao);
      const usarTranscricao = podeTranscrever && marcas.length <= 1;
      if (!usarTranscricao) {
        const p = player.current;
        const dur = duracao || (p && Number.isFinite(p.duration) ? p.duration : 0) || Math.max(p?.currentTime ?? 0, (marcas.at(-1) ?? 0) + 3);
        const r = await api.marcas(slug, marcas.length ? marcas : [0], dur);
        avisar(
          r.marcadas >= n
            ? 'Narração sincronizada: as cenas seguem as suas marcas.'
            : `Narração salva. ${r.marcadas} de ${n} cenas marcadas; as demais foram distribuídas pelo tamanho do texto.`,
        );
      }
      onEnviado(usarTranscricao);
    } catch (e) {
      avisar((e as Error).message, true);
      setEtapa(audio ? 'revisar' : 'marcar');
    }
  };

  const mm = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const ocupado = etapa === 'gravando' || etapa === 'enviando';

  return (
    <Modal
      titulo={narracaoAtual ? 'Marcar as cenas na narração' : 'Gravar narração'}
      largo
      onFechar={() => {
        if (etapa === 'gravando' && !confirm('Parar e descartar a gravação?')) return;
        if (gravador.current?.state === 'recording') gravador.current.stop();
        onFechar();
      }}
      rodape={
        <>
          {!narracaoAtual ? (
            <>
              <button className="btn fantasma" onClick={() => arquivoAudio.current?.click()} style={{marginRight: 'auto'}} disabled={ocupado}>
                Usar áudio gravado em outro app…
              </button>
              <input
                ref={arquivoAudio}
                type="file"
                accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg,.flac"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setAudio({blob: f, extensao: (f.name.split('.').pop() ?? 'wav').toLowerCase()});
                  setMarcas([]);
                  setDuracao(0);
                  setEtapa('marcar');
                  e.target.value = '';
                }}
              />
            </>
          ) : (
            <span style={{marginRight: 'auto'}} />
          )}
          {etapa === 'pronto' ? (
            <button className="btn primario" onClick={gravar} disabled={!mics.length}>
              ● Começar a gravar
            </button>
          ) : null}
          {etapa === 'gravando' ? (
            <>
              <button className="btn" onClick={proxima} disabled={marcas.length >= n}>
                Próxima cena →
              </button>
              <button className="btn primario" onClick={() => gravador.current?.stop()}>
                ■ Parar
              </button>
            </>
          ) : null}
          {etapa === 'marcar' ? (
            <>
              <button className="btn" onClick={comecarMarcacao} disabled={tocando}>
                {marcas.length ? '↺ Marcar de novo' : '▶ Tocar e marcar'}
              </button>
              <button className="btn" onClick={proxima} disabled={!tocando || marcas.length >= n}>
                Próxima cena →
              </button>
            </>
          ) : null}
          {etapa === 'revisar' || etapa === 'marcar' || etapa === 'enviando' ? (
            <>
              {etapa === 'revisar' ? (
                <>
                  <button className="btn" onClick={() => setEtapa('pronto')}>
                    Gravar de novo
                  </button>
                  <button className="btn" onClick={() => setEtapa('marcar')}>
                    Remarcar ouvindo
                  </button>
                </>
              ) : null}
              <button className="btn primario" onClick={enviar} disabled={etapa === 'enviando' || tocando || (etapa === 'marcar' && !marcas.length && !podeTranscrever)}>
                {etapa === 'enviando' ? 'Salvando…' : marcas.length <= 1 && podeTranscrever ? 'Usar e transcrever' : 'Usar esta narração'}
              </button>
            </>
          ) : null}
        </>
      }
    >
      {etapa === 'pronto' || etapa === 'gravando' ? (
        <div className="linha" style={{marginBottom: 12}}>
          <select className="entrada" style={{width: 260}} value={mic} onChange={(e) => setMic(e.target.value)} disabled={etapa === 'gravando'} aria-label="Microfone">
            {mics.map((m) => (
              <option key={m.deviceId} value={m.deviceId}>
                {m.label || 'Microfone'}
              </option>
            ))}
          </select>
          <div className="medidor" title="Fale no volume normal e mantenha longe do vermelho">
            <div style={{width: `${Math.min(100, nivel * 140)}%`}} />
          </div>
          {etapa === 'gravando' ? <span className="gravando">{mm(segundos)}</span> : null}
          <button className="btn pequeno" onClick={() => setEspelho((x) => !x)} title="Para vidro de teleprompter">
            Espelhar
          </button>
        </div>
      ) : null}

      {(etapa === 'revisar' || etapa === 'marcar' || etapa === 'enviando') && urlAudio ? (
        <audio
          ref={player}
          src={urlAudio}
          controls
          style={{width: '100%', marginBottom: 10}}
          onPlay={() => setTocando(true)}
          onPause={() => setTocando(false)}
          onEnded={(e) => {
            setTocando(false);
            const a = e.currentTarget;
            setDuracao(Number.isFinite(a.duration) ? a.duration : a.currentTime);
          }}
          onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && !duracao && setDuracao(e.currentTarget.duration)}
        />
      ) : null}

      {erro ? <div className="erros">{erro}</div> : null}

      <div className="linha" style={{marginBottom: 8, justifyContent: 'space-between'}}>
        <span className="dica">
          {etapa === 'pronto'
            ? 'Ao começar, leia a primeira cena. Ao passar para a próxima, aperte → (ou espaço). ← desfaz.'
            : etapa === 'gravando'
              ? 'Aperte → (ou espaço) no começo de cada cena. ← desfaz a última marca.'
              : etapa === 'marcar'
                ? tocando
                  ? 'Ouça e aperte → (ou espaço) quando cada cena começar.'
                  : 'Toque o áudio e marque o começo de cada cena com → (ou espaço).'
                : 'Ouça a gravação. Se as marcas saíram erradas, use “Remarcar ouvindo”.'}
        </span>
        <span className="etiqueta" style={{whiteSpace: 'nowrap'}}>
          {marcas.length}/{n} cenas marcadas
        </span>
      </div>

      <div className={`teleprompter ${espelho ? 'espelho' : ''}`} ref={caixa}>
        <div className="texto" ref={texto}>
          {roteiro.cenas.map((c, i) => (
            <section key={c.id} data-i={i} className={i === atual ? 'atual' : i < atual ? 'lida' : ''}>
              <div className="cena-rotulo">
                {c.id}
                {marcas[i] !== undefined ? ` · ${mm(marcas[i])}` : ''}
              </div>
              <p>{c.narracao}</p>
              {c.nota_gravacao ? <div className="nota">🎙 {c.nota_gravacao}</div> : null}
            </section>
          ))}
        </div>
        <div className="guia" />
      </div>
    </Modal>
  );
};
