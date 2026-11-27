#!/usr/bin/env node
/**
 * Sincroniza o roteiro com a SUA narração gravada.
 *
 * 1. Coloque o áudio em projetos/<projeto>/narracao.(wav|mp3|m4a|webm|ogg)
 * 2. npm run sincronizar -- <projeto>
 *
 * Opções:
 *   --transcricao arquivo.json   reaproveita uma transcrição já feita (não chama a API)
 */
import path from 'node:path';
import {argumentos, carregarEnv} from '../nucleo/comum.mjs';
import {sincronizarProjeto} from '../nucleo/sincronizacao.mjs';

carregarEnv();
const args = argumentos();
const projeto = args._[0] ?? 'exemplo';
const {roteiro, duracao} = await sincronizarProjeto(projeto, {
  transcricao: args.transcricao ? path.resolve(args.transcricao) : undefined,
  log: (m) => console.log(`▶ ${m}`),
});
for (const c of roteiro.cenas) {
  console.log(`${c.id.padEnd(6)} ${c.tempo.inicio.toFixed(2).padStart(7)}s → ${c.tempo.fim.toFixed(2).padStart(7)}s  ${c.palavras.length} palavras`);
}
console.log(`✔ Roteiro sincronizado com a narração (${duracao.toFixed(1)} s).`);
