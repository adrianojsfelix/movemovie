import React, {useState} from 'react';
import {api, copiar, ErroApi} from '../api';
import {Modal} from './Modal';
import {useAvisar} from './avisos';

/**
 * Modo sem API: a plataforma monta o pedido completo (skill de roteiro + formato + tema),
 * você cola no claude.ai e traz a resposta de volta. Usa a sua assinatura, sem custo extra.
 */
export const ClaudeManual: React.FC<{
  slug: string;
  titulo: string;
  prompt: string;
  onFechar: () => void;
  onImportado: () => void;
}> = ({slug, titulo, prompt, onFechar, onImportado}) => {
  const avisar = useAvisar();
  const [resposta, setResposta] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const [importando, setImportando] = useState(false);

  const copiarPedido = async (texto: string) => {
    if (await copiar(texto)) {
      setCopiado(true);
      avisar('Pedido copiado. Cole em uma conversa nova no claude.ai.');
    } else avisar('Não consegui copiar automaticamente: selecione o texto e copie com Ctrl+C.', true);
  };

  const importar = async () => {
    setImportando(true);
    setErro(null);
    try {
      const r = await api.importar(slug, resposta);
      avisar(`Roteiro importado: ${r.cenas} cenas.`);
      onImportado();
    } catch (e) {
      setErro(e as ErroApi);
    } finally {
      setImportando(false);
    }
  };

  return (
    <Modal
      titulo={titulo}
      largo
      onFechar={onFechar}
      rodape={
        <>
          <button className="btn fantasma" onClick={onFechar}>
            Fechar
          </button>
          <button className="btn primario" disabled={!resposta.trim() || importando} onClick={importar}>
            {importando ? 'Importando…' : 'Importar roteiro'}
          </button>
        </>
      }
    >
      <div className="secao">
        <h3>1 · Copie o pedido e cole no claude.ai</h3>
        <p className="dica" style={{marginTop: 0}}>
          O pedido já leva as regras do canal e o formato do roteiro. Ligue a <b>pesquisa na web</b> no claude.ai para o Claude checar
          os fatos. Se não puder pesquisar, ele marca os dados com “(VERIFICAR)”.
        </p>
        <div className="linha">
          <button className="btn primario" onClick={() => copiarPedido(prompt)}>
            {copiado ? '✓ Copiado, copiar de novo' : 'Copiar pedido'}
          </button>
          <a className="btn" href="https://claude.ai/new" target="_blank" rel="noreferrer" style={{textDecoration: 'none'}}>
            Abrir claude.ai ↗
          </a>
          <span className="dica">{Math.round(prompt.length / 1000)} mil caracteres</span>
        </div>
        <details style={{marginTop: 10}}>
          <summary className="dica" style={{cursor: 'pointer'}}>
            Ver o pedido
          </summary>
          <textarea className="entrada" readOnly value={prompt} rows={8} style={{marginTop: 8, fontSize: 12}} onFocus={(e) => e.target.select()} />
        </details>
      </div>

      <div className="secao">
        <h3>2 · Cole aqui a resposta inteira do Claude</h3>
        <textarea
          className="entrada"
          rows={10}
          value={resposta}
          onChange={(e) => setResposta(e.target.value)}
          placeholder="Cole a resposta completa (o texto com o bloco ```json). Se o Claude devolver um artefato, abra-o e copie o conteúdo."
          style={{fontFamily: 'ui-monospace, monospace', fontSize: 12}}
        />
      </div>

      {erro ? (
        <div className="erros">
          {erro.message}
          {erro.detalhes.length ? (
            <ul>
              {erro.detalhes.slice(0, 8).map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          ) : null}
          {erro.correcao ? (
            <div style={{marginTop: 8}}>
              <button className="btn pequeno" onClick={() => copiarPedido(erro.correcao!)}>
                Copiar pedido de correção
              </button>{' '}
              <span>cole na mesma conversa do claude.ai e traga a nova resposta.</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
};
