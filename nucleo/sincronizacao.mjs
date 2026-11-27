/**
 * Sincroniza o roteiro com a narração gravada: transcreve com tempo por palavra
 * (Groq ou OpenAI Whisper) e alinha com o texto de cada cena.
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {PROJETOS, lerRoteiro, salvarRoteiro} from './comum.mjs';

export const EXTENSOES_AUDIO = /^narracao\.(wav|mp3|m4a|webm|ogg|flac)$/i;

export function arquivoNarracao(projeto) {
  const pasta = path.join(PROJETOS, projeto);
  return fs.readdirSync(pasta).find((f) => EXTENSOES_AUDIO.test(f)) ?? null;
}

/**
 * Transcreve (ou reaproveita uma transcrição) e grava tempo/palavras em cada cena.
 * @param {string} projeto
 * @param {{transcricao?: string, log?: (msg: string) => void}} opcoes
 */
export async function sincronizarProjeto(projeto, {transcricao, log = () => {}} = {}) {
  const pasta = path.join(PROJETOS, projeto);
  const {arq, roteiro} = lerRoteiro(projeto);
  const audio = arquivoNarracao(projeto);

  let palavras;
  if (transcricao) {
    palavras = lerTranscricao(transcricao);
  } else {
    if (!audio) throw new Error(`Grave a narração primeiro (projetos/${projeto}/narracao.webm/.wav/.mp3)`);
    log('Transcrevendo a narração…');
    palavras = await transcrever(path.join(pasta, audio), pasta, roteiro);
    fs.writeFileSync(path.join(pasta, 'transcricao.json'), JSON.stringify({palavras}, null, 1));
  }
  if (!palavras.length) throw new Error('Transcrição vazia.');
  log('Alinhando com o roteiro…');
  alinhar(roteiro, palavras);
  if (audio) roteiro.narracao = {arquivo: audio};
  salvarRoteiro(arq, roteiro);
  return {roteiro, duracao: palavras.at(-1).fim};
}

// ───────────────────────── Transcrição ─────────────────────────

export function lerTranscricao(arquivo) {
  const j = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  // Aceita o nosso formato {palavras:[{texto,inicio,fim}]} e o formato OpenAI/Groq {words:[{word,start,end}]}
  if (j.palavras) return j.palavras;
  if (j.words) return j.words.map((w) => ({texto: w.word.trim(), inicio: w.start, fim: w.end}));
  throw new Error('Formato de transcrição desconhecido');
}

async function transcrever(arquivo, pasta, roteiro) {
  const provedor = process.env.TRANSCRICAO_PROVEDOR || 'groq';
  const cfg = {
    groq: {url: 'https://api.groq.com/openai/v1/audio/transcriptions', chave: process.env.GROQ_API_KEY, modelo: 'whisper-large-v3-turbo'},
    openai: {url: 'https://api.openai.com/v1/audio/transcriptions', chave: process.env.OPENAI_API_KEY, modelo: 'whisper-1'},
  }[provedor];
  if (!cfg) throw new Error(`TRANSCRICAO_PROVEDOR inválido: ${provedor}`);
  if (!cfg.chave) throw new Error(`Defina ${provedor === 'groq' ? 'GROQ_API_KEY' : 'OPENAI_API_KEY'} no .env`);

  // Converte para mp3 mono 16 kHz: arquivo pequeno (limite de 25 MB das APIs) e suficiente para fala.
  const tmp = path.join(pasta, '.narracao-transcricao.mp3');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', arquivo, '-ac', '1', '-ar', '16000', '-b:a', '48k', tmp]);
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(tmp)], {type: 'audio/mpeg'}), 'narracao.mp3');
  form.append('model', cfg.modelo);
  form.append('language', (roteiro.idioma || 'pt-BR').slice(0, 2));
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  // Dar o roteiro como contexto melhora a grafia de nomes próprios
  form.append('prompt', roteiro.cenas.map((c) => c.narracao).join(' ').slice(0, 800));
  const resp = await fetch(cfg.url, {method: 'POST', headers: {Authorization: `Bearer ${cfg.chave}`}, body: form});
  fs.rmSync(tmp, {force: true});
  const json = await resp.json();
  if (!resp.ok) throw new Error(`${provedor} ${resp.status}: ${json.error?.message ?? ''}`);
  return json.words.map((w) => ({texto: w.word.trim(), inicio: w.start, fim: w.end}));
}

