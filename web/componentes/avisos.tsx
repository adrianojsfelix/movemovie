import React, {createContext, useCallback, useContext, useState} from 'react';

type Aviso = {id: number; texto: string; erro?: boolean};
const Ctx = createContext<(texto: string, erro?: boolean) => void>(() => {});
export const useAvisar = () => useContext(Ctx);

let seq = 0;
export const ProvedorAvisos: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const avisar = useCallback((texto: string, erro = false) => {
    const id = ++seq;
    setAvisos((a) => [...a, {id, texto, erro}]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), erro ? 9000 : 5000);
  }, []);
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="avisos" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso ${a.erro ? 'erro' : ''}`}>
            {a.texto}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
};
