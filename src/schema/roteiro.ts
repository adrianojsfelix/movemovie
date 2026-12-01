import {z} from 'zod';

/**
 * Formato do roteiro estruturado.
 * O gerador de roteiro (skill /roteiro) escreve neste formato: cada cena traz a narração
 * E as instruções visuais, incluindo quais assets precisam ser gerados e onde entram.
 */

export const asset = z.object({
  /** Identificador único dentro do projeto, vira o nome do arquivo (ex.: "cena03-callcenter"). */
  id: z.string(),
  /** De onde o asset vem. */
  fonte: z.enum(['gemini', 'pexels', 'arquivo']),
  /** Para fonte=gemini: descrição do que gerar (o estilo do canal é anexado automaticamente). */
  prompt: z.string().optional(),
  /** Para fonte=pexels: termos de busca em inglês. */
  busca: z.string().optional(),
  /** Preenchido quando o asset existe: caminho relativo a projetos/<projeto>/. */
  arquivo: z.string().optional(),
  /** Crédito exigido pela fonte (ex.: fotógrafo do Pexels). */
  credito: z.string().optional(),
  /** Tipo de mídia esperado (para buscar vídeo em vez de foto no Pexels, por exemplo). */
  midia: z.enum(['imagem', 'video']).optional(),
});
export type Asset = z.infer<typeof asset>;

const cor = z.enum(['tinta', 'laranja', 'mostarda', 'ceu', 'verde']);

/** Efeitos aplicados a uma imagem ou vídeo. */
export const efeitos = z.object({
  /** Desfoque em pixels (0 = nítido). */
  desfoque: z.number().min(0).max(40).optional(),
  /** Escala de cinza (preto e branco). */
  pb: z.boolean().optional(),
  /** Escurecer: 0 = normal, 0.8 = bem escuro. */
  escurecer: z.number().min(0).max(0.9).optional(),
});
export type Efeitos = z.infer<typeof efeitos>;

export const visual = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('numero_grande'),
    valor: z.string(), // "1,43", "700", "$1200"
    prefixo: z.string().optional(),
    sufixo: z.string().optional(),
    rotulo: z.string().optional(),
    cor: cor.optional(),
  }),
  z.object({
    /** Tipografia em destaque: a frase toma o centro da tela, palavra por palavra. */
    tipo: z.literal('lettering'),
    /** A frase na tela (curta: idealmente até 10 palavras). */
    texto: z.string(),
    /** Palavra(s) do texto que ganham cor e sublinhado desenhado. */
    destaque: z.string().optional(),
    /**
     * impacto: poucas palavras gigantes em caixa alta · frase: frase completa em destaque ·
     * pergunta: frase com "?" gigante ao fundo · citacao: aspas grandes + atribuição em `apoio`
     */
    estilo: z.enum(['impacto', 'frase', 'pergunta', 'citacao']).default('frase'),
    /** Linha pequena de apoio (acima do texto; na citação, a atribuição). Ex.: "SEGUNDO O IBGE". */
    apoio: z.string().optional(),
    cor: cor.optional(),
    /** Ilustração opcional ao lado da frase. */
    objeto: asset.optional(),
  }),
  z.object({
    tipo: z.literal('imagem'),
    asset,
    movimento: z.enum(['zoom_in', 'zoom_out', 'pan_esquerda', 'pan_direita', 'flutuar']).default('zoom_in'),
    efeitos: efeitos.optional(),
  }),
  z.object({
    tipo: z.literal('video'),
    asset,
    efeitos: efeitos.optional(),
  }),
  z.object({
    tipo: z.literal('card_manchete'),
    veiculo: z.string(),
    manchete: z.string(),
    /** Trecho da manchete que recebe o marca-texto. */
    destaque: z.string().optional(),
    data: z.string(),
    /** Link da notícia real. Obrigatório: o canal nunca inventa manchete. */
    url: z.string().url(),
    imagem: asset.optional(),
    /** Vídeo ou imagem atrás do card (no lugar do fundo escuro), com efeitos. */
    fundo: z.object({asset, efeitos: efeitos.optional()}).optional(),
  }),
  z.object({
    tipo: z.literal('comparacao'),
    itens: z
      .array(z.object({rotulo: z.string(), valor: z.number(), texto: z.string().optional(), cor: cor.optional()}))
      .min(2)
      .max(6),
  }),
  z.object({
    tipo: z.literal('titulo_capitulo'),
    numero: z.number().int(),
    titulo: z.string(),
  }),
]);
export type Visual = z.infer<typeof visual>;

