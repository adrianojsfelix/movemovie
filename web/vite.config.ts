import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: aqui,
  plugins: [react()],
  // A interface reaproveita os mesmos componentes do vídeo (src/) no player de pré-visualização
  server: {fs: {allow: [path.resolve(aqui, '..')]}},
  build: {outDir: path.resolve(aqui, '../out/web'), emptyOutDir: true},
});
