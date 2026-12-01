import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Player, type PlayerRef} from '@remotion/player';
import {Video} from '../../src/Video';
import {roteiro as schemaRoteiro, type Cena, type Roteiro} from '../../src/schema/roteiro';
import {temporizar} from '../../src/tempo';
import {acompanhar, api, type Config, type DadosProjeto, type Tarefa} from '../api';
import {estatisticas, mmss} from '../modelos';
import {useAvisar} from './avisos';
import {ListaCenas} from './ListaCenas';
import {Inspetor} from './Inspetor';
import {Timeline} from './Timeline';
import {Gravador} from './Gravador';
import {RenderModal} from './RenderModal';
import {Publicar} from './Publicar';
import {Modal, Progresso} from './Modal';
import {ClaudeManual} from './ClaudeManual';
import {BibliotecaMidia} from './BibliotecaMidia';
import {MusicaModal} from './MusicaModal';
import {dividirNoQuadro, moverCorte, reordenar, usarMidiaNaCena} from '../edicao';
import {duplicarCena} from '../modelos';
import {CentralAssets} from './CentralAssets';

type EstadoSalvar = 'salvo' | 'pendente' | 'salvando' | 'invalido' | 'erro';
const NOMES_TAREFA: Record<Tarefa['tipo'], string> = {
  roteiro: 'Claude escrevendo o roteiro',
  claude: 'Claude editando',
  assets: 'Gerando assets',
  sincronizar: 'Sincronizando narração',
  render: 'Renderizando',
};