/** Transição de entrada da cena (sobre o fim da cena anterior, sem mudar o tempo da narração). */
export const TRANSICOES = ['corte', 'fade', 'deslizar', 'zoom', 'desfoque'] as const;
export const transicao = z.enum(TRANSICOES);
export type Transicao = z.infer<typeof transicao>;

export const palavra = z.object({texto: z.string(), inicio: z.number(), fim: z.number()});
export type Palavra = z.infer<typeof palavra>;

/**
 * Compatibilidade: a cena antiga "personagem" (mascote, removido do canal) vira "lettering",
 * usando o texto de impacto, o balão de fala ou o começo da narração.
 */
function migrarCena(c: unknown): unknown {
  if (!c || typeof c !== 'object') return c;
  const cena = c as Record<string, unknown>;
  const v = cena.visual as Record<string, unknown> | undefined;
  if (v?.tipo !== 'personagem') return c;
  const narracao = String(cena.narracao ?? '');
  const texto = (cena.texto_tela as string) || (v.fala as string) || narracao.split(/\s+/).slice(0, 8).join(' ');
  const {texto_tela: _t, ...resto} = cena;
  return {...resto, visual: {tipo: 'lettering', texto, estilo: 'frase', ...(v.objeto ? {objeto: v.objeto} : {})}};
}

export const cena = z.preprocess(migrarCena, z.object({
  id: z.string(),
  capitulo: z.string().optional(),
  modo: z.enum(['ilustrado', 'documental']),
  narracao: z.string(),
  visual,
  /** Texto curto de impacto na tela (2 a 4 palavras). */
  texto_tela: z.string().optional(),
  legenda: z.boolean().default(true),
  /** Como a cena entra. Sem valor = transição padrão do roteiro. */
  transicao: transicao.optional(),
  /** Duração manual em segundos (antes de sincronizar com a narração; aparar na linha do tempo). */
  duracao: z.number().min(0.5).max(120).optional(),
  /** Efeitos sonoros desta cena: 'auto' (padrão, escolhidos pelo tipo de cena) ou 'nenhum'. */
  sons: z.enum(['auto', 'nenhum']).optional(),
  /** Notas para você na hora de gravar (ênfase, pausa...). Não aparecem no vídeo. */
  nota_gravacao: z.string().optional(),
  /** Preenchido pelo sincronizador a partir da sua narração (segundos). */
  tempo: z.object({inicio: z.number(), fim: z.number()}).optional(),
  palavras: z.array(palavra).optional(),
}));
export type Cena = z.infer<typeof cena>;

export const roteiro = z.object({
  titulo: z.string(),
  projeto: z.string(),
  idioma: z.string().default('pt-BR'),
  /** Os 2-3 primeiros segundos: a promessa do vídeo. */
  gancho: z.string().optional(),
  capitulos: z.array(z.object({id: z.string(), titulo: z.string()})).default([]),
  narracao: z.object({arquivo: z.string()}).optional(),
  /** Trilha de fundo. ducking: abaixa sozinha enquanto você fala. */
  musica: z
    .object({
      arquivo: z.string(),
      volume: z.number().min(0).max(1).default(0.25),
      ducking: z.boolean().default(true),
      credito: z.string().optional(),
    })
    .optional(),
  /** Transição usada nas cenas que não escolhem uma. */
  transicao_padrao: transicao.optional(),
  /** Efeitos sonoros automáticos (transições, entradas e saídas de elementos). */
  sons: z.object({ativo: z.boolean().default(true), volume: z.number().min(0).max(1).default(0.4)}).optional(),
  metadados: z
    .object({
      titulos_youtube: z.array(z.string()).default([]),
      descricao: z.string().optional(),
      tags: z.array(z.string()).default([]),
      ideias_thumbnail: z.array(z.string()).default([]),
      fontes: z.array(z.object({titulo: z.string(), url: z.string()})).default([]),
    })
    .optional(),
  cenas: z.array(cena).min(1),
});
export type Roteiro = z.infer<typeof roteiro>;
