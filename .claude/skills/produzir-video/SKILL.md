---
name: produzir-video
description: Conduz a produção completa de um vídeo do canal Engrenagem, da ideia ao MP4 com título e descrição. Use quando o usuário disser "vamos fazer um vídeo sobre X", "produzir vídeo", "próximo vídeo", "monta o vídeo", ou perguntar em que etapa um projeto está.
---

# Produção de vídeo — do zero ao MP4

Conduza uma etapa por vez. No início, rode `npm run validar -- <projeto>` (se o projeto existir)
para saber onde parou, e diga ao usuário em uma linha qual é a próxima etapa.

## Etapas

1. **Pauta** — se não houver tema, use a skill `pauta`.
2. **Roteiro** — use a skill `roteiro`. Revise com o usuário antes de seguir (estrutura primeiro,
   depois texto). Saída: `projetos/<projeto>/roteiro.json`.
3. **Storyboard** — `npm run still -- <projeto>`; veja as imagens em `out/<projeto>-storyboard/`
   e ajuste cenas fracas (visual repetido, texto demais, cena longa sem troca de imagem).
4. **Assets** — `npm run assets -- <projeto> --simular` para mostrar o que será gerado e o custo
   aproximado; depois `npm run assets -- <projeto>`. Requer `GEMINI_API_KEY` / `PEXELS_API_KEY` no `.env`.
   Revise as imagens geradas; para refazer uma: `npm run assets -- <projeto> --apenas <id> --refazer`
   (ajuste o `prompt` antes).
Sem chaves de API, o usuário faz as etapas 4 e 6 pela plataforma (`npm run app`): copia os prompts
do Gemini na central de assets e marca as cenas com → durante a gravação.

5. **Gravação** — `npm run teleprompter -- <projeto>`; o usuário abre `out/<projeto>-teleprompter.html`,
   grava e salva `narracao.webm` em `projetos/<projeto>/`. Pode também gravar em outro app (wav/mp3/m4a).
6. **Sincronização** — `npm run sincronizar -- <projeto>`. Requer `GROQ_API_KEY` ou `OPENAI_API_KEY`.
   Confira a tabela de tempos: cena com 0–1 palavra ou duração estranha = trecho pulado/improvisado.
7. **Revisão** — `npm run studio` abre o Remotion Studio no navegador (preview com timeline).
   Ajustes finos são feitos no roteiro.json (troca de visual, pose, texto na tela).
8. **Render** — `npm run render -- <projeto> --qualidade rascunho` para conferir rápido;
   `npm run render -- <projeto>` para o final (1080p, `out/<projeto>.mp4`).
9. **Publicação** — entregue título, descrição (com capítulos em mm:ss calculados a partir de
   `tempo.inicio` da primeira cena de cada capítulo, e as fontes), tags e ideias de thumbnail,
   e os créditos do Pexels (`asset.credito`).

## Cuidados

- Nunca invente dados ou manchetes; tudo que é fato precisa de fonte em `metadados.fontes`.
- Não gere imagens de pessoas reais nem logos de marcas no Gemini.
- Não faça commit de `.env`, nem de `narracao.*` (já ignorados no git).
