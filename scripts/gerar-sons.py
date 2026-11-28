"""Gera a biblioteca de efeitos sonoros do canal (sintetizados, sem direitos autorais de terceiros).
Uso: python scripts/gerar-sons.py   → projetos/_sons/*.wav"""
import numpy as np, wave, os
SR = 44100
rng = np.random.default_rng(7)
SAIDA = os.path.join(os.path.dirname(__file__), '..', 'projetos', '_sons')

def t(dur): return np.arange(int(SR * dur)) / SR

def lowpass_variavel(x, cortes):
    """Filtro passa-baixa de 1 polo com frequência de corte variando no tempo."""
    y = np.zeros_like(x); s = 0.0
    a = 1 - np.exp(-2 * np.pi * np.asarray(cortes) / SR)
    for i in range(len(x)):
        s += a[i] * (x[i] - s); y[i] = s
    return y

def highpass(x, fc):
    y = np.zeros_like(x); s = 0.0; a = 1 - np.exp(-2 * np.pi * fc / SR)
    for i in range(len(x)):
        s += a * (x[i] - s); y[i] = x[i] - s
    return y

def envelope(n, ataque, queda):
    e = np.ones(n); na = max(1, int(n * ataque)); nq = max(1, int(n * queda))
    e[:na] = np.linspace(0, 1, na) ** 2
    e[-nq:] *= np.linspace(1, 0, nq) ** 2
    return e

def salvar(nome, x, pico=0.8):
    x = x / (np.max(np.abs(x)) + 1e-9) * pico
    x = np.clip(x, -1, 1)
    with wave.open(os.path.join(SAIDA, nome + '.wav'), 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())

def whoosh(dur, f0, f1, ataque=0.55):
    n = int(SR * dur); ruido = rng.standard_normal(n)
    cortes = np.geomspace(f0, f1, n)
    x = lowpass_variavel(ruido, cortes); x = highpass(x, 120)
    return x * envelope(n, ataque, 1 - ataque)

os.makedirs(SAIDA, exist_ok=True)
# Transição: sopro que sobe e desce
salvar('whoosh', whoosh(0.5, 400, 7000, 0.6), 0.7)
# Saída: sopro curto descendente
salvar('whoosh-saida', whoosh(0.32, 5000, 500, 0.25), 0.55)
# Pop: bolha (seno com queda de frequência)
tt = t(0.14); f = 900 * np.exp(-tt * 18) + 220
pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 28)
pop[:30] += rng.standard_normal(30) * 0.3 * np.linspace(1, 0, 30)
salvar('pop', pop, 0.75)
# Pop de saída: subida curta e mais suave
tt = t(0.1); f = 250 + 700 * (1 - np.exp(-tt * 25))
salvar('pop-saida', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 35), 0.45)
# Clique: tique seco (texto entrando)
tt = t(0.05); clique = highpass(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 140) + np.sin(2 * np.pi * 2200 * tt) * np.exp(-tt * 120) * 0.5
salvar('clique', clique, 0.5)
# Impacto: batida grave (título de capítulo, número grande)
tt = t(0.8); f = 45 + 70 * np.exp(-tt * 12)
boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5.5)
boom[:2000] += lowpass_variavel(rng.standard_normal(2000), np.full(2000, 1800)) * np.exp(-np.arange(2000) / 300) * 2
salvar('impacto', boom, 0.9)
# Sino: confirmação/destaque
tt = t(1.1)
sino = sum(a * np.sin(2 * np.pi * fr * tt) * np.exp(-tt * d) for fr, a, d in ((1318.5, 1, 3.5), (2637, 0.35, 5), (3955, 0.15, 7), (1975.5, 0.25, 4.5)))
sino *= envelope(len(tt), 0.004, 0.1)
salvar('sino', sino, 0.45)
# Marca-texto: risco de caneta
n = int(SR * 0.38); risco = highpass(rng.standard_normal(n), 1800)
risco = lowpass_variavel(risco, np.full(n, 6000)) * envelope(n, 0.15, 0.3) * (1 + 0.25 * np.sin(2 * np.pi * 23 * t(0.38)))
salvar('marcador', risco, 0.4)
# Papel: folha deslizando (card de manchete)
n = int(SR * 0.55); papel = lowpass_variavel(highpass(rng.standard_normal(n), 400), np.geomspace(1500, 4000, n)) * envelope(n, 0.35, 0.6)
salvar('papel', papel, 0.55)
print('ok', sorted(os.listdir(SAIDA)))
