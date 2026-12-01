import React from 'react';
import {AbsoluteFill} from 'remotion';
import {fontes} from '../brand/theme';

/**
 * Se uma cena quebrar, mostra o erro na tela (com o id da cena) em vez de deixar o vídeo preto.
 * As outras cenas continuam funcionando.
 */
export class ErroCena extends React.Component<{id: string; children: React.ReactNode}, {erro: Error | null}> {
  state = {erro: null as Error | null};

  static getDerivedStateFromError(erro: Error) {
    return {erro};
  }

  componentDidCatch(erro: Error) {
    console.error(`[Engrenagem] Erro na cena ${this.props.id}:`, erro);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <AbsoluteFill style={{background: '#2a1215', color: '#ffd5d6', justifyContent: 'center', alignItems: 'center', padding: 120, textAlign: 'center', fontFamily: fontes.texto}}>
        <div style={{fontFamily: fontes.impacto, fontSize: 90, letterSpacing: 2}}>ERRO NA CENA {this.props.id.toUpperCase()}</div>
        <div style={{fontSize: 34, marginTop: 20, maxWidth: 1400}}>{this.state.erro.message}</div>
        <div style={{fontSize: 26, marginTop: 24, opacity: 0.6}}>Confira os campos desta cena no inspetor. As outras cenas não foram afetadas.</div>
      </AbsoluteFill>
    );
  }
}
