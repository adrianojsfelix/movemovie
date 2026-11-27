/**
 * Claude escrevendo e editando roteiros dentro da plataforma.
 *
 * O prompt de sistema é montado a partir da skill de roteiro (.claude/skills/roteiro/SKILL.md)
 * e do schema (src/schema/roteiro.ts): a mesma fonte da verdade usada no Claude Code.
 * Claude pode pesquisar na web (fatos e manchetes reais) antes de escrever.
 */
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import {RAIZ} from './comum.mjs';
import {roteiro as schemaRoteiro} from '../src/schema/roteiro.ts';

const MODELO = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
const MAX_REPAROS = 2;
const MAX_CONTINUACOES = 6;

function promptSistema() {
  const skill = fs
    .readFileSync(path.join(RAIZ, '.claude/skills/roteiro/SKILL.md'), 'utf8')
    .replace(/^---[\s\S]*?---\s*/, '');
  const schema = fs.readFileSync(path.join(RAIZ, 'src/schema/roteiro.ts'), 'utf8');
  return `Você é o roteirista do canal de YouTube Engrenagem e trabalha dentro da plataforma de produção do canal.

${skill}

## Contexto da plataforma
- Você não roda comandos: a plataforma valida o roteiro, gera storyboard e assets. Ignore as instruções da skill sobre rodar npm.
- Use a ferramenta de busca na web para checar fatos, números e manchetes. Só use dados que encontrou, com o link em metadados.fontes.
- Responda com uma frase curta sobre o que fez e, em seguida, o roteiro COMPLETO em um único bloco \`\`\`json.
- Nunca inclua os campos "tempo" e "palavras" (a plataforma preenche a partir da narração).

## Schema do roteiro (TypeScript + zod)
\`\`\`ts
${schema}
\`\`\``;
}

let cliente = null;
const claude = () => (cliente ??= new Anthropic());

/**
 * Conversa com o Claude até ele devolver um roteiro válido.
 * Trata pausas da busca na web (pause_turn), recusas e JSON inválido (pede correção).
 */
async function conversar(mensagemInicial, {log, slug, buscas}) {
  const sistema = promptSistema();
  const messages = [{role: 'user', content: mensagemInicial}];
  let reparos = 0;

  for (let rodada = 0; rodada < MAX_CONTINUACOES + MAX_REPAROS; rodada++) {
    const stream = claude().beta.messages.stream({
      model: MODELO,
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: {type: 'adaptive'},
      output_config: {effort: 'high'},
      system: [{type: 'text', text: sistema, cache_control: {type: 'ephemeral'}}],
      tools: [{type: 'web_search_20260209', name: 'web_search', max_uses: buscas}],
      messages,
    });
    let escritos = 0;
    stream.on('contentBlock', (bloco) => {
      if (bloco.type === 'server_tool_use' && bloco.name === 'web_search') log(`Pesquisando: “${bloco.input?.query ?? ''}”`);
    });
    stream.on('text', (delta) => {
      const antes = Math.floor(escritos / 2000);
      escritos += delta.length;
      if (Math.floor(escritos / 2000) > antes) log(`Escrevendo roteiro… (${Math.round(escritos / 1000)} mil caracteres)`);
    });
    const resposta = await stream.finalMessage();
    messages.push({role: 'assistant', content: resposta.content});

    if (resposta.stop_reason === 'refusal') {
      throw new Error(`O Claude recusou o pedido (${resposta.stop_details?.category ?? 'sem categoria'}).`);
    }
    if (resposta.stop_reason === 'pause_turn') {
      log('Continuando a pesquisa…');
      continue; // o servidor pausou uma busca longa: reenvia para continuar
    }
    if (resposta.stop_reason === 'max_tokens') throw new Error('Roteiro longo demais para uma resposta. Peça um vídeo mais curto.');

    const texto = resposta.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('');
    const resultado = extrairRoteiro(texto, slug);
    if (resultado.ok) {
      const resumo = texto.split('```')[0].trim();
      return {roteiro: resultado.roteiro, resumo};
    }
    if (++reparos > MAX_REPAROS) throw new Error(`O roteiro gerado não passou na validação: ${resultado.erro}`);
    log('Corrigindo o formato do roteiro…');
    messages.push({
      role: 'user',
      content: `O roteiro não passou na validação da plataforma:\n${resultado.erro}\n\nCorrija e devolva o roteiro COMPLETO em um único bloco \`\`\`json.`,
    });
  }
  throw new Error('O Claude não terminou o roteiro.');
}

function extrairRoteiro(texto, slug) {
  const blocos = [...texto.matchAll(/```json\s*([\s\S]*?)```/g)];
  const bruto = blocos.at(-1)?.[1] ?? texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1);
  let json;
  try {
    json = JSON.parse(bruto);
  } catch (e) {
    return {ok: false, erro: `JSON inválido (${e.message})`};
  }
  json.projeto = slug;
  const r = schemaRoteiro.safeParse(json);
  if (!r.success) {
    return {ok: false, erro: r.error.issues.slice(0, 15).map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n')};
  }
  return {ok: true, roteiro: json};
}

/** Escreve um roteiro novo a partir de um tema. */
export async function gerarRoteiro({tema, duracaoMin = 8, notas = '', slug}, {log = () => {}} = {}) {
  log('Claude está pesquisando o tema…');
  const pedido = `Escreva o roteiro de um vídeo novo.

Tema: ${tema}
Duração alvo: ${duracaoMin} minutos (~${Math.round(duracaoMin * 150)} palavras de narração)
Slug do projeto: ${slug}
${notas ? `Notas do criador: ${notas}` : ''}

Pesquise primeiro, depois escreva o roteiro completo seguindo a skill.`;
  return conversar(pedido, {log, slug, buscas: 8});
}

/** Aplica uma instrução do usuário a um roteiro existente, preservando a sincronização das cenas intactas. */
export async function editarRoteiro(roteiro, instrucao, {log = () => {}, cenaSelecionada} = {}) {
  // Tira os dados de sincronização (grandes e irrelevantes para o Claude) e os devolve depois.
  const sinc = new Map(roteiro.cenas.map((c) => [c.id, {tempo: c.tempo, palavras: c.palavras, narracao: c.narracao}]));
  const enxuto = {...roteiro, cenas: roteiro.cenas.map(({tempo, palavras, ...c}) => c)};
  log('Claude está editando o roteiro…');
  const pedido = `Roteiro atual:
\`\`\`json
${JSON.stringify(enxuto, null, 1)}
\`\`\`
${cenaSelecionada ? `\nCena selecionada no editor: ${cenaSelecionada}\n` : ''}
Pedido do criador: ${instrucao}

Mantenha os ids das cenas que não mudarem. Devolva o roteiro completo.`;
  const {roteiro: novo, resumo} = await conversar(pedido, {log, slug: roteiro.projeto, buscas: 3});

  for (const c of novo.cenas) {
    const antigo = sinc.get(c.id);
    if (antigo?.tempo && antigo.narracao === c.narracao) {
      c.tempo = antigo.tempo;
      c.palavras = antigo.palavras;
    }
  }
  if (roteiro.narracao) novo.narracao = roteiro.narracao;
  if (roteiro.musica) novo.musica = roteiro.musica;
  return {roteiro: novo, resumo};
}

export const claudeConfigurado = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
