#!/usr/bin/env node
/**
 * Plataforma Engrenagem Studio em modo de desenvolvimento.
 *
 *   npm run app   →   http://localhost:3333
 */
import {chavesFaltando, iniciar} from './app.mjs';

const {porta} = await iniciar();
console.log(`\n  Engrenagem Studio rodando em  http://localhost:${porta}\n`);
const faltando = chavesFaltando();
if (faltando.length) console.log(`  Chaves ainda não configuradas no .env (opcionais):\n   - ${faltando.join('\n   - ')}\n`);
