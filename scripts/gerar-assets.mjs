#!/usr/bin/env node
/**
 * Gera/baixa todos os assets pedidos pelo roteiro e grava o caminho de volta no roteiro.json.
 *
 *   npm run assets -- <projeto>                 # gera o que falta
 *   npm run assets -- <projeto> --apenas c07-caixa-leite
 *   npm run assets -- <projeto> --refazer       # gera tudo de novo
 *   npm run assets -- <projeto> --simular       # só mostra o que faria (sem gastar nada)
 *
 * fonte "gemini": imagem gerada com a SUA chave do Google AI Studio, já com o estilo do canal.
 * fonte "pexels": foto (cena "imagem"/"card") ou vídeo (cena "video") de banco gratuito.
 */
import fs from 'node:fs';
import path from 'node:path';
import {PROJETOS, argumentos, carregarEnv, lerRoteiro, listarAssets, salvarRoteiro} from './_comum.mjs';
import {estiloGemini} from '../src/brand/theme.ts';

carregarEnv();
const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
const {arq, roteiro} = lerRoteiro(projeto);
const pastaAssets = path.join(PROJETOS, projeto, 'assets');
fs.mkdirSync(pastaAssets, {recursive: true});

const pendentes = listarAssets(roteiro).filter(({asset}) => {
  if (args.apenas) return asset.id === args.apenas;
  if (asset.fonte === 'arquivo') return false;
  return args.refazer || !asset.arquivo;
});

if (pendentes.length === 0) {
  console.log('✔ Nenhum asset pendente.');
  process.exit(0);
}

let falhas = 0;
for (const item of pendentes) {
  const {asset} = item;
  try {
    if (args.simular) {
      console.log(`• ${asset.id} [${asset.fonte}] ${asset.fonte === 'gemini' ? montarPrompt(item) : asset.busca}`);
      continue;
    }
    if (asset.fonte === 'gemini') await gerarGemini(item);
    else if (asset.fonte === 'pexels') await buscarPexels(item);
    salvarRoteiro(arq, roteiro); // salva a cada asset: se cair no meio, não perde o que já gerou
    console.log(`✔ ${asset.id} → ${asset.arquivo}`);
  } catch (e) {
    falhas++;
    console.error(`✘ ${asset.id}: ${e.message}`);
  }
}
process.exit(falhas ? 1 : 0);

// ───────────────────────── Gemini ─────────────────────────

function montarPrompt({asset, modo, tipo}) {
  const estilo = modo === 'documental' ? estiloGemini.documental : estiloGemini.ilustrado;
  // Objetos ao lado do personagem precisam vir isolados, sem cenário, para "colar" no papel.
  const isolado = tipo === 'personagem' ? 'single isolated object, plain flat off-white background, no scenery, ' : '';
  return `${asset.prompt}. ${isolado}${estilo}`;
}

async function gerarGemini(item) {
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
  const ext = img.mimeType === 'image/jpeg' ? 'jpg' : 'png';
  const nome = `assets/${item.asset.id}.${ext}`;
  fs.writeFileSync(path.join(PROJETOS, projeto, nome), Buffer.from(img.data, 'base64'));
  item.asset.arquivo = nome;
  item.asset.credito = `Gerado com ${modelo}`;
}

// ───────────────────────── Pexels ─────────────────────────

async function buscarPexels(item) {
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
  let ext;
  if (video) {
    const v = json.videos?.[0];
    if (!v) throw new Error(`nada encontrado para "${busca}"`);
    // Arquivo mp4 mais próximo de 1920 px de largura
    const arquivo = v.video_files
      .filter((f) => f.file_type === 'video/mp4' && f.width)
      .sort((a, b) => Math.abs(a.width - 1920) - Math.abs(b.width - 1920))[0];
    origem = arquivo.link;
    credito = `Vídeo: ${v.user?.name} / Pexels (${v.url})`;
    ext = 'mp4';
  } else {
    const f = json.photos?.[0];
    if (!f) throw new Error(`nada encontrado para "${busca}"`);
    origem = f.src.large2x;
    credito = `Foto: ${f.photographer} / Pexels (${f.url})`;
    ext = 'jpg';
  }
  const bin = await fetch(origem);
  if (!bin.ok) throw new Error(`download falhou (${bin.status})`);
  const nome = `assets/${item.asset.id}.${ext}`;
  fs.writeFileSync(path.join(PROJETOS, projeto, nome), Buffer.from(await bin.arrayBuffer()));
  item.asset.arquivo = nome;
  item.asset.credito = credito;
}
