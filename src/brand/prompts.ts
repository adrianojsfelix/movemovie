import {estiloGemini, instrucaoReferencia} from './theme.ts';

/**
 * Prompt completo de uma imagem: o que a cena pede + o estilo do canal.
 * Usado pela geração automática (API do Gemini) e pelo botão "Copiar prompt" (app do Gemini).
 */
export function montarPromptImagem({prompt, modo, tipo}: {prompt?: string; modo: 'ilustrado' | 'documental'; tipo: string}): string {
  const estilo = modo === 'documental' ? estiloGemini.documental : estiloGemini.ilustrado;
  // Objetos ao lado do personagem precisam vir isolados, sem cenário, para "colar" no papel.
  const isolado = tipo === 'personagem' ? 'single isolated object, plain flat off-white background, no scenery, ' : '';
  const referencia = modo === 'ilustrado' ? ` ${instrucaoReferencia}` : '';
  return `${(prompt ?? '').trim().replace(/\.$/, '')}. ${isolado}${estilo}.${referencia}`;
}

/** Link de busca no Pexels (fotos ou vídeos) para baixar manualmente. */
export function linkPexels(busca: string, video: boolean): string {
  const q = encodeURIComponent(busca.trim());
  return video ? `https://www.pexels.com/search/videos/${q}/?orientation=landscape` : `https://www.pexels.com/search/${q}/?orientation=landscape`;
}
