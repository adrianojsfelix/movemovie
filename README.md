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
| Fundo de papel, **letterings** (frases-chave em destaque, palavra por palavra), metáforas ilustradas pelo Gemini, números e gráficos animados | Fotos e vídeos reais em tela cheia com movimento de câmera, cards de manchete com marca-texto, granulado de filme |

Templates prontos (`src/templates/`): `lettering`, `imagem`, `video`, `numero_grande`,
`comparacao`, `card_manchete`, `titulo_capitulo` + legenda palavra a palavra, texto de impacto e
barra de capítulos.

## Começando

Requisitos: Node 22.18 ou mais novo (recomendado: Node 24 LTS) e ffmpeg (só para sincronizar a narração).

```bash
npm install
cp .env.example .env   # preencha as chaves
```

| Chave | Para quê | Onde |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude escreve e edita roteiros na plataforma | https://console.anthropic.com/settings/keys |
| `GEMINI_API_KEY` | gerar ilustrações | https://aistudio.google.com/apikey |
| `PEXELS_API_KEY` | fotos/vídeos reais gratuitos | https://www.pexels.com/api/ |
| `GROQ_API_KEY` (ou `OPENAI_API_KEY`) | transcrever sua narração com tempo por palavra | https://console.groq.com/keys |

## App para Windows

Baixe em **Releases** do repositório (`app-v<versão>`):

- `Engrenagem Studio-<versão>-instalador.exe`: instalador (cria atalho na área de trabalho).
- `Engrenagem Studio-<versão>-portatil.exe`: roda sem instalar.

Os seus projetos, vídeos e o `.env` com as chaves ficam em **Documentos\Engrenagem Studio**
(menu **Arquivo** abre cada pasta). Na primeira abertura o app copia os projetos de exemplo e os sons.
O primeiro render baixa uma vez o navegador que o Remotion usa (precisa de internet).

O instalador é gerado automaticamente pelo GitHub Actions (`.github/workflows/app-windows.yml`) a cada
mudança no código. Para gerar localmente num Windows: `npm ci` e `npm run dist:win` (saída em `dist/`).
Para testar o app desktop sem empacotar: `npm run desktop`.

## A plataforma (interface web)

```bash
npm run app        # abre em http://localhost:3333
```

- **Novo vídeo:** dê um tema; o Claude pesquisa na web e escreve o roteiro já com o visual de cada cena.
- **Editor:** lista de cenas, player ao vivo (o mesmo motor do render final), propriedades da cena
  e linha do tempo com capítulos. Tudo salva sozinho e é validado enquanto você edita.
- **Peça ao Claude:** barra abaixo do player ("deixa o gancho mais forte", "divide a cena c04").
- **Assets:** gerar/refazer cada imagem no Gemini, buscar no Pexels ou enviar seu arquivo.
- **Narração:** teleprompter que grava no navegador; ao enviar, as cenas se ajustam à sua voz.
- **Linha do tempo de editor:** zoom (Ctrl+rolagem), agulha arrastável, arrastar blocos para
  reordenar, aparar a duração pela borda (ou mover o corte, depois de sincronizar), forma de onda.
- **Transições** por cena (fade, deslizar, zoom, desfoque), **música de fundo** que abaixa sozinha
  quando você fala, **biblioteca de mídia** e **atalhos** (S divide na agulha, J/K/L, setas, ? lista tudo).
- **Render** (rascunho 540p ou final 1080p), **quadro em PNG** para a thumbnail e **Publicar**
  (títulos, descrição com capítulos, fontes, créditos e tags prontos para copiar).

O servidor roda só no seu computador (127.0.0.1) e usa as chaves do seu `.env`.

### Sem chaves (modo manual, sem custo extra)

Nenhuma chave é obrigatória. Sem elas, a plataforma vira uma mesa de produção para as ferramentas
que você já usa:

| Etapa | Sem chave |
|---|---|
| Roteiro | "Novo vídeo" → **Claude no claude.ai**: copie o pedido pronto, cole no claude.ai, cole a resposta de volta. A barra "Peça ao Claude" funciona igual. |
| Imagens | Botão **Assets** abre a lista: copie o prompt (já com o estilo do canal) para o app do Gemini, ou abra a busca no Pexels; arraste o arquivo baixado para o quadro. |
| Sincronia | Na gravação, aperte **→ ou espaço** ao começar cada cena. Gravou em outro app? Envie o áudio e marque as cenas ouvindo. |
| Render e publicação | Funcionam sem chave nenhuma. |

Com o Claude Code aberto nesta pasta, também dá para pedir o roteiro direto ("escreve o roteiro sobre X"):
a skill `roteiro` grava o `roteiro.json` e ele aparece na plataforma.

## Pela linha de comando / Claude Code

Abra o Claude Code nesta pasta e diga **"vamos produzir um vídeo sobre …"**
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

## Lettering

A cena `lettering` coloca uma frase curta no centro da tela: as palavras entram uma a uma, a
palavra em destaque ganha cor e um sublinhado desenhado, e formas geométricas compõem o fundo.
Estilos: **impacto** (poucas palavras gigantes), **frase**, **pergunta** ("?" gigante ao fundo) e
**citação** (aspas + atribuição). Pode ter uma linha de apoio acima e uma ilustração ao lado.

## Efeitos sonoros

Os sons entram sozinhos, de acordo com o que acontece na tela: whoosh nas transições, pop e clique
quando elementos aparecem, papel e marca-texto no card de manchete, impacto nos capítulos, sino nos
números grandes, e sons de saída. Volume e liga/desliga ficam no inspetor ("Efeitos sonoros").
Os arquivos estão em `projetos/_sons/` (sintetizados por `scripts/gerar-sons.py`): para trocar um som,
substitua o `.wav` mantendo o nome.

## Estrutura

```
web/                      interface (React + Vite + player do Remotion)
servidor/                 API local (Express) e tarefas em segundo plano
nucleo/                   lógica compartilhada: Claude, assets, sincronização, render
src/brand/theme.ts        cores, fontes e o estilo anexado a todo prompt do Gemini
src/schema/roteiro.ts     formato do roteiro (validado com zod)
src/templates/            um componente por tipo de cena
projetos/<slug>/          roteiro.json, assets/, narracao.*
projetos/_estilo/         (opcional) imagens de referência de estilo enviadas ao Gemini
scripts/                  assets, sincronização, teleprompter, render
.claude/skills/           pauta, roteiro, produzir-video
```

## Próximas fases

- Edição pelo texto (apagar uma frase corta o áudio), remoção automática de silêncios e erros.
- Shorts automáticos (9:16), upload e analytics via API do YouTube.

O Remotion é gratuito para indivíduos e empresas de até 3 pessoas; acima disso exige licença.
