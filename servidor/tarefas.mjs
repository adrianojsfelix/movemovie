/**
 * Tarefas longas (roteiro com Claude, geração de assets, sincronização, render) rodam em segundo
 * plano; a interface acompanha o progresso consultando /api/tarefas/:id.
 */
import {randomUUID} from 'node:crypto';

const lista = new Map();
const MAX_LOG = 200;

/**
 * @param {string} tipo
 * @param {string} projeto
 * @param {(ctx: {log: (m: string) => void, progresso: (p: number) => void}) => Promise<object>} executar
 */
export function criarTarefa(tipo, projeto, executar) {
  const t = {id: randomUUID(), tipo, projeto, estado: 'rodando', progresso: null, log: [], resultado: null, erro: null, inicio: Date.now(), fim: null};
  lista.set(t.id, t);
  const ctx = {
    log: (m) => {
      t.log.push({t: Date.now(), m});
      if (t.log.length > MAX_LOG) t.log.shift();
    },
    progresso: (p) => {
      t.progresso = Math.max(0, Math.min(1, p));
    },
  };
  executar(ctx)
    .then((r) => {
      t.estado = 'concluida';
      t.resultado = r ?? {};
      t.progresso = 1;
    })
    .catch((e) => {
      t.estado = 'erro';
      t.erro = e?.message ?? String(e);
      console.error(`[${tipo}:${projeto}]`, e);
    })
    .finally(() => {
      t.fim = Date.now();
    });
  return t;
}

export const tarefa = (id) => lista.get(id) ?? null;

export const tarefas = (projeto) =>
  [...lista.values()].filter((t) => !projeto || t.projeto === projeto).sort((a, b) => b.inicio - a.inicio).slice(0, 30);
