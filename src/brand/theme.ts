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
 * O ilustrado é editorial e plano, para conversar com o visual tipográfico (lettering) do canal.
 * Imagens em projetos/_estilo/ (opcional) vão junto como referência de traço.
 */
export const estiloGemini = {
  ilustrado: [
    'flat 2D editorial illustration, bold simple shapes, clean confident dark-navy outlines (#1E2A3B)',
    'limited palette: warm off-white paper background (#F4EDE1), orange (#E4572E), mustard yellow (#F1B33C), sky blue (#4F9BD9), navy',
    'subtle paper grain, minimal shading, graphic-design poster feel',
    'single subject isolated with generous empty space, no scenery unless described',
    'no text, no letters, no numbers, no logos, no watermark, no people faces in close-up, 16:9',
  ].join(', '),
  documental: [
    'cinematic documentary still photograph, natural light, shallow depth of field',
    'realistic, editorial, muted colors, 16:9, no text, no logos, no watermarks',
  ].join(', '),
} as const;
