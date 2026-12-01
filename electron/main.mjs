/**
 * Engrenagem Studio — app desktop (Electron).
 * Dados do usuário em Documentos\Engrenagem Studio (projetos, vídeos, .env com as chaves).
 */
import {app, BrowserWindow, Menu, dialog, shell} from 'electron';
import {fork} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DADOS = path.join(app.getPath('documents'), 'Engrenagem Studio');
const PASTAS = {projetos: path.join(DADOS, 'projetos'), videos: path.join(DADOS, 'videos'), env: path.join(DADOS, '.env')};

if (!app.requestSingleInstanceLock()) app.quit();

/** Primeira abertura: cria as pastas e copia os sons e os projetos de exemplo. */
function prepararDados() {
  fs.mkdirSync(PASTAS.projetos, {recursive: true});
  fs.mkdirSync(PASTAS.videos, {recursive: true});
  const semente = path.join(RAIZ, 'projetos');
  for (const nome of fs.existsSync(semente) ? fs.readdirSync(semente) : []) {
    const destino = path.join(PASTAS.projetos, nome);
    // Sons: sempre completa (atualizações trazem sons novos); projetos: só se ainda não existem
    if (nome === '_sons' || !fs.existsSync(destino)) fs.cpSync(path.join(semente, nome), destino, {recursive: true, force: nome === '_sons'});
  }
  if (!fs.existsSync(PASTAS.env) && fs.existsSync(path.join(RAIZ, '.env.example'))) fs.copyFileSync(path.join(RAIZ, '.env.example'), PASTAS.env);
}

let servidor = null;
function subirServidor() {
  return new Promise((resolver, rejeitar) => {
    servidor = fork(path.join(RAIZ, 'electron', 'servidor-filho.mjs'), [], {
      cwd: app.getPath('userData'), // o Remotion baixa o navegador de render aqui
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        ENGRENAGEM_PROJETOS: PASTAS.projetos,
        ENGRENAGEM_SAIDA: PASTAS.videos,
        ENGRENAGEM_ENV: PASTAS.env,
      },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    const log = fs.createWriteStream(path.join(app.getPath('userData'), 'servidor.log'), {flags: 'a'});
    servidor.stdout.pipe(log);
    servidor.stderr.pipe(log);
    servidor.on('message', (m) => (m.tipo === 'pronto' ? resolver(m.porta) : rejeitar(new Error(m.mensagem))));
    servidor.on('exit', (code) => rejeitar(new Error(`O servidor parou (código ${code}). Veja ${path.join(app.getPath('userData'), 'servidor.log')}`)));
  });
}

function montarMenu(janela) {
  const abrir = (p) => () => shell.openPath(p);
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Arquivo',
        submenu: [
          {label: 'Abrir pasta dos projetos', click: abrir(PASTAS.projetos)},
          {label: 'Abrir pasta dos vídeos renderizados', click: abrir(PASTAS.videos)},
          {type: 'separator'},
          {label: 'Editar chaves de API (.env)…', click: abrir(PASTAS.env)},
          {type: 'separator'},
          {role: 'quit', label: 'Sair'},
        ],
      },
      {
        label: 'Editar',
        submenu: [
          {role: 'cut', label: 'Recortar'},
          {role: 'copy', label: 'Copiar'},
          {role: 'paste', label: 'Colar'},
          {role: 'selectAll', label: 'Selecionar tudo'},
        ],
      },
      {
        label: 'Exibir',
        submenu: [
          {role: 'reload', label: 'Recarregar'},
          {role: 'togglefullscreen', label: 'Tela cheia'},
          {role: 'zoomIn', label: 'Aumentar'},
          {role: 'zoomOut', label: 'Diminuir'},
          {role: 'resetZoom', label: 'Tamanho original'},
          {type: 'separator'},
          {role: 'toggleDevTools', label: 'Ferramentas de desenvolvedor'},
        ],
      },
      {
        label: 'Ajuda',
        submenu: [
          {label: 'Atalhos de teclado (?)', click: () => janela.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key: '?'}))")},
          {label: 'Log do servidor', click: abrir(path.join(app.getPath('userData'), 'servidor.log'))},
          {label: `Versão ${app.getVersion()}`, enabled: false},
        ],
      },
    ]),
  );
}

async function criarJanela() {
  const janela = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1200,
    minHeight: 720,
    backgroundColor: '#0e1014',
    title: 'Engrenagem Studio',
    icon: path.join(RAIZ, 'build', 'icon.png'),
    show: false,
    webPreferences: {contextIsolation: true, sandbox: true},
  });
  montarMenu(janela);
  // Links externos (claude.ai, Gemini, Pexels) abrem no navegador padrão
  janela.webContents.setWindowOpenHandler(({url}) => {
    if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1')) shell.openExternal(url);
    return {action: 'deny'};
  });
  janela.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(
        '<body style="margin:0;background:#0e1014;color:#9aa4b2;font:16px system-ui;display:grid;place-items:center;height:100vh">Abrindo o Engrenagem Studio…</body>',
      ),
  );
  janela.once('ready-to-show', () => janela.show());
  try {
    prepararDados();
    const porta = await subirServidor();
    await janela.loadURL(`http://127.0.0.1:${porta}/`);
  } catch (e) {
    dialog.showErrorBox('Não consegui iniciar o Engrenagem Studio', e.message);
    app.quit();
  }
}

app.on('second-instance', () => {
  const j = BrowserWindow.getAllWindows()[0];
  if (j) {
    if (j.isMinimized()) j.restore();
    j.focus();
  }
});
app.whenReady().then(criarJanela);
app.on('window-all-closed', () => app.quit());
app.on('quit', () => servidor?.kill());
