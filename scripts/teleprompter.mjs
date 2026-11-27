#!/usr/bin/env node
/**
 * Gera um teleprompter (página HTML única) a partir do roteiro, que também GRAVA sua voz.
 * Uso: npm run teleprompter -- <projeto>   →   abra out/<projeto>-teleprompter.html no navegador
 *
 * Na página: escolha o microfone, clique em Gravar, leia no seu ritmo (espaço pausa a rolagem,
 * ↑/↓ ajusta a velocidade). Ao parar, baixe "narracao.webm" e coloque em projetos/<projeto>/.
 * Depois rode: npm run sincronizar -- <projeto>
 */
import fs from 'node:fs';
import path from 'node:path';
import {RAIZ, argumentos, lerRoteiro} from '../nucleo/comum.mjs';

const projeto = argumentos()._[0] ?? 'exemplo';
const {roteiro} = lerRoteiro(projeto);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

const blocos = roteiro.cenas
  .map((c) => {
    const cap = roteiro.capitulos.find((k) => k.id === c.capitulo);
    return `<section>
  <div class="meta">${esc(c.id)}${cap ? ` · ${esc(cap.titulo)}` : ''} · ${c.modo === 'documental' ? 'documental' : 'ilustrado'}</div>
  <p>${esc(c.narracao)}</p>
  ${c.nota_gravacao ? `<div class="nota">🎙 ${esc(c.nota_gravacao)}</div>` : ''}
</section>`;
  })
  .join('\n');

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Teleprompter · ${esc(roteiro.titulo)}</title>
<style>
  :root{--papel:#F4EDE1;--tinta:#1E2A3B;--laranja:#E4572E;--mostarda:#F1B33C}
  *{box-sizing:border-box} body{margin:0;background:#101317;color:#fff;font-family:Archivo,Helvetica,Arial,sans-serif}
  header{position:fixed;inset:0 0 auto 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 16px;background:#000c;z-index:2}
  header h1{font-size:16px;margin:0 auto 0 0;font-weight:600;opacity:.8}
  button,select{font:inherit;font-size:15px;padding:8px 14px;border-radius:8px;border:0;background:#2a313c;color:#fff;cursor:pointer}
  button.rec{background:var(--laranja)} button:disabled{opacity:.4;cursor:default}
  #vel{width:110px} #tempo{font-variant-numeric:tabular-nums;min-width:60px}
  main{padding:45vh 8vw 60vh;max-width:1200px;margin:0 auto}
  section{margin:0 0 9vh} .meta{font-size:14px;letter-spacing:2px;text-transform:uppercase;opacity:.45;margin-bottom:10px}
  p{font-size:clamp(28px,4.2vw,56px);line-height:1.35;margin:0;font-weight:600}
  .nota{margin-top:12px;font-size:18px;color:var(--mostarda)}
  .guia{position:fixed;left:0;right:0;top:42vh;height:3px;background:var(--laranja);opacity:.6;pointer-events:none}
  #baixar{display:none;background:var(--mostarda);color:#111}
  .espelho main{transform:scaleX(-1)}
</style></head><body>
<header>
  <h1>${esc(roteiro.titulo)}</h1>
  <select id="mic"></select>
  <label>Velocidade <input id="vel" type="range" min="10" max="160" value="55"></label>
  <button id="espelho" title="Espelhar para usar com vidro de teleprompter">Espelhar</button>
  <span id="tempo">0:00</span>
  <button id="gravar" class="rec">● Gravar</button>
  <a id="baixar" download="narracao.webm"><button>⬇ Baixar narracao.webm</button></a>
</header>
<div class="guia"></div>
<main>${blocos}</main>
<script>
const $ = (s) => document.querySelector(s);
let rolando = false, rec = null, partes = [], inicio = 0, ultimo = 0;
async function listarMics() {
  try { (await navigator.mediaDevices.getUserMedia({audio: true})).getTracks().forEach(t => t.stop()); } catch (e) { alert('Permita o acesso ao microfone.'); }
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  $('#mic').innerHTML = devs.map(d => '<option value="' + d.deviceId + '">' + (d.label || 'Microfone') + '</option>').join('');
}
listarMics();
function passo(t) {
  if (rolando) window.scrollBy(0, (t - ultimo) / 1000 * Number($('#vel').value));
  ultimo = t;
  if (rec) { const s = Math.floor((Date.now() - inicio) / 1000); $('#tempo').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  requestAnimationFrame(passo);
}
requestAnimationFrame(passo);
$('#gravar').onclick = async () => {
  if (rec) { rec.stop(); return; }
  const stream = await navigator.mediaDevices.getUserMedia({audio: {deviceId: $('#mic').value || undefined, echoCancellation: false, noiseSuppression: true, autoGainControl: false, sampleRate: 48000}});
  partes = []; rec = new MediaRecorder(stream, {mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000});
  rec.ondataavailable = e => partes.push(e.data);
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop()); rec = null; rolando = false;
    $('#baixar').href = URL.createObjectURL(new Blob(partes, {type: 'audio/webm'}));
    $('#baixar').style.display = 'inline'; $('#gravar').textContent = '● Gravar de novo';
  };
  window.scrollTo(0, 0); inicio = Date.now(); rec.start(1000);
  $('#gravar').textContent = '■ Parar'; $('#baixar').style.display = 'none';
  setTimeout(() => rolando = true, 1500);
};
$('#espelho').onclick = () => document.body.classList.toggle('espelho');
document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); rolando = !rolando; }
  if (e.code === 'ArrowUp') { e.preventDefault(); $('#vel').value = Number($('#vel').value) + 8; }
  if (e.code === 'ArrowDown') { e.preventDefault(); $('#vel').value = Number($('#vel').value) - 8; }
});
</script></body></html>`;

const saida = path.join(RAIZ, 'out', `${projeto}-teleprompter.html`);
fs.mkdirSync(path.dirname(saida), {recursive: true});
fs.writeFileSync(saida, html);
console.log(`✔ Teleprompter: ${path.relative(process.cwd(), saida)} (abra no navegador)`);
