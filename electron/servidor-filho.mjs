/**
 * Roda o servidor da plataforma num processo Node separado (o Node que vem dentro do Electron,
 * com ELECTRON_RUN_AS_NODE=1). Avisa a porta para a janela por IPC.
 */
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const {iniciar} = await import(pathToFileURL(path.join(RAIZ, 'dist-servidor', 'app.mjs')).href);
  const {porta} = await iniciar({porta: 0, web: path.join(RAIZ, 'out', 'web')});
  process.send?.({tipo: 'pronto', porta});
} catch (e) {
  process.send?.({tipo: 'erro', mensagem: e?.stack ?? String(e)});
  process.exit(1);
}
