# Engrenagem Studio

Estúdio de produção de vídeos do canal **Engrenagem** ("como o mundo funciona por dentro"):
roteiro estruturado → assets (Gemini/Pexels) → narração do criador → montagem automática (Remotion).
O usuário fala português; responda em PT-BR.

- Fluxo completo: skill `produzir-video`. Roteiro: skill `roteiro`. Ideias: skill `pauta`.
- Formato do roteiro (fonte da verdade): `src/schema/roteiro.ts`. Projetos em `projetos/<slug>/`.
- Identidade visual (cores, fontes, estilo dos prompts do Gemini): `src/brand/theme.ts`.
- Templates de cena: `src/templates/`. Personagem Nino (SVG animado): `src/components/Nino.tsx`.
- Novo tipo de visual = adicionar no schema + criar template + incluir no switch de `src/Video.tsx`
  + documentar na tabela da skill `roteiro`.
- Plataforma web: `npm run app` (servidor em `servidor/`, interface em `web/`, lógica em `nucleo/`).
  O Claude na plataforma usa a skill `roteiro` + o schema como prompt de sistema (`nucleo/claude.mjs`).
- Depois de mudar código: `npm run typecheck` e `npm run still -- exemplo` (olhe as imagens geradas).
- Fatos e manchetes sempre com fonte real. Nunca gerar pessoas reais ou logos no Gemini.
- Segredos só no `.env` (ignorado). Nunca commitar `.env` nem `projetos/*/narracao.*`.
