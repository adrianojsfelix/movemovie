import React, {useEffect, useRef, useState} from 'react';

/** Picos de áudio já decodificados, por URL (decodificar é caro; reaproveita entre renders). */
const cache = new Map<string, Promise<{picos: Float32Array; duracao: number; maximo: number}>>();
const RESOLUCAO = 100; // picos por segundo

function carregar(url: string) {
  if (!cache.has(url)) {
    cache.set(
      url,
      (async () => {
        const buf = await (await fetch(url)).arrayBuffer();
        const ctx = new OfflineAudioContext(1, 1, 44100);
        const audio = await ctx.decodeAudioData(buf);
        const dados = audio.getChannelData(0);
        const n = Math.ceil(audio.duration * RESOLUCAO);
        const passo = Math.max(1, Math.floor(dados.length / n));
        const picos = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let j = i * passo, fim = Math.min(dados.length, j + passo); j < fim; j += 4) m = Math.max(m, Math.abs(dados[j]));
          picos[i] = m;
        }
        let maximo = 0;
        for (const v of picos) maximo = Math.max(maximo, v);
        return {picos, duracao: audio.duration, maximo: maximo || 1};
      })(),
    );
  }
  return cache.get(url)!;
}

/**
 * Forma de onda de um áudio, alinhada à linha do tempo: a largura do elemento corresponde a
 * `duracaoTotal` segundos do vídeo. Com `repetir`, o áudio se repete (música em loop).
 */
export const OndaAudio: React.FC<{url: string; cor: string; duracaoTotal: number; repetir?: boolean}> = ({url, cor, duracaoTotal, repetir}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [dados, setDados] = useState<{picos: Float32Array; duracao: number; maximo: number} | null>(null);
  const [tam, setTam] = useState({w: 0, h: 0});

  useEffect(() => {
    let vivo = true;
    carregar(url)
      .then((d) => vivo && setDados(d))
      .catch(() => cache.delete(url));
    return () => {
      vivo = false;
    };
  }, [url]);

  useEffect(() => {
    const el = canvas.current?.parentElement;
    if (!el) return;
    const obs = new ResizeObserver(() => setTam({w: el.clientWidth, h: el.clientHeight}));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !dados || !tam.w) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.min(16000, Math.round(tam.w * dpr));
    const H = Math.round(tam.h * dpr);
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, W, H);
    g.fillStyle = cor;
    const meio = H / 2;
    for (let x = 0; x < W; x++) {
      let t = (x / W) * duracaoTotal;
      if (repetir) t %= dados.duracao;
      else if (t > dados.duracao) break;
      const pico = dados.picos[Math.min(dados.picos.length - 1, Math.floor(t * RESOLUCAO))] ?? 0;
      // Normaliza pelo pico do próprio áudio: gravações baixas também aparecem
      const a = Math.max(1, (pico / dados.maximo) * meio * 0.9);
      g.fillRect(x, meio - a, 1, a * 2);
    }
  }, [dados, tam, cor, duracaoTotal, repetir]);

  return <canvas ref={canvas} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.7, pointerEvents: 'none'}} />;
};
