import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetsDoVisual} from '../src/assets.ts';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Onde ficam os projetos. No app desktop: Documentos\Engrenagem Studio\projetos. */
export const PROJETOS = process.env.ENGRENAGEM_PROJETOS || path.join(RAIZ, 'projetos');

/** Lê o .env (da raiz, ou da pasta de dados do app desktop) sem dependências externas. */
export function carregarEnv() {
  const arq = process.env.ENGRENAGEM_ENV || path.join(RAIZ, '.env');
  if (!fs.existsSync(arq)) return;
  for (const linha of fs.readFileSync(arq, 'utf8').split('\n')) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export function lerRoteiro(projeto) {
  const arq = path.join(PROJETOS, projeto, 'roteiro.json');
  if (!fs.existsSync(arq)) throw new Error(`Não achei ${path.relative(RAIZ, arq)}`);
  const texto = fs.readFileSync(arq, 'utf8');
  const rel = path.relative(RAIZ, arq).replace(/\\/g, '/');
  if (/^(<{7}|={7}|>{7})( |$)/m.test(texto)) {
    throw new Error(
      `Conflito do git em ${rel}: o "git pull" juntou a sua versão com a nova e marcou os trechos em conflito ` +
        `(<<<<<<< / >>>>>>>). Para ficar com a versão nova: git checkout --theirs ${rel} && git add ${rel}. ` +
        `Para ficar com a sua: git checkout --ours ${rel} && git add ${rel}. Depois: git commit -m "resolve conflito".`,
    );
  }
  try {
    return {arq, roteiro: JSON.parse(texto)};
  } catch (e) {
    throw new Error(`${rel} não é um JSON válido (${e.message}). Se você editou o arquivo à mão, confira vírgulas e aspas.`);
  }
}

export function salvarRoteiro(arq, roteiro) {
  fs.writeFileSync(arq, JSON.stringify(roteiro, null, 2) + '\n');
}

/** Todos os assets citados no roteiro (em qualquer lugar do visual: asset, objeto, imagem, fundo…). */
export function listarAssets(roteiro) {
  return roteiro.cenas.flatMap((cena) =>
    assetsDoVisual(cena.visual).map((asset) => ({cena, asset, modo: cena.modo, tipo: cena.visual.tipo})),
  );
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

/** Lista os projetos (pastas em projetos/ com roteiro.json), mais recentes primeiro. */
export function listarProjetos() {
  if (!fs.existsSync(PROJETOS)) return [];
  return fs
    .readdirSync(PROJETOS, {withFileTypes: true})
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .map((d) => {
      const arq = path.join(PROJETOS, d.name, 'roteiro.json');
      if (!fs.existsSync(arq)) return null;
      try {
        const r = JSON.parse(fs.readFileSync(arq, 'utf8'));
        return {slug: d.name, titulo: r.titulo ?? d.name, cenas: r.cenas?.length ?? 0, atualizado: fs.statSync(arq).mtimeMs};
      } catch {
        return {slug: d.name, titulo: d.name, cenas: 0, atualizado: 0, erro: true};
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.atualizado - a.atualizado);
}

/** Converte um título em slug de pasta: "Por que o leite…" → "por-que-o-leite". */
export function slugificar(texto) {
  return (
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'video'
  );
}
