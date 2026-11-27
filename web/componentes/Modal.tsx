import React, {useEffect} from 'react';

export const Modal: React.FC<{
  titulo: string;
  onFechar: () => void;
  largo?: boolean;
  rodape?: React.ReactNode;
  children: React.ReactNode;
}> = ({titulo, onFechar, largo, rodape, children}) => {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  return (
    <div className="fundo-modal" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className={`modal ${largo ? 'largo' : ''}`} role="dialog" aria-label={titulo}>
        <div className="modal-cabeca">
          <h2>{titulo}</h2>
          <button className="btn fantasma pequeno" onClick={onFechar} aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="modal-corpo">{children}</div>
        {rodape ? <div className="modal-pe">{rodape}</div> : null}
      </div>
    </div>
  );
};

export const Progresso: React.FC<{valor: number | null}> = ({valor}) => (
  <div className={`progresso ${valor === null ? 'indeterminado' : ''}`}>
    <div style={{width: `${Math.round((valor ?? 0) * 100)}%`}} />
  </div>
);
