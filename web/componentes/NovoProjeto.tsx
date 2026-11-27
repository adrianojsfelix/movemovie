import React, {useState} from 'react';
import {api, type ModoRoteiro} from '../api';
import {Modal} from './Modal';

export const NovoProjeto: React.FC<{
  claudeDisponivel: boolean;
  onFechar: () => void;
  onCriado: (slug: string, tarefa?: string, prompt?: string) => void;
}> = ({claudeDisponivel, onFechar, onCriado}) => {
  const [tema, setTema] = useState('');
  const [duracao, setDuracao] = useState(8);
  const [notas, setNotas] = useState('');
  const [modo, setModo] = useState<ModoRoteiro>(claudeDisponivel ? 'claude' : 'manual');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const criar = async () => {
    setEnviando(true);
    setErro('');
    try {
      const r = await api.criarProjeto({tema, duracaoMin: duracao, notas, modo});
      onCriado(r.slug, r.tarefa, r.prompt);
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  };

  return (
    <Modal
      titulo="Novo vídeo"
      onFechar={onFechar}
      rodape={
        <>
          <button className="btn fantasma" onClick={onFechar}>
            Cancelar
          </button>
          <button className="btn primario" disabled={!tema.trim() || enviando} onClick={criar}>
            {modo === 'claude' ? 'Criar e escrever roteiro' : modo === 'manual' ? 'Criar e montar pedido' : 'Criar em branco'}
          </button>
        </>
      }
    >
      <label className="campo">
        <span>Tema ou pergunta do vídeo</span>
        <input
          autoFocus
          value={tema}
          onChange={(e) => setTema(e.target.value)}
          placeholder="Ex.: Por que os aeroportos são tão caros?"
          onKeyDown={(e) => e.key === 'Enter' && tema.trim() && criar()}
        />
      </label>
      <div className="linha">
        <label className="campo" style={{maxWidth: 160}}>
          <span>Duração (min)</span>
          <input type="number" min={1} max={30} value={duracao} onChange={(e) => setDuracao(Number(e.target.value))} />
        </label>
        <label className="campo">
          <span>Quem escreve</span>
          <select value={modo} onChange={(e) => setModo(e.target.value as ModoRoteiro)}>
            <option value="manual">Claude no claude.ai (copiar e colar, sem custo extra)</option>
            <option value="claude" disabled={!claudeDisponivel}>
              Claude automático pela API {claudeDisponivel ? '' : '(precisa de ANTHROPIC_API_KEY)'}
            </option>
            <option value="branco">Eu escrevo (roteiro em branco)</option>
          </select>
        </label>
      </div>
      <label className="campo">
        <span>Ângulo, notas e fontes (opcional)</span>
        <textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="O que você quer que o vídeo revele? Algum dado, notícia ou link que deve entrar?"
        />
      </label>
      {modo === 'claude' ? (
        <p className="dica">
          O Claude pesquisa na web, escreve a narração e escolhe o visual de cada cena (personagem, ilustração, foto real, número,
          manchete). Leva de 1 a 4 minutos. Você revisa e edita tudo depois.
        </p>
      ) : null}
      {modo === 'manual' ? (
        <p className="dica">
          A plataforma monta um pedido completo com as regras do canal. Você cola no claude.ai (na sua assinatura), copia a resposta
          e cola de volta aqui. O roteiro entra com a narração e o visual de cada cena.
        </p>
      ) : null}
      {erro ? <div className="erros">{erro}</div> : null}
    </Modal>
  );
};
