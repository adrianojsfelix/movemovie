import React, {useRef} from 'react';
import {TRANSICOES, type Asset, type Cena, type Efeitos, type Roteiro, type Visual} from '../../src/schema/roteiro';

const NOMES_TRANSICAO: Record<string, string> = {corte: 'Corte seco', fade: 'Fade', deslizar: 'Deslizar', zoom: 'Zoom', desfoque: 'Desfoque'};
import {EFEITOS_FUNDO_CARD} from '../../src/components/efeitos';
import {urlArquivo, type Config} from '../api';
import {TIPOS_VISUAL, novoAsset, visualPadrao} from '../modelos';
import {AcoesManuais} from './CentralAssets';

type Props = {
  slug: string;
  roteiro: Roteiro;
  cena: Cena;
  config: Config | null;
  gerandoAssets: boolean;
  onMudar: (mudar: (c: Cena) => Cena) => void;
  onMudarRoteiro: (mudar: (r: Roteiro) => Roteiro) => void;
  onGerarAsset: (id: string) => void;
  onEnviarAsset: (id: string, arquivo: File) => void;
};

const CORES = ['laranja', 'mostarda', 'ceu', 'verde', 'tinta'] as const;

/** Campo de texto que remove a chave quando fica vazio (para campos opcionais). */
const opcional = (v: string) => (v === '' ? undefined : v);

