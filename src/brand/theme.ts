/**
 * Identidade visual do canal Engrenagem.
 * Tudo que define o "jeito" do canal mora aqui: mude aqui e todos os vídeos mudam.
 */
export const marca = {
  nome: 'Engrenagem',
  slogan: 'como o mundo funciona por dentro',
} as const;

export const cores = {
  // Modo ilustrado
  papel: '#F4EDE1', // fundo de papel quente
  papelSombra: '#E6DCCB',
  tinta: '#1E2A3B', // traço e texto principal (azul-tinta)
  laranja: '#E4572E', // acento principal
  mostarda: '#F1B33C', // acento secundário / marca-texto
  ceu: '#4F9BD9', // acento frio
  verde: '#3E9C74', // positivo / dinheiro
  // Modo documental
  noite: '#101317',
  noiteClara: '#1B2028',
  branco: '#FFFFFF',
} as const;

export type NomeCor = keyof typeof cores;

export const fontes = {
  // Números grandes e títulos curtos: condensada, de impacto
  impacto: '"Bebas Neue", "Arial Narrow", sans-serif',
  // Texto corrido, legendas, manchetes
  texto: '"Archivo", "Helvetica Neue", Arial, sans-serif',
} as const;

export const video = {
  largura: 1920,
  altura: 1080,
  fps: 30,
} as const;

/**
 * Prompt de estilo anexado a TODA imagem gerada no Gemini, para manter consistência.
 * O ilustrado segue o traço do mascote (projetos/_mascote); a imagem de referência
 * projetos/_estilo/referencia-mascote.png vai junto (automático na API, anexada à mão no app do Gemini).
 */
export const estiloGemini = {
  ilustrado: [
    '2D cartoon illustration in a modern animated-explainer style, same drawing style as the attached character reference',
    'clean medium-weight dark brown outlines, soft cel shading with gentle gradients and small highlights',
    'warm natural colors (soft pink, white, warm skin tones, browns) with orange (#E4572E) and mustard yellow (#F1B33C) accents',
    'friendly, slightly exaggerated proportions',
    'single subject isolated on a plain warm off-white background (#F4EDE1), no scenery unless described',
    'no text, no letters, no numbers, no logos, no watermark, centered with generous empty space, 16:9',
  ].join(', '),
  documental: [
    'cinematic documentary still photograph, natural light, shallow depth of field',
    'realistic, editorial, muted colors, 16:9, no text, no logos, no watermarks',
  ].join(', '),
} as const;

/** Frase que acompanha a imagem de referência de estilo. */
export const instrucaoReferencia =
  'Use the attached reference image ONLY as a style guide (line, shading, colors). Do not draw that character unless the description explicitly asks for him.';

/** Caminho (dentro de projetos/) da imagem de referência de estilo do ilustrado. */
export const referenciaEstilo = '_estilo/referencia-mascote.png';
