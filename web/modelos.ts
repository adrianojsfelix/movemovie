import type {Asset, Cena, Roteiro, Visual} from '../src/schema/roteiro';
import {temporizar} from '../src/tempo';
import {assetsDoVisual} from '../src/assets';

export const TIPOS_VISUAL: {tipo: Visual['tipo']; nome: string; icone: string}[] = [
  {tipo: 'lettering', nome: 'Lettering (frase em destaque)', icone: 'Aa'},
  {tipo: 'imagem', nome: 'Imagem / ilustração', icone: '🖼'},
  {tipo: 'video', nome: 'Vídeo de arquivo', icone: '🎞'},
  {tipo: 'numero_grande', nome: 'Número grande', icone: '#'},
  {tipo: 'comparacao', nome: 'Comparação (barras)', icone: '▮'},
  {tipo: 'card_manchete', nome: 'Card de manchete', icone: '📰'},
  {tipo: 'titulo_capitulo', nome: 'Título de capítulo', icone: '§'},
];
export const iconeTipo = (t: Visual['tipo']) => TIPOS_VISUAL.find((x) => x.tipo === t)?.icone ?? '•';
export const nomeTipo = (t: Visual['tipo']) => TIPOS_VISUAL.find((x) => x.tipo === t)?.nome ?? t;

export function novoAsset(cenaId: string, sufixo: string, fonte: Asset['fonte']): Asset {
  return {id: `${cenaId}-${sufixo}`, fonte, ...(fonte === 'pexels' ? {busca: ''} : {prompt: ''})};
}

/** Visual padrão ao trocar o tipo de uma cena. */
export function visualPadrao(tipo: Visual['tipo'], cena: Cena): Visual {
  switch (tipo) {
    case 'lettering':
      return {tipo, texto: cena.texto_tela ?? cena.narracao.split(/\s+/).slice(0, 8).join(' '), estilo: 'frase'};
    case 'imagem':
      return {tipo, asset: novoAsset(cena.id, 'img', cena.modo === 'documental' ? 'pexels' : 'gemini'), movimento: 'zoom_in'};
    case 'video':
      return {tipo, asset: novoAsset(cena.id, 'video', 'pexels')};
    case 'numero_grande':
      return {tipo, valor: '100', rotulo: ''};
    case 'comparacao':
      return {tipo, itens: [{rotulo: 'A', valor: 10}, {rotulo: 'B', valor: 20}]};
    case 'card_manchete':
      return {tipo, veiculo: '', manchete: '', data: '', url: 'https://'};
    case 'titulo_capitulo':
      return {tipo, numero: 1, titulo: 'TÍTULO'};
  }
}

export function novoIdCena(roteiro: Roteiro): string {
  const nums = roteiro.cenas.map((c) => Number(c.id.match(/\d+/)?.[0] ?? 0));
  const n = Math.max(0, ...nums) + 1;
  return `c${String(n).padStart(2, '0')}`;
}

export function novaCena(roteiro: Roteiro, base?: Cena): Cena {
  const id = novoIdCena(roteiro);
  const cena: Cena = {
    id,
    capitulo: base?.capitulo,
    modo: base?.modo ?? 'ilustrado',
    narracao: 'Nova cena.',
    visual: {tipo: 'lettering', texto: 'Nova cena', estilo: 'frase'},
    legenda: true,
  };
  return cena;
}

/** Copia uma cena com novo id (e novos ids de asset, sem arquivo). */
export function duplicarCena(roteiro: Roteiro, cena: Cena): Cena {
  const id = novoIdCena(roteiro);
  const copia: Cena = JSON.parse(JSON.stringify(cena));
  copia.id = id;
  delete copia.tempo;
  delete copia.palavras;
  for (const a of assetsDoVisual(copia.visual)) {
    a.id = a.id.startsWith(cena.id) ? a.id.replace(cena.id, id) : `${id}-${a.id}`;
    delete a.arquivo;
    delete a.credito;
  }
  return copia;
}

export function assetsDaCena(cena: Cena): Asset[] {
  return assetsDoVisual(cena.visual);
}

export function estatisticas(roteiro: Roteiro) {
  const assets = roteiro.cenas.flatMap(assetsDaCena);
  const {totalFrames} = temporizar(roteiro, 30);
  return {
    assetsTotal: assets.length,
    assetsProntos: assets.filter((a) => a.arquivo).length,
    sincronizado: roteiro.cenas.length > 0 && roteiro.cenas.every((c) => c.tempo),
    segundos: totalFrames / 30,
  };
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Capítulos com o tempo de início (para a descrição do YouTube). */
export function capitulosComTempo(roteiro: Roteiro) {
  const {cenas} = temporizar(roteiro, 30);
  const vistos = new Set<string>();
  const lista: {titulo: string; inicio: number}[] = [];
  for (const c of cenas) {
    if (!c.capitulo || vistos.has(c.capitulo)) continue;
    vistos.add(c.capitulo);
    const cap = roteiro.capitulos.find((k) => k.id === c.capitulo);
    if (cap) lista.push({titulo: cap.titulo, inicio: c.inicioFrame / 30});
  }
  if (lista.length && lista[0].inicio > 0) lista[0].inicio = 0; // YouTube exige 0:00 no primeiro
  return lista;
}