export const Editor: React.FC<{
  slug: string;
  config: Config | null;
  tarefaInicial: string | null;
  promptInicial: string | null;
  onMudouLista: () => void;
  onApagado: () => void;
}> = ({slug, config, tarefaInicial, promptInicial, onMudouLista, onApagado}) => {
  const avisar = useAvisar();
  const [dados, setDados] = useState<DadosProjeto | null>(null);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [salvar, setSalvar] = useState<EstadoSalvar>('salvo');
  const [errosValidacao, setErrosValidacao] = useState<string[]>([]);
  const [tarefas, setTarefas] = useState<Partial<Record<Tarefa['tipo'], Tarefa>>>({});
  const [frame, setFrame] = useState(0);
  const [modal, setModal] = useState<null | 'gravar' | 'marcar' | 'render' | 'publicar' | 'log' | 'assets' | 'musica' | 'atalhos'>(null);
  const [aba, setAba] = useState<'cenas' | 'midia'>('cenas');
  const [versaoMidia, setVersaoMidia] = useState(0);
  /** Ações chamadas pelos atalhos de teclado (atualizadas a cada render). */
  const acoes = useRef<Record<string, () => void>>({});
  const [manual, setManual] = useState<{titulo: string; prompt: string} | null>(
    promptInicial ? {titulo: 'Escrever o roteiro no claude.ai', prompt: promptInicial} : null,
  );
  const [pedido, setPedido] = useState('');
  const playerRef = useRef<PlayerRef>(null);
  const timerSalvar = useRef<ReturnType<typeof setTimeout>>();
  const pendente = useRef<Roteiro | null>(null);

  const roteiro = dados?.roteiro ?? null;

  // ───────── Carregar ─────────
  // ───────── Histórico (Ctrl+Z / Ctrl+Shift+Z) ─────────
  const passado = useRef<Roteiro[]>([]);
  const futuro = useRef<Roteiro[]>([]);
  const ultimaEdicao = useRef(0);
  const [, setVersaoHistorico] = useState(0);
  const LIMITE_HISTORICO = 100;
  /** Guarda o estado atual antes de uma mudança. Digitação seguida (< 0,8 s) vira um passo só. */
  const lembrar = (atual: Roteiro, agrupar: boolean) => {
    const agora = Date.now();
    if (!agrupar || agora - ultimaEdicao.current > 800) {
      passado.current.push(atual);
      if (passado.current.length > LIMITE_HISTORICO) passado.current.shift();
      futuro.current = [];
      setVersaoHistorico((v) => v + 1);
    }
    ultimaEdicao.current = agrupar ? agora : 0;
  };

  const carregar = useCallback(async (opcoes: {historico?: boolean} = {}) => {
    try {
      const d = await api.projeto(slug);
      // Aplica os valores padrão do schema (ex.: legenda = true) para o editor e o player
      const normalizado = schemaRoteiro.safeParse(d.roteiro);
      if (normalizado.success) d.roteiro = normalizado.data;
      // Mudanças vindas do servidor (Claude, importação, assets) também podem ser desfeitas
      setDados((antes) => {
        if (opcoes.historico && antes && JSON.stringify(antes.roteiro) !== JSON.stringify(d.roteiro)) lembrar(antes.roteiro, false);
        return d;
      });
      setSelecionada((s) => (s && d.roteiro.cenas.some((c) => c.id === s) ? s : d.roteiro.cenas[0]?.id ?? null));
    } catch (e) {
      avisar((e as Error).message, true);
    }
  }, [slug, avisar]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  // ───────── Salvar (automático, com validação) ─────────
  const gravar = useCallback(async () => {
    const r = pendente.current;
    if (!r) return;
    pendente.current = null;
    setSalvar('salvando');
    try {
      await api.salvarRoteiro(slug, r);
      setSalvar(pendente.current ? 'pendente' : 'salvo');
      onMudouLista();
    } catch (e) {
      setSalvar('erro');
      avisar(`Não consegui salvar: ${(e as Error).message}`, true);
    }
  }, [slug, avisar, onMudouLista]);

  /** Valida e agenda o salvamento de uma versão do roteiro. */
  const aplicar = useCallback(
    (novo: Roteiro) => {
      const v = schemaRoteiro.safeParse(novo);
      clearTimeout(timerSalvar.current);
      if (!v.success) {
        setErrosValidacao(v.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        setSalvar('invalido');
        pendente.current = null;
      } else {
        setErrosValidacao([]);
        pendente.current = novo;
        setSalvar('pendente');
        timerSalvar.current = setTimeout(gravar, 600);
      }
    },
    [gravar],
  );

  const desfazer = useCallback(() => {
    setDados((d) => {
      const anterior = passado.current.pop();
      if (!d || !anterior) return d;
      futuro.current.push(d.roteiro);
      ultimaEdicao.current = 0;
      aplicar(anterior);
      setVersaoHistorico((v) => v + 1);
      return {...d, roteiro: anterior};
    });
  }, [aplicar]);

  const refazer = useCallback(() => {
    setDados((d) => {
      const proximo = futuro.current.pop();
      if (!d || !proximo) return d;
      passado.current.push(d.roteiro);
      ultimaEdicao.current = 0;
      aplicar(proximo);
      setVersaoHistorico((v) => v + 1);
      return {...d, roteiro: proximo};
    });
  }, [aplicar]);

  // Ctrl+Z desfaz, Ctrl+Shift+Z / Ctrl+Y refaz. Dentro de um campo de texto, vale o desfazer do próprio campo.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const alvo = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA'].includes(alvo.tagName) || alvo.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        desfazer();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        refazer();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [desfazer, refazer]);

  const atualizarRoteiro = useCallback(
    (mudar: (r: Roteiro) => Roteiro, {agrupar = true}: {agrupar?: boolean} = {}) => {
      setDados((d) => {
        if (!d) return d;
        const novo = mudar(d.roteiro);
        if (novo === d.roteiro) return d;
        lembrar(d.roteiro, agrupar);
        aplicar(novo);
        return {...d, roteiro: novo};
      });
    },
    [aplicar],
  );

  const atualizarCena = useCallback(
    (id: string, mudar: (c: Cena) => Cena) => atualizarRoteiro((r) => ({...r, cenas: r.cenas.map((c) => (c.id === id ? mudar(c) : c))})),
    [atualizarRoteiro],
  );

  /** Garante que o servidor tem a versão atual antes de uma tarefa ler o roteiro. */
  const descarregar = useCallback(async () => {
    clearTimeout(timerSalvar.current);
    await gravar();
  }, [gravar]);

  // ───────── Tarefas em segundo plano ─────────
  const seguirTarefa = useCallback(
    async (id: string) => {
      const final = await acompanhar(id, (t) => setTarefas((m) => ({...m, [t.tipo]: t})));
      if (final.estado === 'erro') avisar(`${NOMES_TAREFA[final.tipo]}: ${final.erro}`, true);
      else if (final.resultado?.resumo) avisar(final.resultado.resumo);
      if (final.tipo !== 'render') await carregar({historico: true});
      else setDados((d) => (d && final.resultado?.url ? {...d, video: {url: final.resultado.url, data: Date.now()}} : d));
      onMudouLista();
      setTimeout(() => setTarefas((m) => (m[final.tipo]?.id === final.id ? {...m, [final.tipo]: undefined} : m)), 4000);
      return final;
    },
    [avisar, carregar, onMudouLista],
  );

  const iniciar = useCallback(
    async (fn: () => Promise<{tarefa: string}>) => {
      try {
        await descarregar();
        const {tarefa} = await fn();
        return seguirTarefa(tarefa);
      } catch (e) {
        avisar((e as Error).message, true);
        return null;
      }
    },
    [descarregar, seguirTarefa, avisar],
  );

  useEffect(() => {
    if (tarefaInicial) {
      seguirTarefa(tarefaInicial);
      setModal('log');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ───────── Player ─────────
  const tempo = useMemo(() => (roteiro ? temporizar(roteiro, 30) : null), [roteiro]);
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    const ouvir = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    p.addEventListener('frameupdate', ouvir);
    p.addEventListener('seeked', ouvir);
    return () => {
      p.removeEventListener('frameupdate', ouvir);
      p.removeEventListener('seeked', ouvir);
    };
  }, [tempo !== null]);

  const irPara = (id: string) => {
    setSelecionada(id);
    const c = tempo?.cenas.find((x) => x.id === id);
    if (c) playerRef.current?.seekTo(c.inicioFrame + Math.min(c.duracaoFrames - 1, 20));
  };

  // Atalhos de editor de vídeo (fora de campos de texto)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.isContentEditable) return;
      if (document.querySelector('.fundo-modal') && e.key !== 'Escape') return;
      const a = acoes.current;
      const ctrl = e.ctrlKey || e.metaKey;
      const mapa: Record<string, (() => void) | undefined> = {
        ' ': a.tocar,
        k: a.tocar,
        j: a.voltar5,
        l: a.avancar5,
        ArrowLeft: e.shiftKey ? a.voltar1s : a.voltarQuadro,
        ArrowRight: e.shiftKey ? a.avancar1s : a.avancarQuadro,
        ArrowUp: a.cenaAnterior,
        ArrowDown: a.proximaCena,
        Home: a.inicio,
        End: a.fim,
        s: ctrl ? undefined : a.dividir,
        Delete: a.apagar,
        Backspace: a.apagar,
        d: ctrl ? a.duplicar : undefined,
        '?': a.atalhos,
      };
      const f = mapa[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? (e.key === '?' ? a.atalhos : undefined);
      if (f) {
        e.preventDefault();
        f();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  if (!roteiro || !tempo || !dados) return <div className="vazio">Carregando…</div>;

  const est = estatisticas(roteiro);
  const cena = roteiro.cenas.find((c) => c.id === selecionada) ?? null;
  const tRoteiro = tarefas.roteiro?.estado === 'rodando' ? tarefas.roteiro : null;
  const tClaude = tarefas.claude?.estado === 'rodando' ? tarefas.claude : null;
  const rodando = (tipo: Tarefa['tipo']) => tarefas[tipo]?.estado === 'rodando';

  const irQuadro = (f: number) => playerRef.current?.seekTo(Math.max(0, Math.min(tempo.totalFrames - 1, Math.round(f))));
  const quadroAtual = () => playerRef.current?.getCurrentFrame() ?? frame;
  const idxSel = roteiro.cenas.findIndex((c) => c.id === selecionada);
  const dividir = () => {
    const r = dividirNoQuadro(roteiro, tempo.cenas, quadroAtual());
    if (!r) return avisar('Posicione a agulha no meio de uma fala para dividir a cena.', true);
    atualizarRoteiro(() => r.roteiro, {agrupar: false});
    setSelecionada(r.novaId);
    avisar('Cena dividida na agulha.');
  };
  const apagarSelecionada = () => {
    if (idxSel < 0 || roteiro.cenas.length <= 1) return;
    const prox = roteiro.cenas[idxSel + 1] ?? roteiro.cenas[idxSel - 1];
    atualizarRoteiro((r) => ({...r, cenas: r.cenas.filter((c) => c.id !== selecionada)}), {agrupar: false});
    setSelecionada(prox.id);
  };
  const duplicarSelecionada = () => {
    if (idxSel < 0) return;
    const copia = duplicarCena(roteiro, roteiro.cenas[idxSel]);
    atualizarRoteiro((r) => {
      const cenas = [...r.cenas];
      cenas.splice(idxSel + 1, 0, copia);
      return {...r, cenas};
    }, {agrupar: false});
    setSelecionada(copia.id);
  };
  const usarMidia = (id: string, arquivo: string) => {
    atualizarCena(id, (c) => usarMidiaNaCena(c, arquivo));
    avisar(`Mídia aplicada na cena ${id}.`);
  };
  acoes.current = {
    tocar: () => playerRef.current?.toggle(),
    voltar5: () => irQuadro(quadroAtual() - 150),
    avancar5: () => irQuadro(quadroAtual() + 150),
    voltarQuadro: () => irQuadro(quadroAtual() - 1),
    avancarQuadro: () => irQuadro(quadroAtual() + 1),
    voltar1s: () => irQuadro(quadroAtual() - 30),
    avancar1s: () => irQuadro(quadroAtual() + 30),
    cenaAnterior: () => idxSel > 0 && irPara(roteiro.cenas[idxSel - 1].id),
    proximaCena: () => idxSel < roteiro.cenas.length - 1 && irPara(roteiro.cenas[idxSel + 1].id),
    inicio: () => irQuadro(0),
    fim: () => irQuadro(tempo.totalFrames - 1),
    dividir,
    apagar: apagarSelecionada,
    duplicar: duplicarSelecionada,
    atalhos: () => setModal('atalhos'),
  };

  const textoSalvar: Record<EstadoSalvar, string> = {
    salvo: 'Salvo',
    pendente: 'Alterações…',
    salvando: 'Salvando…',
    invalido: 'Não salvo: corrija os campos',
    erro: 'Erro ao salvar',
  };

  const apiClaude = Boolean(config?.claude);
  const pedirClaude = async () => {
    const texto = pedido.trim();
    if (!texto) return;
    if (!apiClaude) {
      // Sem chave: monta o pedido para colar no claude.ai
      try {
        await descarregar();
        const {prompt} = await api.promptManual(slug, texto, selecionada ?? undefined);
        setManual({titulo: 'Pedir ao Claude (claude.ai)', prompt});
        setPedido('');
      } catch (e) {
        avisar((e as Error).message, true);
      }
      return;
    }
    setPedido('');
    await iniciar(() => api.pedirClaude(slug, texto, selecionada ?? undefined));
  };
  const geracaoAutomatica = Boolean(config?.gemini || config?.pexels);

  return (
    <div className="editor">
      <header className="topo">
        <h1 title={roteiro.titulo}>{roteiro.titulo}</h1>
        <div className="linha" style={{gap: 2}}>
          <button className="btn fantasma pequeno" onClick={desfazer} disabled={!passado.current.length} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
            ↶
          </button>
          <button className="btn fantasma pequeno" onClick={refazer} disabled={!futuro.current.length} title="Refazer (Ctrl+Shift+Z ou Ctrl+Y)" aria-label="Refazer">
            ↷
          </button>
        </div>
        <span className={`salvo ${salvar === 'invalido' || salvar === 'erro' ? 'erro' : ''}`}>{textoSalvar[salvar]}</span>
        <button className="btn fantasma pequeno" onClick={() => setModal('atalhos')} title="Atalhos de teclado (?)" aria-label="Atalhos de teclado">
          ⌨
        </button>
        <div className="etapas">
          <span className="etapa" title="Duração estimada (ou real, depois de sincronizar)">
            <span className="ponto ok" />
            <span className="rotulo">Roteiro</span> {roteiro.cenas.length} cenas · {mmss(est.segundos)}
          </span>
          <button
            className={`etapa ${rodando('assets') ? 'rodando' : ''}`}
            title={geracaoAutomatica ? 'Gerar no Gemini / buscar no Pexels todos os assets pendentes' : 'Lista de imagens: copiar prompts e enviar arquivos'}
            disabled={rodando('assets')}
            onClick={() => (geracaoAutomatica ? iniciar(() => api.gerarAssets(slug)) : setModal('assets'))}
          >
            <span className={`ponto ${est.assetsProntos === est.assetsTotal ? 'ok' : 'meio'}`} />
            <span className="rotulo">Assets</span> {est.assetsProntos}/{est.assetsTotal}
            {rodando('assets') && tarefas.assets?.progresso != null ? ` · ${Math.round(tarefas.assets.progresso * 100)}%` : ''}
          </button>
          <button className="etapa" onClick={() => setModal('gravar')} title="Gravar a narração com teleprompter">
            <span className={`ponto ${dados.narracao ? 'ok' : ''}`} />
            <span className="rotulo">Narração</span> {dados.narracao ? 'gravada' : 'gravar'}
          </button>
          <button
            className={`etapa ${rodando('sincronizar') ? 'rodando' : ''}`}
            disabled={!dados.narracao || rodando('sincronizar')}
            onClick={() => (config?.transcricao ? iniciar(() => api.sincronizar(slug)) : setModal('marcar'))}
            title={config?.transcricao ? 'Ajustar cada cena ao tempo da sua narração' : 'Marcar onde cada cena começa ouvindo a narração'}
          >
            <span className={`ponto ${est.sincronizado ? 'ok' : ''}`} />
            <span className="rotulo">Sincronia</span> {est.sincronizado ? 'ok' : 'pendente'}
          </button>
          <button className={`etapa ${rodando('render') ? 'rodando' : ''}`} onClick={() => setModal('render')}>
            <span className={`ponto ${dados.video ? 'ok' : ''}`} />
            <span className="rotulo">Render</span>
            {rodando('render') ? ` ${Math.round((tarefas.render?.progresso ?? 0) * 100)}%` : ''}
          </button>
          <button className="etapa" onClick={() => setModal('musica')} title="Música de fundo">
            <span className={`ponto ${roteiro.musica ? 'ok' : ''}`} />
            <span className="rotulo">Música</span> {roteiro.musica ? '♫' : ''}
          </button>
          <button className="etapa" onClick={() => setModal('publicar')}>
            <span className={`ponto ${roteiro.metadados?.titulos_youtube?.length ? 'ok' : ''}`} />
            <span className="rotulo">Publicar</span>
          </button>
        </div>
      </header>

      <div className="meio">
        <section className="painel" aria-label="Cenas e mídia">
          <div className="abas">
            <button className={aba === 'cenas' ? 'ativa' : ''} onClick={() => setAba('cenas')}>
              Cenas
            </button>
            <button className={aba === 'midia' ? 'ativa' : ''} onClick={() => setAba('midia')}>
              Mídia
            </button>
          </div>
          {aba === 'midia' ? (
            <BibliotecaMidia slug={slug} cenaSelecionada={selecionada} versao={versaoMidia} onUsar={(arq) => selecionada && usarMidia(selecionada, arq)} />
          ) : (
          <ListaCenas
            roteiro={roteiro}
            selecionada={selecionada}
            onSelecionar={irPara}
            onMudar={(mudar) => atualizarRoteiro(mudar, {agrupar: false})}
            onApagarProjeto={async () => {
              if (!confirm(`Mover "${roteiro.titulo}" para a lixeira (projetos/_lixeira)?`)) return;
              await api.apagarProjeto(slug);
              onApagado();
            }}
          />
          )}
        </section>

        <section className="palco" aria-label="Pré-visualização">
          <div className="moldura-player">
            <Player
              ref={playerRef}
              component={Video}
              inputProps={{projeto: slug, roteiro, baseArquivos: '/arquivos'}}
              durationInFrames={Math.max(1, tempo.totalFrames)}
              compositionWidth={1920}
              compositionHeight={1080}
              fps={30}
              controls
              clickToPlay
              spaceKeyToPlayOrPause
              // Efeitos sonoros podem tocar vários ao mesmo tempo (narração + música + whoosh + pops):
              // o padrão do Remotion (5) quebrava o player no meio do vídeo
              numberOfSharedAudioTags={32}
              style={{width: '100%', height: '100%'}}
              acknowledgeRemotionLicense
            />
          </div>
          {tRoteiro ? (
            <div style={{width: '100%', maxWidth: 1100, marginTop: 14}}>
              <Progresso valor={null} />
              <p className="dica" style={{marginTop: 8}}>
                {tRoteiro.log.at(-1)?.m ?? 'Claude está escrevendo…'}{' '}
                <button className="btn fantasma pequeno" onClick={() => setModal('log')}>
                  detalhes
                </button>
              </p>
            </div>
          ) : null}
        </section>

        <section className="painel" aria-label="Propriedades da cena">
          <div className="painel-cabeca">{cena ? `Cena ${cena.id}` : 'Propriedades'}</div>
          <div className="painel-corpo">
            {errosValidacao.length ? (
              <div className="erros">
                Corrija para salvar:
                <ul>
                  {errosValidacao.slice(0, 6).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {cena ? (
              <Inspetor
                key={cena.id}
                slug={slug}
                roteiro={roteiro}
                cena={cena}
                config={config}
                gerandoAssets={rodando('assets')}
                onMudar={(mudar) => atualizarCena(cena.id, mudar)}
                onMudarRoteiro={atualizarRoteiro}
                onGerarAsset={(id) => iniciar(() => api.gerarAssets(slug, {apenas: id, refazer: true}))}
                onEnviarAsset={async (id, arquivo) => {
                  try {
                    await descarregar();
                    await api.enviarAsset(slug, id, arquivo);
                    await carregar({historico: true});
                    avisar('Arquivo enviado.');
                  } catch (e) {
                    avisar((e as Error).message, true);
                  }
                }}
              />
            ) : (
              <p className="dica">Selecione uma cena.</p>
            )}
          </div>
        </section>
      </div>

      <form
        className="claude"
        onSubmit={(e) => {
          e.preventDefault();
          pedirClaude();
        }}
      >
        <span className="icone" aria-hidden>
          C
        </span>
        <input
          className="entrada"
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          disabled={Boolean(tClaude) || Boolean(tRoteiro)}
          placeholder={`Peça ao Claude${apiClaude ? '' : ' (monta o pedido para o claude.ai)'}: "deixa o gancho mais forte", "divide a cena ${selecionada ?? 'c03'} em duas"…`}
        />
        {tClaude ? <span className="status">{tClaude.log.at(-1)?.m ?? 'Pensando…'}</span> : null}
        <button className="btn" type="submit" disabled={!pedido.trim() || Boolean(tClaude)}>
          {apiClaude ? 'Enviar' : 'Montar pedido'}
        </button>
      </form>

      <Timeline
        slug={slug}
        roteiro={roteiro}
        tempo={tempo}
        frame={frame}
        selecionada={selecionada}
        narracao={dados.narracao}
        onSelecionar={irPara}
        onBuscar={(f) => playerRef.current?.seekTo(f)}
        onReordenar={(de, para) => atualizarRoteiro((r) => reordenar(r, de, para), {agrupar: false})}
        onAparar={(id, seg) => atualizarCena(id, (c) => ({...c, duracao: seg}))}
        onMoverCorte={(i, t) => atualizarRoteiro((r) => moverCorte(r, i, t))}
        onAbrirMusica={() => setModal('musica')}
        onSoltarMidia={usarMidia}
      />

      {modal === 'gravar' || modal === 'marcar' ? (
        <Gravador
          slug={slug}
          narracaoAtual={modal === 'marcar' && dados.narracao ? `/arquivos/${slug}/${dados.narracao}` : null}
          roteiro={roteiro}
          podeTranscrever={config?.transcricao ?? false}
          onFechar={() => setModal(null)}
          onEnviado={async (transcrever) => {
            setModal(null);
            await carregar({historico: true});
            if (transcrever) iniciar(() => api.sincronizar(slug));
          }}
        />
      ) : null}
      {modal === 'render' ? (
        <RenderModal
          tarefa={tarefas.render ?? null}
          video={dados.video}
          est={est}
          temNarracao={Boolean(dados.narracao)}
          onIniciar={(q) => iniciar(() => api.renderizar(slug, q))}
          onExportarQuadro={async () => {
            await descarregar();
            const {url} = await api.exportarQuadro(slug, quadroAtual());
            return url;
          }}
          onFechar={() => setModal(null)}
        />
      ) : null}
      {manual ? (
        <ClaudeManual
          slug={slug}
          titulo={manual.titulo}
          prompt={manual.prompt}
          onFechar={() => setManual(null)}
          onImportado={async () => {
            setManual(null);
            await carregar({historico: true});
            onMudouLista();
          }}
        />
      ) : null}
      {modal === 'assets' ? (
        <CentralAssets
          slug={slug}
          roteiro={roteiro}
          onFechar={() => setModal(null)}
          onIr={(id) => {
            setModal(null);
            irPara(id);
          }}
          onEnviar={async (id, arquivo) => {
            await descarregar();
            await api.enviarAsset(slug, id, arquivo);
            await carregar({historico: true});
          }}
        />
      ) : null}
      {modal === 'musica' ? (
        <MusicaModal
          slug={slug}
          roteiro={roteiro}
          onMudar={(m) => atualizarRoteiro(m, {agrupar: true})}
          onEnviado={() => carregar({historico: true})}
          onFechar={() => setModal(null)}
        />
      ) : null}
      {modal === 'atalhos' ? (
        <Modal titulo="Atalhos de teclado" onFechar={() => setModal(null)}>
          <table className="atalhos">
            <tbody>
              {(
                [
                  ['Espaço ou K', 'Tocar / pausar'],
                  ['J / L', 'Voltar / avançar 5 segundos'],
                  ['← / →', 'Um quadro para trás / para frente'],
                  ['Shift + ← / →', 'Um segundo para trás / para frente'],
                  ['↑ / ↓', 'Cena anterior / próxima'],
                  ['Home / End', 'Início / fim do vídeo'],
                  ['S', 'Dividir a cena na agulha'],
                  ['Ctrl + D', 'Duplicar a cena'],
                  ['Delete', 'Apagar a cena'],
                  ['Ctrl + Z', 'Desfazer'],
                  ['Ctrl + Shift + Z / Ctrl + Y', 'Refazer'],
                  ['Ctrl + rolagem', 'Zoom na linha do tempo'],
                  ['?', 'Esta lista'],
                ] as const
              ).map(([k, d]) => (
                <tr key={k}>
                  <td>
                    <kbd>{k}</kbd>
                  </td>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      ) : null}
      {modal === 'publicar' ? <Publicar roteiro={roteiro} onFechar={() => setModal(null)} /> : null}
      {modal === 'log' && tarefas.roteiro ? (
        <Modal titulo={NOMES_TAREFA.roteiro} onFechar={() => setModal(null)}>
          <Progresso valor={tarefas.roteiro.estado === 'rodando' ? null : 1} />
          <div className="log">
            {tarefas.roteiro.log.map((l) => l.m).join('\n') || 'Começando…'}
            {tarefas.roteiro.estado === 'erro' ? `\n✘ ${tarefas.roteiro.erro}` : ''}
            {tarefas.roteiro.estado === 'concluida' ? `\n✔ ${tarefas.roteiro.resultado?.resumo ?? 'Pronto.'}` : ''}
          </div>
          <p className="dica" style={{marginTop: 10}}>Pode fechar esta janela: o progresso continua aparecendo abaixo do player.</p>
        </Modal>
      ) : null}
    </div>
  );
};
