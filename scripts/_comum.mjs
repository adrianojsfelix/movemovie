import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJETOS = path.join(RAIZ, 'projetos');

/** Lê o .env da raiz (sem dependências externas). */
export function carregarEnv() {
  const arq = path.join(RAIZ, '.env');
  if (!fs.existsSync(arq)) return;
  for (const linha of fs.readFileSync(arq, 'utf8').split('\n')) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export function lerRoteiro(projeto) {
  const arq = path.join(PROJETOS, projeto, 'roteiro.json');
  if (!fs.existsSync(arq)) throw new Error(`Não achei ${path.relative(RAIZ, arq)}`);
  return {arq, roteiro: JSON.parse(fs.readFileSync(arq, 'utf8'))};
}

export function salvarRoteiro(arq, roteiro) {
  fs.writeFileSync(arq, JSON.stringify(roteiro, null, 2) + '\n');
}

/** Todos os assets citados no roteiro (visual.asset, visual.objeto, visual.imagem). */
export function listarAssets(roteiro) {
  const lista = [];
  for (const cena of roteiro.cenas) {
    for (const chave of ['asset', 'objeto', 'imagem']) {
      const a = cena.visual?.[chave];
      if (a && typeof a === 'object') lista.push({cena, asset: a, modo: cena.modo, tipo: cena.visual.tipo});
    }
  }
  return lista;
}

/** Navegador para renderizar: usa o do sistema se existir (ambientes sem acesso ao download do Remotion). */
export function navegador() {
  if (process.env.REMOTION_BROWSER) return process.env.REMOTION_BROWSER;
  const candidatos = ['/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'];
  return candidatos.find((c) => fs.existsSync(c)) ?? null;
}

export function argumentos() {
  const args = {_: []};
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (v[i].startsWith('--')) {
      const k = v[i].slice(2);
      const prox = v[i + 1];
      if (prox && !prox.startsWith('--')) {
        args[k] = prox;
        i++;
      } else args[k] = true;
    } else args._.push(v[i]);
  }
  return args;
}
