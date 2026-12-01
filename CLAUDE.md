# Engrenagem Studio

Estúdio de produção de vídeos do canal **Engrenagem** ("como o mundo funciona por dentro"):
roteiro estruturado → assets (Gemini/Pexels) → narração do criador → montagem automática (Remotion).
O usuário fala português; responda em PT-BR.

- Fluxo completo: skill `produzir-video`. Roteiro: skill `roteiro`. Ideias: skill `pauta`.
- Formato do roteiro (fonte da verdade): `src/schema/roteiro.ts`. Projetos em `projetos/<slug>/`.
- Identidade visual (cores, fontes, estilo dos prompts do Gemini): `src/brand/theme.ts`.
- Templates de cena: `src/templates/`. O visual é guiado por tipografia: cena `lettering`
  (`src/templates/Lettering.tsx`), sem mascote. Efeitos (desfoque, P&B, escurecer): `src/components/efeitos.ts`.
- Efeitos sonoros: biblioteca em `projetos/_sons/` (gerada por `scripts/gerar-sons.py`); regras de quando
  cada som toca em `src/sons.ts`. Editor tem desfazer/refazer (Ctrl+Z / Ctrl+Shift+Z) em `web/componentes/Editor.tsx`.
- Novo tipo de visual = adicionar no schema + criar template + incluir no switch de `src/Video.tsx`
  + documentar na tabela da skill `roteiro`.
- Plataforma web: `npm run app` (servidor em `servidor/app.mjs` com `iniciar()`, interface em `web/`,
  lógica em `nucleo/`). App desktop: Electron em `electron/` (servidor num processo filho com
  ELECTRON_RUN_AS_NODE; dados em Documentos\Engrenagem Studio via ENGRENAGEM_PROJETOS/SAIDA/ENV).
  `npm run empacotar` compila a interface e o servidor (sem TS em runtime); o instalador de Windows sai
  do workflow `.github/workflows/app-windows.yml` (Release `app-v<versão>`). Suba `version` no
  package.json para gerar uma Release nova.
  O Claude na plataforma usa a skill `roteiro` + o schema como prompt de sistema (`nucleo/claude.mjs`).
- Depois de mudar código: `npm run verificar` (sintaxe + tipos) e `npm run still -- exemplo` (olhe as
  imagens geradas). Se mexeu no servidor, suba `npm run app` e abra a interface antes de enviar.
- Fatos e manchetes sempre com fonte real. Nunca gerar pessoas reais ou logos no Gemini.
- Segredos só no `.env` (ignorado). Nunca commitar `.env` nem `projetos/*/narracao.*`.
