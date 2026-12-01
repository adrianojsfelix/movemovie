import type {Roteiro} from '../src/schema/roteiro';

export type ResumoProjeto = {slug: string; titulo: string; cenas: number; atualizado: number; erro?: boolean};
export type Config = {claude: boolean; gemini: boolean; pexels: boolean; transcricao: boolean};
export type Tarefa = {
  id: string;
  tipo: 'roteiro' | 'claude' | 'assets' | 'sincronizar' | 'render';
  projeto: string;
  estado: 'rodando' | 'concluida' | 'erro';
  progresso: number | null;
  log: {t: number; m: string}[];
  resultado: {resumo?: string; url?: string; falhas?: string[]} | null;
  erro: string | null;
};
export type DadosProjeto = {roteiro: Roteiro; narracao: string | null; video: {url: string; data: number} | null};

export type Midia = {arquivo: string; nome: string; video: boolean; tamanho: number; data: number};
export type ModoRoteiro = 'claude' | 'manual' | 'branco';

export class ErroApi extends Error {
  constructor(
    message: string,
    public detalhes: string[] = [],
    public correcao?: string,
  ) {
    super(message);
  }
}

async function chamar<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(j.erro ?? `Erro ${r.status}`, j.detalhes, j.correcao);
  return j as T;
}
const json = (body: unknown): RequestInit => ({method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

export const api = {
  config: () => chamar<Config>('/api/config'),
  projetos: () => chamar<ResumoProjeto[]>('/api/projetos'),
  criarProjeto: (dados: {tema: string; duracaoMin: number; notas: string; modo: ModoRoteiro}) =>
    chamar<{slug: string; tarefa?: string; prompt?: string}>('/api/projetos', json(dados)),
  promptManual: (slug: string, instrucao: string, cenaSelecionada?: string) =>
    chamar<{prompt: string}>(`/api/projetos/${slug}/prompt-manual`, json({instrucao, cenaSelecionada})),
  importar: (slug: string, texto: string) => chamar<{ok: true; cenas: number}>(`/api/projetos/${slug}/importar`, json({texto})),
  marcas: (slug: string, marcas: number[], duracao: number) =>
    chamar<{ok: true; marcadas: number}>(`/api/projetos/${slug}/marcas`, json({marcas, duracao})),
  apagarProjeto: (slug: string) => chamar<{ok: true}>(`/api/projetos/${slug}`, {method: 'DELETE'}),
  projeto: (slug: string) => chamar<DadosProjeto>(`/api/projetos/${slug}/roteiro`),
  salvarRoteiro: (slug: string, roteiro: Roteiro) =>
    chamar<{ok: true}>(`/api/projetos/${slug}/roteiro`, {...json(roteiro), method: 'PUT'}),
  pedirClaude: (slug: string, instrucao: string, cenaSelecionada?: string) =>
    chamar<{tarefa: string}>(`/api/projetos/${slug}/claude`, json({instrucao, cenaSelecionada})),
  gerarAssets: (slug: string, opcoes: {apenas?: string; refazer?: boolean} = {}) =>
    chamar<{tarefa: string}>(`/api/projetos/${slug}/assets`, json(opcoes)),
  enviarAsset: (slug: string, id: string, arquivo: File) =>
    chamar<{arquivo: string}>(`/api/projetos/${slug}/assets/${id}/arquivo`, {
      method: 'POST',
      headers: {'x-nome-arquivo': encodeURIComponent(arquivo.name)},
      body: arquivo,
    }),
  enviarNarracao: (slug: string, audio: Blob, extensao: string) =>
    chamar<{arquivo: string}>(`/api/projetos/${slug}/narracao`, {method: 'POST', headers: {'x-extensao': extensao}, body: audio}),
  sincronizar: (slug: string) => chamar<{tarefa: string}>(`/api/projetos/${slug}/sincronizar`, json({})),
  renderizar: (slug: string, qualidade: 'final' | 'rascunho') => chamar<{tarefa: string}>(`/api/projetos/${slug}/render`, json({qualidade})),
  tarefa: (id: string) => chamar<Tarefa>(`/api/tarefas/${id}`),
  enviarMusica: (slug: string, arquivo: File, credito = '') =>
    chamar<{arquivo: string}>(`/api/projetos/${slug}/musica`, {
      method: 'POST',
      headers: {'x-extensao': (arquivo.name.split('.').pop() ?? 'mp3').toLowerCase(), 'x-credito': encodeURIComponent(credito)},
      body: arquivo,
    }),
  midia: (slug: string) => chamar<Midia[]>(`/api/projetos/${slug}/midia`),
  enviarMidia: (slug: string, arquivo: File) =>
    chamar<{arquivo: string}>(`/api/projetos/${slug}/midia`, {method: 'POST', headers: {'x-nome-arquivo': encodeURIComponent(arquivo.name)}, body: arquivo}),
  exportarQuadro: (slug: string, frame: number) => chamar<{url: string}>(`/api/projetos/${slug}/quadro`, json({frame})),
};

/** Acompanha uma tarefa até terminar, chamando onAtualizar a cada mudança. */
export async function acompanhar(id: string, onAtualizar: (t: Tarefa) => void): Promise<Tarefa> {
  for (;;) {
    const t = await api.tarefa(id);
    onAtualizar(t);
    if (t.estado !== 'rodando') return t;
    await new Promise((r) => setTimeout(r, 900));
  }
}

export const urlArquivo = (slug: string, arquivo: string) => `/arquivos/${slug}/${arquivo}`;

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