// ───────────────────────── Alinhamento ─────────────────────────

function norm(t) {
  return (
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9%]/g, '')
  );
}

/**
 * Alinha as palavras do roteiro com as palavras faladas (maior subsequência comum).
 * Tolera improviso, palavras puladas e regravações. Cada cena começa na primeira palavra
 * dela que foi reconhecida na fala.
 */
export function alinhar(roteiro, faladas) {
  const script = [];
  roteiro.cenas.forEach((c, ci) => c.narracao.split(/\s+/).filter(Boolean).forEach((t) => script.push({n: norm(t), ci})));
  const fal = faladas.map((p) => norm(p.texto));
  const n = script.length;
  const m = fal.length;

  // LCS em O(n·m) com tabela compacta
  const dp = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = script[i].n && script[i].n === fal[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const casamento = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (script[i].n && script[i].n === fal[j]) {
      casamento[i] = j;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }

  // Índice (na fala) onde cada cena começa
  const total = roteiro.cenas.length;
  const inicios = new Array(total).fill(null);
  script.forEach((s, i) => {
    if (casamento[i] >= 0 && inicios[s.ci] === null) inicios[s.ci] = casamento[i];
  });
  // Cenas sem nenhuma palavra reconhecida: interpola entre as vizinhas
  for (let ci = 0; ci < total; ci++) {
    if (inicios[ci] !== null) continue;
    const ant = inicios.slice(0, ci).findLast((x) => x !== null) ?? 0;
    const prox = inicios.slice(ci + 1).find((x) => x !== null) ?? m;
    inicios[ci] = Math.min(m - 1, Math.round((ant + prox) / 2));
  }
  inicios[0] = 0;
  for (let ci = 1; ci < total; ci++) inicios[ci] = Math.max(inicios[ci], inicios[ci - 1]);

  roteiro.cenas.forEach((c, ci) => {
    const de = inicios[ci];
    const ate = ci + 1 < total ? inicios[ci + 1] : m;
    const ps = faladas.slice(de, Math.max(de + 1, ate));
    c.palavras = ps;
    c.tempo = {inicio: ci === 0 ? 0 : ps[0].inicio, fim: ps.at(-1).fim};
  });
}

/**
 * Sincronização SEM transcrição: você marca o início de cada cena enquanto grava (ou ouvindo
 * a gravação). As legendas usam o tempo estimado de cada palavra dentro da cena.
 *
 * @param {string} projeto
 * @param {number[]} marcas  segundos em que cada cena começa, na ordem das cenas (pode faltar o fim)
 * @param {number} duracao   duração total do áudio, em segundos
 */
export function aplicarMarcas(projeto, marcas, duracao) {
  const {arq, roteiro} = lerRoteiro(projeto);
  const n = roteiro.cenas.length;
  if (!Array.isArray(marcas) || !marcas.length) throw new Error('Nenhuma cena marcada.');
  if (!(duracao > 0)) throw new Error('Duração do áudio inválida.');
  const inicios = marcas.slice(0, n).map(Number);
  inicios[0] = 0;
  for (let i = 1; i < inicios.length; i++) {
    if (!(inicios[i] >= inicios[i - 1])) throw new Error(`Marca da cena ${i + 1} está antes da anterior.`);
  }
  // Cenas não marcadas (gravação parou antes): divide o tempo restante pelo tamanho do texto
  if (inicios.length < n) {
    const resto = roteiro.cenas.slice(inicios.length);
    const pesos = resto.map((c) => c.narracao.split(/\s+/).length);
    const total = pesos.reduce((a, b) => a + b, 0);
    let t = inicios.at(-1) + Math.max(1, (duracao - inicios.at(-1)) * 0.02);
    const disponivel = Math.max(0, duracao - t);
    for (const p of pesos) {
      inicios.push(Math.min(duracao, t));
      t += (p / total) * disponivel;
    }
  }
  roteiro.cenas.forEach((c, i) => {
    c.tempo = {inicio: inicios[i], fim: i + 1 < n ? inicios[i + 1] : duracao};
    delete c.palavras; // legenda estimada dentro da cena
  });
  const audio = arquivoNarracao(projeto);
  if (audio) roteiro.narracao = {arquivo: audio};
  salvarRoteiro(arq, roteiro);
  return {roteiro, marcadas: Math.min(marcas.length, n)};
}
