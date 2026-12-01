/**
 * Servidor da plataforma Engrenagem Studio (API + interface).
 * Usado pelo `npm run app` (desenvolvimento, interface via Vite) e pelo app desktop
 * (interface pré-compilada em out/web). Só aceita conexões do próprio computador.
 */
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {RAIZ, PROJETOS, carregarEnv, lerRoteiro, salvarRoteiro, listarProjetos, slugificar} from '../nucleo/comum.mjs';
import {assetsPendentes, gerarAsset, salvarUpload} from '../nucleo/assets.mjs';
import {aplicarMarcas, arquivoNarracao, sincronizarProjeto, EXTENSOES_AUDIO} from '../nucleo/sincronizacao.mjs';
import {exportarQuadro, renderizar, SAIDA} from '../nucleo/render.mjs';
import {gerarRoteiro, editarRoteiro, claudeConfigurado, promptManualNovo, promptManualEdicao, importarResposta} from '../nucleo/claude.mjs';
import {roteiro as schemaRoteiro} from '../src/schema/roteiro.ts';
import {assetsDoVisual} from '../src/assets.ts';
import {criarTarefa, tarefa, tarefas} from './tarefas.mjs';

/**
 * Sobe o servidor.
 * @param {{porta?: number, web?: string}} opcoes  porta 0 = escolhe uma livre; web = pasta da interface
 *   pré-compilada (sem ela, usa o Vite em modo de desenvolvimento)
 * @returns {Promise<{porta: number, fechar: () => Promise<void>}>}
 */
