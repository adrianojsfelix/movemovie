# Engrenagem Studio

Sistema para produzir os vídeos do canal **Engrenagem**, do roteiro ao MP4: o Claude escreve o
roteiro já dizendo **o que aparece na tela em cada frase** (e quais imagens gerar), o Gemini gera
as ilustrações, você grava a narração com sua voz no teleprompter, e o vídeo se monta sozinho no
tempo da sua fala.

```
ideia → roteiro.json → storyboard → assets (Gemini / Pexels) → gravação → sincronização → render
         (Claude)        (prévia)                                (você)      (Whisper)     (Remotion)
```

## Dois modos visuais, misturados no mesmo vídeo

| Ilustrado | Documental |
|---|---|
| Fundo de papel, o personagem **Nino** (SVG animado), metáforas ilustradas pelo Gemini, números e gráficos animados | Fotos e vídeos reais em tela cheia com movimento de câmera, cards de manchete com marca-texto, granulado de filme |

Templates prontos (`src/templates/`): `personagem`, `imagem`, `video`, `numero_grande`,
`comparacao`, `card_manchete`, `titulo_capitulo` + legenda palavra a palavra, texto de impacto e
barra de capítulos.

## Começando

Requisitos: Node 20+ e ffmpeg.

```bash
npm install
cp .env.example .env   # preencha as chaves
```

| Chave | Para quê | Onde |
|---|---|---|
| `GEMINI_API_KEY` | gerar ilustrações | https://aistudio.google.com/apikey |
| `PEXELS_API_KEY` | fotos/vídeos reais gratuitos | https://www.pexels.com/api/ |
| `GROQ_API_KEY` (ou `OPENAI_API_KEY`) | transcrever sua narração com tempo por palavra | https://console.groq.com/keys |

## Produzindo um vídeo

O jeito mais fácil: abra o Claude Code nesta pasta e diga **"vamos produzir um vídeo sobre …"**
(skill `produzir-video`). Ou rode cada etapa:

```bash
npm run validar -- exemplo          # confere o roteiro e lista pendências
npm run still -- exemplo            # 1 imagem por cena em out/exemplo-storyboard/
npm run assets -- exemplo --simular # mostra o que seria gerado
npm run assets -- exemplo           # gera no Gemini / baixa do Pexels
npm run teleprompter -- exemplo     # abre out/exemplo-teleprompter.html → grava narracao.webm
npm run sincronizar -- exemplo      # alinha a narração com as cenas
npm run studio                      # prévia com timeline no navegador
npm run render -- exemplo           # out/exemplo.mp4
```

Antes de gravar, as cenas usam duração estimada pelo texto, então dá para pré-visualizar o vídeo
inteiro só com o roteiro. Assets ainda não gerados aparecem como um quadro tracejado com o prompt.

## Estrutura

```
src/brand/theme.ts        cores, fontes e o estilo anexado a todo prompt do Gemini
src/schema/roteiro.ts     formato do roteiro (validado com zod)
src/templates/            um componente por tipo de cena
src/components/Nino.tsx   o personagem do canal
projetos/<slug>/          roteiro.json, assets/, narracao.*
projetos/_estilo/         (opcional) imagens de referência de estilo enviadas ao Gemini
scripts/                  assets, sincronização, teleprompter, render
.claude/skills/           pauta, roteiro, produzir-video
```

## Próximas fases

- Plataforma web: projetos, editor de roteiro, gravação e timeline no navegador.
- Edição pelo texto (apagar uma frase corta o áudio), remoção automática de silêncios e erros.
- Folha de referência do Nino no Gemini para ilustrações com o personagem.
- Shorts automáticos (9:16), upload e analytics via API do YouTube.

O Remotion é gratuito para indivíduos e empresas de até 3 pessoas; acima disso exige licença.
