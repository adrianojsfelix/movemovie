import type {Asset, Cena, Roteiro, Visual} from '../src/schema/roteiro';
import {temporizar} from '../src/tempo';

export const TIPOS_VISUAL: {tipo: Visual['tipo']; nome: string; icone: string}[] = [
  {tipo: 'personagem', nome: 'Personagem (Nino)', icone: '🙂'},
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
    case 'personagem':
      return {tipo, pose: 'parado', posicao: 'centro'};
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
    visual: {tipo: 'personagem', pose: 'parado', posicao: 'centro'},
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
  for (const chave of ['asset', 'objeto', 'imagem'] as const) {
    const a = (copia.visual as Record<string, unknown>)[chave] as Asset | undefined;
    if (a) a.id = a.id.replace(cena.id, id);
  }
  return copia;
}

export function assetsDaCena(cena: Cena): Asset[] {
  const v = cena.visual as Record<string, unknown>;
  return (['asset', 'objeto', 'imagem'] as const).map((k) => v[k] as Asset | undefined).filter((a): a is Asset => Boolean(a));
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