export async function iniciar({porta = Number(process.env.PORTA || 3333), web} = {}) {
  carregarEnv();
  const app = express();
  app.use(express.json({limit: '20mb'}));

  const projetoValido = (slug) => /^[a-z0-9][a-z0-9-]*$/.test(slug) && fs.existsSync(path.join(PROJETOS, slug, 'roteiro.json'));
  function exigirProjeto(req, res, next) {
    if (!projetoValido(req.params.projeto)) return res.status(404).json({erro: 'Projeto não encontrado'});
    next();
  }
  const erroJson = (res, e, status = 400) => res.status(status).json({erro: e.message ?? String(e)});

  // ───────────── Configuração ─────────────
  app.get('/api/config', (_req, res) => {
    res.json({
      claude: claudeConfigurado(),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      pexels: Boolean(process.env.PEXELS_API_KEY),
      transcricao: Boolean(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY),
    });
  });

  // ───────────── Projetos ─────────────
  app.get('/api/projetos', (_req, res) => res.json(listarProjetos()));

  app.post('/api/projetos', (req, res) => {
    const {tema, duracaoMin = 8, notas = '', modo = 'claude'} = req.body ?? {};
    const comClaude = modo === 'claude';
    if (!tema?.trim()) return erroJson(res, new Error('Informe o tema do vídeo'));
    let slug = slugificar(tema);
    for (let i = 2; fs.existsSync(path.join(PROJETOS, slug)); i++) slug = `${slugificar(tema)}-${i}`;
    const pasta = path.join(PROJETOS, slug);
    fs.mkdirSync(path.join(pasta, 'assets'), {recursive: true});

    const rascunho = {
      titulo: tema.trim(),
      projeto: slug,
      idioma: 'pt-BR',
      capitulos: [{id: 'abertura', titulo: 'Abertura'}],
      cenas: [
        {
          id: 'c01',
          capitulo: 'abertura',
          modo: 'ilustrado',
          narracao: 'Escreva aqui a primeira frase do vídeo.',
          visual: {tipo: 'lettering', texto: 'Escreva aqui a primeira frase', estilo: 'pergunta'},
          legenda: true,
        },
      ],
    };
    salvarRoteiro(path.join(pasta, 'roteiro.json'), rascunho);
    if (modo === 'manual') return res.json({slug, prompt: promptManualNovo({tema, duracaoMin: Number(duracaoMin), notas, slug})});
    if (!comClaude) return res.json({slug});
    if (!claudeConfigurado()) return erroJson(res, new Error('Defina ANTHROPIC_API_KEY no .env para o Claude escrever roteiros'));

    const t = criarTarefa('roteiro', slug, async ({log}) => {
      const {roteiro, resumo} = await gerarRoteiro({tema, duracaoMin: Number(duracaoMin), notas, slug}, {log});
      salvarRoteiro(path.join(pasta, 'roteiro.json'), roteiro);
      return {resumo};
    });
    res.json({slug, tarefa: t.id});
  });

  app.delete('/api/projetos/:projeto', exigirProjeto, (req, res) => {
    // Move para a lixeira em vez de apagar (projetos/_lixeira/)
    const lixeira = path.join(PROJETOS, '_lixeira');
    fs.mkdirSync(lixeira, {recursive: true});
    fs.renameSync(path.join(PROJETOS, req.params.projeto), path.join(lixeira, `${req.params.projeto}-${Date.now()}`));
    res.json({ok: true});
  });

  // ───────────── Roteiro ─────────────
  app.get('/api/projetos/:projeto/roteiro', exigirProjeto, (req, res) => {
    const {roteiro} = lerRoteiro(req.params.projeto);
    const out = path.join(SAIDA, `${req.params.projeto}.mp4`);
    res.json({
      roteiro,
      narracao: arquivoNarracao(req.params.projeto),
      video: fs.existsSync(out) ? {url: `/saida/${req.params.projeto}.mp4`, data: fs.statSync(out).mtimeMs} : null,
    });
  });

  app.put('/api/projetos/:projeto/roteiro', exigirProjeto, (req, res) => {
    const r = schemaRoteiro.safeParse(req.body);
    if (!r.success) {
      return res.status(422).json({erro: 'Roteiro inválido', detalhes: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)});
    }
    const {arq} = lerRoteiro(req.params.projeto);
    salvarRoteiro(arq, {...req.body, projeto: req.params.projeto});
    res.json({ok: true});
  });

  app.post('/api/projetos/:projeto/claude', exigirProjeto, (req, res) => {
    const {instrucao, cenaSelecionada} = req.body ?? {};
    if (!instrucao?.trim()) return erroJson(res, new Error('Escreva o que o Claude deve mudar'));
    if (!claudeConfigurado()) return erroJson(res, new Error('Defina ANTHROPIC_API_KEY no .env'));
    const projeto = req.params.projeto;
    const t = criarTarefa('claude', projeto, async ({log}) => {
      const {arq, roteiro} = lerRoteiro(projeto);
      const {roteiro: novo, resumo} = await editarRoteiro(roteiro, instrucao, {log, cenaSelecionada});
      salvarRoteiro(arq, novo);
      return {resumo};
    });
    res.json({tarefa: t.id});
  });

  // Modo manual: pedido pronto para colar no claude.ai, e importação da resposta
  app.post('/api/projetos/:projeto/prompt-manual', exigirProjeto, (req, res) => {
    const {roteiro} = lerRoteiro(req.params.projeto);
    const {instrucao, cenaSelecionada, tema, duracaoMin, notas} = req.body ?? {};
    if (tema) return res.json({prompt: promptManualNovo({tema, duracaoMin, notas, slug: req.params.projeto})});
    if (!instrucao?.trim()) return erroJson(res, new Error('Escreva o que o Claude deve mudar'));
    res.json({prompt: promptManualEdicao(roteiro, instrucao, cenaSelecionada)});
  });

  app.post('/api/projetos/:projeto/importar', exigirProjeto, (req, res) => {
    const {arq, roteiro} = lerRoteiro(req.params.projeto);
    const r = importarResposta(roteiro, String(req.body?.texto ?? ''));
    if (!r.ok) return res.status(422).json({erro: 'A resposta não passou na validação', detalhes: r.erro.split('\n'), correcao: r.correcao});
    salvarRoteiro(arq, r.roteiro);
    res.json({ok: true, cenas: r.roteiro.cenas.length});
  });

  // ───────────── Assets ─────────────
  app.post('/api/projetos/:projeto/assets', exigirProjeto, (req, res) => {
    const projeto = req.params.projeto;
    const {apenas, refazer = false} = req.body ?? {};
    const t = criarTarefa('assets', projeto, async ({log, progresso}) => {
      const {arq, roteiro} = lerRoteiro(projeto);
      const pendentes = assetsPendentes(roteiro, {apenas, refazer});
      if (!pendentes.length) return {resumo: 'Nenhum asset pendente.'};
      const falhas = [];
      for (const [i, item] of pendentes.entries()) {
        log(`Gerando ${item.asset.id} (${item.asset.fonte})…`);
        try {
          await gerarAsset(projeto, item);
          // Relê e atualiza só este asset: o usuário pode ter editado o roteiro enquanto gerava
          const atual = lerRoteiro(projeto).roteiro;
          aplicarAsset(atual, item.asset);
          salvarRoteiro(arq, atual);
        } catch (e) {
          falhas.push(`${item.asset.id}: ${e.message}`);
          log(`✘ ${item.asset.id}: ${e.message}`);
        }
        progresso((i + 1) / pendentes.length);
      }
      if (falhas.length === pendentes.length) throw new Error(falhas.join('\n'));
      return {resumo: `${pendentes.length - falhas.length} de ${pendentes.length} assets gerados.`, falhas};
    });
    res.json({tarefa: t.id});
  });

  /** Envio de arquivo próprio para um asset (corpo = bytes do arquivo). */
  app.post(
    '/api/projetos/:projeto/assets/:id/arquivo',
    exigirProjeto,
    express.raw({type: () => true, limit: '500mb'}),
    (req, res) => {
      try {
        const projeto = req.params.projeto;
        const nome = decodeURIComponent(req.get('x-nome-arquivo') || 'arquivo.png');
        const arquivo = salvarUpload(projeto, req.params.id.replace(/[^a-z0-9-_]/gi, ''), nome, req.body);
        const {arq, roteiro} = lerRoteiro(projeto);
        aplicarAsset(roteiro, {id: req.params.id, arquivo, credito: 'Arquivo próprio'});
        salvarRoteiro(arq, roteiro);
        res.json({arquivo});
      } catch (e) {
        erroJson(res, e);
      }
    },
  );

  function aplicarAsset(roteiro, dados) {
    for (const cena of roteiro.cenas) {
      for (const a of assetsDoVisual(cena.visual)) {
        if (a.id === dados.id) Object.assign(a, {arquivo: dados.arquivo, credito: dados.credito});
      }
    }
  }

  // ───────────── Narração ─────────────
  app.post(
    '/api/projetos/:projeto/narracao',
    exigirProjeto,
    express.raw({type: () => true, limit: '1gb'}),
    (req, res) => {
      const projeto = req.params.projeto;
      const ext = (req.get('x-extensao') || 'webm').replace(/[^a-z0-9]/gi, '').toLowerCase();
      const nome = `narracao.${ext}`;
      if (!EXTENSOES_AUDIO.test(nome)) return erroJson(res, new Error(`Formato .${ext} não suportado`));
      const pasta = path.join(PROJETOS, projeto);
      for (const f of fs.readdirSync(pasta)) if (EXTENSOES_AUDIO.test(f)) fs.rmSync(path.join(pasta, f));
      fs.writeFileSync(path.join(pasta, nome), req.body);
      fs.rmSync(path.join(pasta, 'transcricao.json'), {force: true});
      res.json({arquivo: nome});
    },
  );

  /** Sincronização por marcas (sem transcrição): {marcas: [segundos de início de cada cena], duracao} */
  app.post('/api/projetos/:projeto/marcas', exigirProjeto, (req, res) => {
    try {
      const {marcadas} = aplicarMarcas(req.params.projeto, req.body?.marcas, Number(req.body?.duracao));
      res.json({ok: true, marcadas});
    } catch (e) {
      erroJson(res, e);
    }
  });

  app.post('/api/projetos/:projeto/sincronizar', exigirProjeto, (req, res) => {
    const projeto = req.params.projeto;
    const t = criarTarefa('sincronizar', projeto, async ({log}) => {
      const {duracao} = await sincronizarProjeto(projeto, {log});
      return {resumo: `Cenas ajustadas à sua narração (${duracao.toFixed(1)} s).`};
    });
    res.json({tarefa: t.id});
  });

  // ───────────── Música de fundo ─────────────
  const EXT_MUSICA = /^(mp3|wav|m4a|ogg|flac|aac)$/;
  app.post('/api/projetos/:projeto/musica', exigirProjeto, express.raw({type: () => true, limit: '300mb'}), (req, res) => {
    try {
      const projeto = req.params.projeto;
      const ext = (req.get('x-extensao') || 'mp3').replace(/[^a-z0-9]/gi, '').toLowerCase();
      if (!EXT_MUSICA.test(ext)) throw new Error(`Formato .${ext} não suportado para música`);
      const pasta = path.join(PROJETOS, projeto);
      for (const f of fs.readdirSync(pasta)) if (/^musica\./.test(f)) fs.rmSync(path.join(pasta, f));
      const arquivo = `musica.${ext}`;
      fs.writeFileSync(path.join(pasta, arquivo), req.body);
      const {arq, roteiro} = lerRoteiro(projeto);
      roteiro.musica = {volume: 0.25, ducking: true, ...(roteiro.musica ?? {}), arquivo, credito: decodeURIComponent(req.get('x-credito') || '') || roteiro.musica?.credito};
      salvarRoteiro(arq, roteiro);
      res.json({arquivo});
    } catch (e) {
      erroJson(res, e);
    }
  });

  // ───────────── Biblioteca de mídia (arquivos do projeto) ─────────────
  const EXT_MIDIA = /\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i;
  app.get('/api/projetos/:projeto/midia', exigirProjeto, (req, res) => {
    const pasta = path.join(PROJETOS, req.params.projeto, 'assets');
    const arquivos = fs.existsSync(pasta)
      ? fs
          .readdirSync(pasta)
          .filter((f) => EXT_MIDIA.test(f))
          .map((f) => ({arquivo: `assets/${f}`, nome: f, video: /\.(mp4|webm|mov)$/i.test(f), tamanho: fs.statSync(path.join(pasta, f)).size, data: fs.statSync(path.join(pasta, f)).mtimeMs}))
          .sort((a, b) => b.data - a.data)
      : [];
    res.json(arquivos);
  });

  app.post('/api/projetos/:projeto/midia', exigirProjeto, express.raw({type: () => true, limit: '500mb'}), (req, res) => {
    try {
      const nome = decodeURIComponent(req.get('x-nome-arquivo') || 'arquivo.png');
      const base = path.basename(nome).replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'midia';
      const arquivo = salvarUpload(req.params.projeto, `biblioteca-${base}-${Date.now().toString(36)}`, nome, req.body);
      res.json({arquivo});
    } catch (e) {
      erroJson(res, e);
    }
  });

  // ───────────── Quadro em PNG (thumbnail) ─────────────
  app.post('/api/projetos/:projeto/quadro', exigirProjeto, async (req, res, next) => {
    try {
      const arq = await exportarQuadro(req.params.projeto, Number(req.body?.frame ?? 0));
      res.json({url: `/saida/${path.basename(arq)}`});
    } catch (e) {
      next(e);
    }
  });

  // ───────────── Render ─────────────
  app.post('/api/projetos/:projeto/render', exigirProjeto, (req, res) => {
    const projeto = req.params.projeto;
    const qualidade = req.body?.qualidade === 'rascunho' ? 'rascunho' : 'final';
    const t = criarTarefa('render', projeto, async ({log, progresso}) => {
      log('Preparando o render…');
      const {saida} = await renderizar(projeto, {qualidade, onProgress: progresso});
      return {resumo: 'Vídeo pronto.', url: `/saida/${path.basename(saida)}`};
    });
    res.json({tarefa: t.id});
  });

  // ───────────── Tarefas ─────────────
  app.get('/api/tarefas', (req, res) => res.json(tarefas(req.query.projeto)));
  app.get('/api/tarefas/:id', (req, res) => {
    const t = tarefa(req.params.id);
    if (!t) return res.status(404).json({erro: 'Tarefa não encontrada'});
    res.json(t);
  });

  // ───────────── Arquivos ─────────────
  // Assets e narração de cada projeto (usados pelo player de pré-visualização)
  // O render (navegador interno do Remotion, em outra porta local) lê os arquivos daqui.
  // Só origens do próprio computador; sites da internet continuam bloqueados.
  app.use('/arquivos', (req, res, next) => {
    const origem = req.get('origin');
    if (origem && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem)) res.set('Access-Control-Allow-Origin', origem);
    next();
  });
  app.use('/arquivos', express.static(PROJETOS, {dotfiles: 'deny', fallthrough: false}));
  app.use('/saida', express.static(SAIDA, {fallthrough: false}));

  // Erros nas rotas da API voltam como JSON legível (em vez de uma página de erro 500)
  app.use('/api', (err, _req, res, _next) => {
    console.error('[api]', err.message);
    res.status(500).json({erro: err.message});
  });

  // ───────────── Interface ─────────────
  if (web) {
    app.use(express.static(web));
    app.get('*', (_req, res) => res.sendFile(path.join(web, 'index.html')));
  } else {
    const {createServer} = await import('vite');
    const vite = await createServer({
      configFile: path.join(RAIZ, 'web/vite.config.ts'),
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return new Promise((resolver, rejeitar) => {
    const srv = app.listen(porta, '127.0.0.1', () => {
      const real = srv.address().port;
      // O render busca os arquivos dos projetos aqui, por HTTP (ver nucleo/render.mjs)
      process.env.ENGRENAGEM_URL_ARQUIVOS = `http://127.0.0.1:${real}/arquivos`;
      resolver({porta: real, fechar: () => new Promise((r) => srv.close(() => r()))});
    });
    srv.on('error', rejeitar);
  });
}

/** Chaves que faltam no .env (para avisar no terminal). */
export function chavesFaltando() {
  return [
    !claudeConfigurado() && 'ANTHROPIC_API_KEY (Claude escreve roteiros)',
    !process.env.GEMINI_API_KEY && 'GEMINI_API_KEY (ilustrações)',
    !process.env.PEXELS_API_KEY && 'PEXELS_API_KEY (fotos e vídeos reais)',
    !(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY) && 'GROQ_API_KEY (sincronizar narração)',
  ].filter(Boolean);
}
