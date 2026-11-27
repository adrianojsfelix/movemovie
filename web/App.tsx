import React, {useCallback, useEffect, useState} from 'react';
import {api, type Config, type ResumoProjeto} from './api';
import {ProvedorAvisos} from './componentes/avisos';
import {NovoProjeto} from './componentes/NovoProjeto';
import {Editor} from './componentes/Editor';

const slugDaUrl = () => decodeURIComponent(location.hash.match(/^#\/p\/(.+)$/)?.[1] ?? '');

export const App: React.FC = () => {
  const [projetos, setProjetos] = useState<ResumoProjeto[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [slug, setSlug] = useState(slugDaUrl);
  const [novo, setNovo] = useState(false);
  const [tarefaInicial, setTarefaInicial] = useState<string | null>(null);
  const [promptInicial, setPromptInicial] = useState<string | null>(null);

  const recarregar = useCallback(() => {
    api.projetos().then(setProjetos).catch(() => {});
  }, []);
  useEffect(() => {
    recarregar();
    api.config().then(setConfig).catch(() => {});
    const mudou = () => setSlug(slugDaUrl());
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, [recarregar]);

  const abrir = (s: string) => {
    location.hash = `#/p/${encodeURIComponent(s)}`;
  };

  return (
    <ProvedorAvisos>
      <div className="app">
        <aside className="lateral">
          <div className="marca">
            <div className="logo" />
            <div>
              <b>ENGRENAGEM</b>
              <small>Studio</small>
            </div>
          </div>
          <button className="btn primario novo" onClick={() => setNovo(true)}>
            + Novo vídeo
          </button>
          <nav className="lista-projetos" aria-label="Projetos">
            {projetos.map((p) => (
              <button key={p.slug} className={`item-projeto ${p.slug === slug ? 'ativo' : ''}`} onClick={() => abrir(p.slug)}>
                <span className="t">{p.titulo}</span>
                <span className="s">
                  {p.cenas} cenas · {new Date(p.atualizado).toLocaleDateString('pt-BR')}
                </span>
              </button>
            ))}
            {projetos.length === 0 ? <p className="dica" style={{padding: 10}}>Nenhum vídeo ainda.</p> : null}
          </nav>
          {config ? (
            <div className="chaves" title="Configure as chaves no arquivo .env e reinicie o servidor">
              {(
                [
                  ['claude', 'Claude (roteiros)'],
                  ['gemini', 'Gemini (ilustrações)'],
                  ['pexels', 'Pexels (fotos e vídeos)'],
                  ['transcricao', 'Transcrição (sincronizar)'],
                ] as const
              ).map(([k, nome]) => (
                <div key={k} className="chave">
                  <span className={`ponto ${config[k] ? 'ok' : ''}`} />
                  {nome}
                </div>
              ))}
            </div>
          ) : null}
        </aside>

        {slug ? (
          <Editor
            key={slug}
            slug={slug}
            config={config}
            tarefaInicial={tarefaInicial}
            promptInicial={promptInicial}
            onMudouLista={recarregar}
            onApagado={() => {
              location.hash = '';
              recarregar();
            }}
          />
        ) : (
          <div className="vazio">
            <div>
              <h2>Qual é o próximo vídeo?</h2>
              <p>Dê um tema e o Claude escreve o roteiro já dizendo o que aparece em cada cena.</p>
              <button className="btn primario" onClick={() => setNovo(true)} style={{marginTop: 12}}>
                + Novo vídeo
              </button>
            </div>
          </div>
        )}
      </div>

      {novo ? (
        <NovoProjeto
          claudeDisponivel={config?.claude ?? false}
          onFechar={() => setNovo(false)}
          onCriado={(s, tarefa, prompt) => {
            setNovo(false);
            setTarefaInicial(tarefa ?? null);
            setPromptInicial(prompt ?? null);
            recarregar();
            abrir(s);
          }}
        />
      ) : null}
    </ProvedorAvisos>
  );
};
