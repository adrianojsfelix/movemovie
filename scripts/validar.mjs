#!/usr/bin/env node
// Confere se o roteiro está no formato certo e lista o que falta antes de renderizar.
// Uso: npm run validar -- <projeto>
import {argumentos, lerRoteiro, listarAssets} from '../nucleo/comum.mjs';
import {roteiro as schema} from '../src/schema/roteiro.ts';
import {temporizar} from '../src/tempo.ts';

const projeto = argumentos()._[0] ?? 'exemplo';
const {roteiro: bruto} = lerRoteiro(projeto);
const r = schema.safeParse(bruto);
if (!r.success) {
  console.error('✘ Roteiro inválido:');
  for (const e of r.error.issues) console.error(`  • ${e.path.join('.')}: ${e.message}`);
  process.exit(1);
}
const roteiro = r.data;
const avisos = [];
const ids = new Set();
for (const c of roteiro.cenas) {
  if (ids.has(c.id)) avisos.push(`id de cena repetido: ${c.id}`);
  ids.add(c.id);
  if (c.capitulo && !roteiro.capitulos.some((k) => k.id === c.capitulo)) avisos.push(`${c.id}: capítulo "${c.capitulo}" não existe`);
  if (c.visual.tipo === 'card_manchete' && /example\.(com|org)/.test(c.visual.url))
    avisos.push(`${c.id}: card de manchete sem notícia real (url de exemplo)`);
  if (c.texto_tela && c.texto_tela.split(/\s+/).length > 4) avisos.push(`${c.id}: texto_tela longo demais (máx. 4 palavras)`);
}
const pendentes = listarAssets(roteiro).filter(({asset}) => !asset.arquivo);
const {totalFrames} = temporizar(roteiro, 30);
const sincronizado = roteiro.cenas.every((c) => c.tempo);

console.log(`✔ "${roteiro.titulo}" — ${roteiro.cenas.length} cenas, ~${(totalFrames / 30 / 60).toFixed(1)} min ${sincronizado ? '(tempo da narração)' : '(estimado pelo texto)'}`);
console.log(`  Modos: ${roteiro.cenas.filter((c) => c.modo === 'ilustrado').length} ilustradas, ${roteiro.cenas.filter((c) => c.modo === 'documental').length} documentais`);
if (pendentes.length) {
  console.log(`  Assets pendentes (${pendentes.length}): ${pendentes.map(({asset}) => `${asset.id} [${asset.fonte}]`).join(', ')}`);
} else console.log('  Todos os assets prontos.');
if (!roteiro.narracao) console.log('  Narração ainda não gravada/sincronizada.');
for (const a of avisos) console.log(`  ⚠ ${a}`);
