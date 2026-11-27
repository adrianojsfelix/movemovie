import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// Pasta pública = projetos/, assim os assets de cada vídeo são servidos via staticFile('<projeto>/assets/...')
Config.setPublicDir('projetos');