export const Inspetor: React.FC<Props> = (p) => {
  const {cena, roteiro, onMudar} = p;
  const v = cena.visual;
  const mudarVisual = (parcial: Partial<Visual>) => onMudar((c) => ({...c, visual: {...c.visual, ...parcial} as Visual}));

  return (
    <>
      <div className="secao">
        <h3>Narração</h3>
        <label className="campo">
          <span>O que você fala nesta cena</span>
          <textarea rows={4} value={cena.narracao} onChange={(e) => onMudar((c) => ({...c, narracao: e.target.value}))} />
        </label>
        {cena.tempo ? (
          <p className="dica" style={{marginTop: -6}}>
            Sincronizada com a narração ({cena.tempo.inicio.toFixed(1)}s–{cena.tempo.fim.toFixed(1)}s). Se mudar o texto, regrave e
            sincronize de novo.
          </p>
        ) : null}
        <label className="campo">
          <span>Nota para a gravação (aparece no teleprompter)</span>
          <input value={cena.nota_gravacao ?? ''} onChange={(e) => onMudar((c) => ({...c, nota_gravacao: opcional(e.target.value)}))} />
        </label>
      </div>

      <div className="secao">
        <h3>Cena</h3>
        <div className="linha">
          <label className="campo">
            <span>Modo</span>
            <select value={cena.modo} onChange={(e) => onMudar((c) => ({...c, modo: e.target.value as Cena['modo']}))}>
              <option value="ilustrado">Ilustrado</option>
              <option value="documental">Documental</option>
            </select>
          </label>
          <label className="campo">
            <span>Capítulo</span>
            <select
              value={cena.capitulo ?? ''}
              onChange={(e) => {
                if (e.target.value === '__novo') {
                  const titulo = prompt('Nome do novo capítulo:');
                  if (!titulo) return;
                  const id = titulo.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cap${Date.now()}`;
                  p.onMudarRoteiro((r) => ({
                    ...r,
                    capitulos: [...r.capitulos, {id, titulo}],
                    cenas: r.cenas.map((c) => (c.id === cena.id ? {...c, capitulo: id} : c)),
                  }));
                  return;
                }
                onMudar((c) => ({...c, capitulo: opcional(e.target.value)}));
              }}
            >
              <option value="">—</option>
              {roteiro.capitulos.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.titulo}
                </option>
              ))}
              <option value="__novo">+ Novo capítulo…</option>
            </select>
          </label>
        </div>
        <div className="linha">
          <label className="campo" style={v.tipo === 'lettering' ? {display: 'none'} : undefined}>
            <span>Texto na tela (até 4 palavras)</span>
            <input value={cena.texto_tela ?? ''} onChange={(e) => onMudar((c) => ({...c, texto_tela: opcional(e.target.value)}))} />
          </label>
          <label className="campo" style={{flex: 'none'}}>
            <span>Legenda</span>
            <input
              type="checkbox"
              checked={cena.legenda !== false}
              onChange={(e) => onMudar((c) => ({...c, legenda: e.target.checked}))}
              style={{width: 18, height: 18, marginTop: 6}}
            />
          </label>
        </div>
      </div>

      <div className="secao">
        <h3>Transição e duração</h3>
        <div className="linha">
          <label className="campo">
            <span>Entrada desta cena</span>
            <select value={cena.transicao ?? ''} onChange={(e) => onMudar((c) => ({...c, transicao: (e.target.value || undefined) as Cena['transicao']}))}>
              <option value="">Padrão do vídeo ({NOMES_TRANSICAO[roteiro.transicao_padrao ?? 'corte']})</option>
              {TRANSICOES.map((t) => (
                <option key={t} value={t}>
                  {NOMES_TRANSICAO[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Padrão do vídeo</span>
            <select
              value={roteiro.transicao_padrao ?? 'corte'}
              onChange={(e) => p.onMudarRoteiro((r) => ({...r, transicao_padrao: e.target.value as Roteiro['transicao_padrao']}))}
            >
              {TRANSICOES.map((t) => (
                <option key={t} value={t}>
                  {NOMES_TRANSICAO[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {cena.tempo ? (
          <p className="dica" style={{marginTop: -4}}>A duração segue a sua narração. Para ajustar, arraste a borda do bloco na linha do tempo.</p>
        ) : (
          <label className="campo">
            <span>Duração (segundos) · vazio = estimada pelo texto</span>
            <input
              type="number"
              min={0.5}
              max={120}
              step={0.1}
              value={cena.duracao ?? ''}
              placeholder="automática"
              onChange={(e) => onMudar((c) => ({...c, duracao: e.target.value ? Math.max(0.5, Number(e.target.value)) : undefined}))}
            />
          </label>
        )}
      </div>

      <div className="secao">
        <h3>Efeitos sonoros</h3>
        <div className="linha">
          <label className="campo">
            <span>Nesta cena</span>
            <select value={cena.sons ?? 'auto'} onChange={(e) => onMudar((c) => ({...c, sons: e.target.value === 'nenhum' ? 'nenhum' : undefined}))}>
              <option value="auto">Automáticos</option>
              <option value="nenhum">Sem efeitos</option>
            </select>
          </label>
          <label className="campo">
            <span>Vídeo todo · {Math.round((roteiro.sons?.volume ?? 0.4) * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((roteiro.sons?.volume ?? 0.4) * 100)}
              disabled={roteiro.sons?.ativo === false}
              onChange={(e) => p.onMudarRoteiro((r) => ({...r, sons: {ativo: r.sons?.ativo ?? true, volume: Number(e.target.value) / 100}}))}
            />
          </label>
        </div>
        <label className="dica" style={{display: 'flex', gap: 8, alignItems: 'center', marginTop: -4}}>
          <input
            type="checkbox"
            checked={roteiro.sons?.ativo !== false}
            onChange={(e) => p.onMudarRoteiro((r) => ({...r, sons: {ativo: e.target.checked, volume: r.sons?.volume ?? 0.4}}))}
          />
          Sons de transição, entrada e saída de elementos (vídeo todo)
        </label>
      </div>

      <div className="secao">
        <h3>Visual</h3>
        <label className="campo">
          <span>Tipo</span>
          <select value={v.tipo} onChange={(e) => onMudar((c) => ({...c, visual: visualPadrao(e.target.value as Visual['tipo'], c)}))}>
            {TIPOS_VISUAL.map((t) => (
              <option key={t.tipo} value={t.tipo}>
                {t.icone} {t.nome}
              </option>
            ))}
          </select>
        </label>

        {v.tipo === 'lettering' ? (
          <>
            <label className="campo">
              <span>Frase na tela (curta: até ~10 palavras)</span>
              <textarea rows={3} value={v.texto} onChange={(e) => mudarVisual({texto: e.target.value})} />
            </label>
            <div className="linha">
              <label className="campo">
                <span>Estilo</span>
                <select value={v.estilo} onChange={(e) => mudarVisual({estilo: e.target.value as typeof v.estilo})}>
                  <option value="impacto">Impacto (gigante, caixa alta)</option>
                  <option value="frase">Frase</option>
                  <option value="pergunta">Pergunta ("?" ao fundo)</option>
                  <option value="citacao">Citação (aspas)</option>
                </select>
              </label>
              <SeletorCor valor={v.cor} onMudar={(cor) => mudarVisual({cor})} />
            </div>
            <label className="campo">
              <span>Palavra(s) em destaque</span>
              <input value={v.destaque ?? ''} onChange={(e) => mudarVisual({destaque: opcional(e.target.value)})} placeholder="copie a palavra exatamente como está na frase" />
            </label>
            <label className="campo">
              <span>{v.estilo === 'citacao' ? 'Quem disse (atribuição)' : 'Linha de apoio (pequena, acima)'}</span>
              <input
                value={v.apoio ?? ''}
                onChange={(e) => mudarVisual({apoio: opcional(e.target.value)})}
                placeholder={v.estilo === 'citacao' ? 'Ex.: Banco Central, 2026' : 'Ex.: SEGUNDO O IBGE'}
              />
            </label>
            {v.objeto ? (
              <EditorAsset {...p} rotulo="Ilustração ao lado da frase" asset={v.objeto} onAsset={(a) => mudarVisual({objeto: a})} onRemover={() => mudarVisual({objeto: undefined})} />
            ) : (
              <button className="btn pequeno" onClick={() => mudarVisual({objeto: novoAsset(cena.id, 'objeto', 'gemini')})}>
                + Ilustração ao lado
              </button>
            )}
          </>
        ) : null}

        {v.tipo === 'imagem' ? (
          <>
            <label className="campo">
              <span>Movimento</span>
              <select value={v.movimento} onChange={(e) => mudarVisual({movimento: e.target.value as typeof v.movimento})}>
                <option value="zoom_in">Zoom de aproximação</option>
                <option value="zoom_out">Zoom de afastamento</option>
                <option value="pan_esquerda">Pan para a esquerda</option>
                <option value="pan_direita">Pan para a direita</option>
                <option value="flutuar">Flutuar (ilustrado)</option>
              </select>
            </label>
            <EditorAsset {...p} rotulo="Imagem" asset={v.asset} onAsset={(a) => mudarVisual({asset: a})} />
            <EditorEfeitos valor={v.efeitos} onMudar={(efeitos) => mudarVisual({efeitos})} />
          </>
        ) : null}

        {v.tipo === 'video' ? (
          <>
            <EditorAsset {...p} rotulo="Clipe" asset={v.asset} video onAsset={(a) => mudarVisual({asset: a})} />
            <EditorEfeitos valor={v.efeitos} onMudar={(efeitos) => mudarVisual({efeitos})} />
          </>
        ) : null}

        {v.tipo === 'numero_grande' ? (
          <>
            <div className="linha">
              <label className="campo" style={{maxWidth: 70}}>
                <span>Antes</span>
                <input value={v.prefixo ?? ''} onChange={(e) => mudarVisual({prefixo: opcional(e.target.value)})} placeholder="R$" />
              </label>
              <label className="campo">
                <span>Valor</span>
                <input value={v.valor} onChange={(e) => mudarVisual({valor: e.target.value})} placeholder="1,43" />
              </label>
              <label className="campo" style={{maxWidth: 80}}>
                <span>Depois</span>
                <input value={v.sufixo ?? ''} onChange={(e) => mudarVisual({sufixo: opcional(e.target.value)})} placeholder="%" />
              </label>
            </div>
            <label className="campo">
              <span>Rótulo</span>
              <input value={v.rotulo ?? ''} onChange={(e) => mudarVisual({rotulo: opcional(e.target.value)})} />
            </label>
            <SeletorCor valor={v.cor} onMudar={(cor) => mudarVisual({cor})} />
          </>
        ) : null}

        {v.tipo === 'comparacao' ? (
          <>
            {v.itens.map((item, i) => {
              const mudarItem = (parcial: Partial<typeof item>) =>
                mudarVisual({itens: v.itens.map((x, j) => (j === i ? {...x, ...parcial} : x))});
              return (
                <div key={i} className="item-lista">
                  <div className="linha">
                    <label className="campo">
                      <span>Rótulo</span>
                      <input value={item.rotulo} onChange={(e) => mudarItem({rotulo: e.target.value})} />
                    </label>
                    <label className="campo" style={{maxWidth: 90}}>
                      <span>Valor</span>
                      <input type="number" value={item.valor} onChange={(e) => mudarItem({valor: Number(e.target.value)})} />
                    </label>
                  </div>
                  <div className="linha">
                    <label className="campo">
                      <span>Texto exibido (opcional)</span>
                      <input value={item.texto ?? ''} onChange={(e) => mudarItem({texto: opcional(e.target.value)})} placeholder="R$ 1.200" />
                    </label>
                    <button
                      className="btn pequeno perigo"
                      disabled={v.itens.length <= 2}
                      onClick={() => mudarVisual({itens: v.itens.filter((_, j) => j !== i)})}
                    >
                      Remover
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              className="btn pequeno"
              disabled={v.itens.length >= 6}
              onClick={() => mudarVisual({itens: [...v.itens, {rotulo: 'Novo', valor: 10}]})}
            >
              + Barra
            </button>
          </>
        ) : null}

        {v.tipo === 'card_manchete' ? (
          <>
            <div className="linha">
              <label className="campo">
                <span>Veículo</span>
                <input value={v.veiculo} onChange={(e) => mudarVisual({veiculo: e.target.value})} placeholder="Reuters" />
              </label>
              <label className="campo">
                <span>Data</span>
                <input value={v.data} onChange={(e) => mudarVisual({data: e.target.value})} placeholder="21 abr 2026" />
              </label>
            </div>
            <label className="campo">
              <span>Manchete (exatamente como publicada)</span>
              <textarea rows={3} value={v.manchete} onChange={(e) => mudarVisual({manchete: e.target.value})} />
            </label>
            <label className="campo">
              <span>Trecho com marca-texto</span>
              <input value={v.destaque ?? ''} onChange={(e) => mudarVisual({destaque: opcional(e.target.value)})} />
            </label>
            <label className="campo">
              <span>Link da notícia (obrigatório)</span>
              <input value={v.url} onChange={(e) => mudarVisual({url: e.target.value})} />
            </label>
            {v.imagem ? (
              <EditorAsset {...p} rotulo="Foto do card" asset={v.imagem} onAsset={(a) => mudarVisual({imagem: a})} onRemover={() => mudarVisual({imagem: undefined})} />
            ) : (
              <button className="btn pequeno" onClick={() => mudarVisual({imagem: novoAsset(cena.id, 'foto', 'pexels')})}>
                + Foto no card
              </button>
            )}
            <div style={{height: 10}} />
            {v.fundo ? (
              <>
                <label className="campo" style={{marginTop: 8}}>
                  <span>Fundo do card</span>
                  <select
                    value={v.fundo.asset.midia ?? 'video'}
                    onChange={(e) => mudarVisual({fundo: {...v.fundo!, asset: {...v.fundo!.asset, midia: e.target.value as 'video' | 'imagem'}}})}
                  >
                    <option value="video">Vídeo</option>
                    <option value="imagem">Imagem</option>
                  </select>
                </label>
                <EditorAsset
                  {...p}
                  rotulo="Fundo atrás do card"
                  asset={v.fundo.asset}
                  video={v.fundo.asset.midia !== 'imagem'}
                  onAsset={(a) => mudarVisual({fundo: {...v.fundo!, asset: a}})}
                  onRemover={() => mudarVisual({fundo: undefined})}
                />
                <EditorEfeitos valor={v.fundo.efeitos ?? EFEITOS_FUNDO_CARD} onMudar={(efeitos) => mudarVisual({fundo: {...v.fundo!, efeitos}})} />
              </>
            ) : (
              <button
                className="btn pequeno"
                onClick={() => mudarVisual({fundo: {asset: {...novoAsset(cena.id, 'fundo', 'pexels'), midia: 'video'}, efeitos: EFEITOS_FUNDO_CARD}})}
              >
                + Vídeo ou imagem de fundo
              </button>
            )}
          </>
        ) : null}

        {v.tipo === 'titulo_capitulo' ? (
          <div className="linha">
            <label className="campo" style={{maxWidth: 80}}>
              <span>Nº</span>
              <input type="number" value={v.numero} onChange={(e) => mudarVisual({numero: Math.round(Number(e.target.value))})} />
            </label>
            <label className="campo">
              <span>Título</span>
              <input value={v.titulo} onChange={(e) => mudarVisual({titulo: e.target.value})} />
            </label>
          </div>
        ) : null}
      </div>
    </>
  );
};

/** Desfoque, preto e branco e escurecer, aplicados à imagem/vídeo da cena. */
const EditorEfeitos: React.FC<{valor?: Efeitos; onMudar: (e: Efeitos | undefined) => void}> = ({valor, onMudar}) => {
  const e = valor ?? {};
  const mudar = (parcial: Efeitos) => {
    const novo = {...e, ...parcial};
    const vazio = !novo.desfoque && !novo.pb && !novo.escurecer;
    onMudar(vazio ? undefined : novo);
  };
  return (
    <div className="cartao-asset" style={{marginTop: 10}}>
      <h3 style={{fontSize: 11, margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--texto-2)'}}>Efeitos</h3>
      <label className="campo">
        <span>Desfoque · {e.desfoque ?? 0}px</span>
        <input type="range" min={0} max={30} value={e.desfoque ?? 0} onChange={(ev) => mudar({desfoque: Number(ev.target.value) || undefined})} />
      </label>
      <label className="campo">
        <span>Escurecer · {Math.round((e.escurecer ?? 0) * 100)}%</span>
        <input
          type="range"
          min={0}
          max={80}
          value={Math.round((e.escurecer ?? 0) * 100)}
          onChange={(ev) => mudar({escurecer: Number(ev.target.value) / 100 || undefined})}
        />
      </label>
      <label className="dica" style={{display: 'flex', gap: 8, alignItems: 'center'}}>
        <input type="checkbox" checked={Boolean(e.pb)} onChange={(ev) => mudar({pb: ev.target.checked || undefined})} />
        Preto e branco (escala de cinza)
      </label>
    </div>
  );
};

const SeletorCor: React.FC<{valor?: (typeof CORES)[number]; onMudar: (c: (typeof CORES)[number]) => void}> = ({valor, onMudar}) => (
  <label className="campo">
    <span>Cor</span>
    <select value={valor ?? 'laranja'} onChange={(e) => onMudar(e.target.value as (typeof CORES)[number])}>
      {CORES.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  </label>
);

/** Cartão de um asset: miniatura, origem, prompt/busca e ações (gerar, refazer, enviar arquivo). */
const EditorAsset: React.FC<
  Props & {rotulo: string; asset: Asset; video?: boolean; onAsset: (a: Asset) => void; onRemover?: () => void}
> = ({slug, cena, config, gerandoAssets, rotulo, asset, video, onAsset, onRemover, onGerarAsset, onEnviarAsset}) => {
  const inputArquivo = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = React.useState(false);
  const url = asset.arquivo ? `${urlArquivo(slug, asset.arquivo)}?v=${encodeURIComponent(asset.credito ?? '')}${asset.arquivo}` : null;
  const ehVideo = asset.arquivo ? /\.(mp4|webm|mov)$/i.test(asset.arquivo) : video;
  const chaveOk = asset.fonte === 'gemini' ? config?.gemini : asset.fonte === 'pexels' ? config?.pexels : false;
  const campoTexto = asset.fonte === 'pexels' ? 'busca' : 'prompt';

  return (
    <div className="cartao-asset" style={{marginTop: 8}}>
      <h3 style={{fontSize: 11, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--texto-2)', display: 'flex', justifyContent: 'space-between'}}>
        {rotulo}
        {onRemover ? (
          <button className="btn fantasma pequeno perigo" onClick={onRemover}>
            remover
          </button>
        ) : null}
      </h3>
      <div
        className="miniatura"
        style={{outline: arrastando ? '2px dashed var(--laranja)' : undefined, cursor: 'pointer'}}
        title="Arraste uma imagem/vídeo aqui ou clique para escolher"
        onClick={() => inputArquivo.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          const f = e.dataTransfer.files[0];
          if (f) onEnviarAsset(asset.id, f);
        }}
      >
        {url ? ehVideo ? <video src={url} muted loop autoPlay playsInline /> : <img src={url} alt={asset.prompt ?? asset.busca ?? asset.id} /> : <span>Ainda não gerado · arraste o arquivo aqui</span>}
      </div>
      <label className="campo">
        <span>Origem</span>
        <select
          value={asset.fonte}
          onChange={(e) => {
            const fonte = e.target.value as Asset['fonte'];
            onAsset({...asset, fonte, ...(fonte === 'pexels' ? {busca: asset.busca ?? asset.prompt ?? ''} : {prompt: asset.prompt ?? asset.busca ?? ''})});
          }}
        >
          <option value="gemini">Gerar no Gemini</option>
          <option value="pexels">Banco Pexels (foto/vídeo real)</option>
          <option value="arquivo">Meu arquivo</option>
        </select>
      </label>
      <label className="campo">
        <span>{asset.fonte === 'pexels' ? 'Busca (em inglês)' : asset.fonte === 'gemini' ? 'O que gerar (em inglês, sem estilo)' : 'Descrição'}</span>
        <textarea rows={3} value={asset[campoTexto] ?? ''} onChange={(e) => onAsset({...asset, [campoTexto]: e.target.value})} />
      </label>
      {asset.fonte === 'gemini' && chaveOk ? <p className="dica" style={{marginTop: -6}}>O estilo do canal é adicionado automaticamente ao prompt.</p> : null}
      {!chaveOk && asset.fonte !== 'arquivo' && (asset[campoTexto] ?? '').trim() ? (
        <div style={{marginBottom: 8}}>
          <AcoesManuais asset={asset} modo={cena.modo} tipo={cena.visual.tipo} />
        </div>
      ) : null}
      <div className="linha" style={{flexWrap: 'wrap'}}>
        {asset.fonte !== 'arquivo' && chaveOk ? (
          <button
            className="btn pequeno primario"
            disabled={gerandoAssets || !(asset[campoTexto] ?? '').trim()}
            onClick={() => onGerarAsset(asset.id)}
          >
            {gerandoAssets ? 'Gerando…' : asset.arquivo ? 'Refazer' : asset.fonte === 'gemini' ? 'Gerar' : 'Buscar'}
          </button>
        ) : null}
        <button className="btn pequeno" onClick={() => inputArquivo.current?.click()}>
          Enviar arquivo
        </button>
        <input
          ref={inputArquivo}
          type="file"
          accept="image/*,video/mp4,video/webm,video/quicktime"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onEnviarAsset(asset.id, f);
            e.target.value = '';
          }}
        />
      </div>
      {asset.credito ? <p className="dica" style={{marginTop: 8}}>{asset.credito}</p> : null}
    </div>
  );
};
