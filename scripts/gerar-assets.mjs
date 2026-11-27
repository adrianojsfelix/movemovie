#!/usr/bin/env node
/**
 * Gera/baixa todos os assets pedidos pelo roteiro e grava o caminho de volta no roteiro.json.
 *
 *   npm run assets -- <projeto>                 # gera o que falta
 *   npm run assets -- <projeto> --apenas c07-caixa-leite
 *   npm run assets -- <projeto> --refazer       # gera tudo de novo
 *   npm run assets -- <projeto> --simular       # só mostra o que faria (sem gastar nada)
 */
import {argumentos, carregarEnv, lerRoteiro, salvarRoteiro} from '../nucleo/comum.mjs';
import {assetsPendentes, gerarAsset, montarPrompt} from '../nucleo/assets.mjs';

carregarEnv();
const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
const {arq, roteiro} = lerRoteiro(projeto);
const pendentes = assetsPendentes(roteiro, {apenas: args.apenas, refazer: args.refazer});

if (pendentes.length === 0) {
  console.log('✔ Nenhum asset pendente.');
  process.exit(0);
}
let falhas = 0;
for (const item of pendentes) {
  if (args.simular) {
    console.log(`• ${item.asset.id} [${item.asset.fonte}] ${item.asset.fonte === 'gemini' ? montarPrompt(item) : item.asset.busca}`);
    continue;
  }
  try {
    await gerarAsset(projeto, item);
    salvarRoteiro(arq, roteiro); // salva a cada asset: se cair no meio, não perde o que já gerou
    console.log(`✔ ${item.asset.id} → ${item.asset.arquivo}`);
  } catch (e) {
    falhas++;
    console.error(`✘ ${item.asset.id}: ${e.message}`);
  }
}
process.exit(falhas ? 1 : 0);
