/**
 * Geração de assets: imagens no Gemini (com o estilo do canal) e fotos/vídeos do Pexels.
 * Cada função grava o arquivo em projetos/<projeto>/assets/ e preenche asset.arquivo/credito.
 */
import fs from 'node:fs';
import path from 'node:path';
import {PROJETOS, listarAssets} from './comum.mjs';
import {estiloGemini} from '../src/brand/theme.ts';

/** Assets que ainda precisam ser gerados (ou todos, com refazer). */
export function assetsPendentes(roteiro, {apenas, refazer} = {}) {
  return listarAssets(roteiro).filter(({asset}) => {
    if (apenas) return asset.id === apenas;
    if (asset.fonte === 'arquivo') return false;
    return refazer || !asset.arquivo;
  });
}

export function montarPrompt({asset, modo, tipo}) {
  const estilo = modo === 'documental' ? estiloGemini.documental : estiloGemini.ilustrado;
  // Objetos ao lado do personagem precisam vir isolados, sem cenário, para "colar" no papel.
  const isolado = tipo === 'personagem' ? 'single isolated object, plain flat off-white background, no scenery, ' : '';
  return `${asset.prompt}. ${isolado}${estilo}`;
}

export async function gerarAsset(projeto, item) {
  if (item.asset.fonte === 'gemini') return gerarGemini(projeto, item);
  if (item.asset.fonte === 'pexels') return buscarPexels(projeto, item);
  throw new Error(`fonte "${item.asset.fonte}" não é gerada automaticamente (envie o arquivo)`);
}

function salvar(projeto, id, ext, buffer) {
  const pasta = path.join(PROJETOS, projeto, 'assets');
  fs.mkdirSync(pasta, {recursive: true});
  // Remove versões antigas com outra extensão
  for (const f of fs.readdirSync(pasta)) if (f.startsWith(`${id}.`)) fs.rmSync(path.join(pasta, f));
  fs.writeFileSync(path.join(pasta, `${id}.${ext}`), buffer);
  return `assets/${id}.${ext}`;
}

/** Grava um arquivo enviado pelo usuário como asset. */
export function salvarUpload(projeto, id, nomeOriginal, buffer) {
  const ext = (path.extname(nomeOriginal).slice(1) || 'png').toLowerCase();
  if (!/^(png|jpe?g|webp|gif|mp4|webm|mov)$/.test(ext)) throw new Error(`formato .${ext} não suportado`);
  return salvar(projeto, id, ext, buffer);
}

async function gerarGemini(projeto, item) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) throw new Error('GEMINI_API_KEY não definida no .env (crie em https://aistudio.google.com/apikey)');
  if (!item.asset.prompt) throw new Error('asset gemini sem "prompt"');
  const modelo = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

  const partes = [{text: montarPrompt(item)}];
  // Imagens de referência de estilo (opcional): projetos/_estilo/*.png entram em todo prompt ilustrado
  const pastaEstilo = path.join(PROJETOS, '_estilo');
  if (item.modo === 'ilustrado' && fs.existsSync(pastaEstilo)) {
    for (const f of fs.readdirSync(pastaEstilo).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).slice(0, 3)) {
      const mime = f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      partes.push({inlineData: {mimeType: mime, data: fs.readFileSync(path.join(pastaEstilo, f)).toString('base64')}});
    }
    if (partes.length > 1) partes[0].text += ' Match the drawing style of the attached reference images.';
  }

  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': chave},
    body: JSON.stringify({
      contents: [{parts: partes}],
      generationConfig: {responseModalities: ['IMAGE'], imageConfig: {aspectRatio: '16:9'}},
    }),
  });
  const json = await resp.json();
  if (!resp.ok) throw new Error(`Gemini ${resp.status}: ${json.error?.message ?? JSON.stringify(json).slice(0, 300)}`);
  const img = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!img) throw new Error(`Gemini não devolveu imagem (motivo: ${json.candidates?.[0]?.finishReason ?? 'desconhecido'})`);
  item.asset.arquivo = salvar(projeto, item.asset.id, img.mimeType === 'image/jpeg' ? 'jpg' : 'png', Buffer.from(img.data, 'base64'));
  item.asset.credito = `Gerado com ${modelo}`;
}

async function buscarPexels(projeto, item) {
  const chave = process.env.PEXELS_API_KEY;
  if (!chave) throw new Error('PEXELS_API_KEY não definida no .env (grátis em https://www.pexels.com/api/)');
  const busca = item.asset.busca ?? item.asset.prompt;
  if (!busca) throw new Error('asset pexels sem "busca"');
  const video = item.tipo === 'video';
  const url = video
    ? `https://api.pexels.com/videos/search?query=${encodeURIComponent(busca)}&orientation=landscape&size=medium&per_page=5`
    : `https://api.pexels.com/v1/search?query=${encodeURIComponent(busca)}&orientation=landscape&per_page=5`;
  const resp = await fetch(url, {headers: {Authorization: chave}});
  if (!resp.ok) throw new Error(`Pexels ${resp.status}`);
  const json = await resp.json();

  let origem;
  let credito;
  if (video) {
    const v = json.videos?.[0];
    if (!v) throw new Error(`nada encontrado para "${busca}"`);
    // Arquivo mp4 mais próximo de 1920 px de largura
    const arquivo = v.video_files
      .filter((f) => f.file_type === 'video/mp4' && f.width)
      .sort((a, b) => Math.abs(a.width - 1920) - Math.abs(b.width - 1920))[0];
    origem = arquivo.link;
    credito = `Vídeo: ${v.user?.name} / Pexels (${v.url})`;
  } else {
    const f = json.photos?.[0];
    if (!f) throw new Error(`nada encontrado para "${busca}"`);
    origem = f.src.large2x;
    credito = `Foto: ${f.photographer} / Pexels (${f.url})`;
  }
  const bin = await fetch(origem);
  if (!bin.ok) throw new Error(`download falhou (${bin.status})`);
  item.asset.arquivo = salvar(projeto, item.asset.id, video ? 'mp4' : 'jpg', Buffer.from(await bin.arrayBuffer()));
  item.asset.credito = credito;
}
