---
name: roteiro
description: Escreve o roteiro estruturado de um vídeo do canal Engrenagem (narração + visual de cada cena + assets a gerar), no formato projetos/<projeto>/roteiro.json. Use quando o usuário pedir "escreve o roteiro", "roteiro sobre X", "transforma essa ideia em vídeo", "reescreve a cena 4", ou na etapa de roteiro de /produzir-video.
---

# Roteiro estruturado — canal Engrenagem

O canal **Engrenagem** ("como o mundo funciona por dentro") faz vídeos documentais curiosos,
narrados pelo próprio criador, em PT-BR. Linguagem visual guiada por tipografia e design: letterings
(frases-chave em destaque), números e gráficos animados, ilustrações editoriais, misturados com trechos
documentais (imagens reais, manchetes).

O roteiro **não é só texto**: cada cena diz o que é falado **e** o que aparece na tela, inclusive
quais assets gerar e onde. O formato é validado por `src/schema/roteiro.ts` — leia esse arquivo
antes de escrever, ele é a fonte da verdade.

## Antes de escrever

1. Pergunte (se não souber): tema, ângulo/tese, duração alvo, público. Uma pergunta de cada vez.
2. **Pesquise de verdade** (WebSearch/WebFetch). Todo número, data e manchete precisa de fonte com link.
   Guarde as fontes em `metadados.fontes`. Se não achar fonte, não use o dado.
3. Monte a estrutura antes do texto e mostre ao usuário em tópicos curtos:
   - **Gancho (0–15 s):** pergunta ou fato surpreendente + promessa do que o vídeo vai revelar.
   - **Capítulos (3–6):** cada um responde uma pergunta e termina abrindo a próxima (loop de curiosidade).
   - **Virada:** o "na verdade é mais complexo" — o segundo motivo, o lado que ninguém conta.
   - **Fecho:** amarra com o gancho, conclusão memorável, CTA curto e natural.

## Regras de escrita (narração)

- Fala, não texto: frases curtas, ordem direta, "você". Escreva números como se fala quando isso
  ajudar a leitura ("setenta e seis por cento"); o visual mostra o algarismo.
- Uma ideia por cena. Cena = 1 a 3 frases, ~4 a 12 segundos (≈ 2,6 palavras por segundo).
- Troque de visual a cada 4–8 s no ilustrado e a cada 2–5 s no documental. Se uma ideia é longa,
  quebre em várias cenas com visuais diferentes.
- Ritmo ~150 palavras/minuto. 10 min ≈ 1.500 palavras ≈ 120–160 cenas.
- `nota_gravacao` para ênfases, pausas e tom. Ela aparece no teleprompter.

## Escolhendo o visual de cada cena

| Quando a narração… | modo | visual.tipo |
|---|---|---|
| frase-chave, provocação, pergunta, virada, conclusão, citação, conselho | ilustrado (ou documental, fundo escuro) | `lettering` — a frase toma o centro da tela. `texto` curto (até ~10 palavras, não precisa repetir a narração inteira), `destaque` (palavras exatamente como no texto), `estilo`: `impacto` (1–4 palavras gigantes), `frase`, `pergunta` ("?" gigante ao fundo), `citacao` (aspas + atribuição em `apoio`); `apoio` = linha pequena acima ("SEGUNDO O IBGE", "DEFESA 1") |
| explica um conceito com metáfora (livro gigante, gangorra, prateleira vazia) | ilustrado | `lettering` com `objeto` (gemini) ao lado, ou `imagem` (gemini) |
| cita UM número marcante | ilustrado ou documental | `numero_grande` |
| compara 2–6 valores | ilustrado | `comparacao` |
| abre um capítulo | ilustrado | `titulo_capitulo` |
| fala de um lugar, empresa, evento real, pessoas reais | documental | `imagem` (pexels) ou `video` (pexels); use `efeitos` (`desfoque`, `pb`, `escurecer`) para clima ou para destacar texto por cima |
| cita uma notícia | documental | `card_manchete` — **só notícia real, com `url`**. Prefira um `fundo` com vídeo do assunto (`{asset: {fonte: pexels, busca, midia: "video"}, efeitos}`); o padrão é desfocado, P&B e escurecido |

Efeitos sonoros são automáticos (whoosh nas transições de modo e capítulo, pop/clique quando
elementos entram, papel + marca-texto no card de manchete, impacto no título de capítulo, sino no
número grande, sons de saída quando o texto sai). Use `"sons": "nenhum"` numa cena em que
o silêncio dá mais peso (revelação séria, dado chocante). Volume geral em `roteiro.sons.volume`
(padrão 0.4) e `roteiro.sons.ativo: false` desliga tudo.

O canal é guiado por tipografia e design: o lettering é o recurso principal do modo ilustrado.
Varie os estilos (não repita o mesmo estilo em cenas seguidas) e use `impacto` com parcimônia, nos
momentos mais fortes. Em cena de lettering não use `texto_tela` (o lettering já é o texto).

Mistura recomendada: ~60–70% ilustrado, 30–40% documental. Abra com o mais forte visualmente.

## Assets (quem decide é o roteiro)

Todo asset tem `id` único (`c07-caixa-leite`), `fonte` e:
- `gemini` → `prompt` em **inglês**, descrevendo só o conteúdo (objeto, cena, composição).
  NÃO descreva estilo, cores ou "flat vector": o estilo do canal é anexado automaticamente
  (`src/brand/theme.ts → estiloGemini`). Sem texto/letras na imagem (o texto entra pelo Remotion).
  Para `objeto` ao lado do lettering: um único objeto isolado.
- `pexels` → `busca` em **inglês**, 2–5 palavras concretas ("container ship port aerial").
- `arquivo` → o usuário vai fornecer; descreva em `prompt` o que deve ser.
Prefira templates (lettering, número, comparação) a gerar imagem: mais barato e consistente.
Pessoas reais, logos e marcas: nunca gerar no Gemini; use pexels/arquivo ou evite.

## Estilo de título do canal

Títulos dramáticos, com conflito e consequência, no tom de manchete de documentário:
- **Verbo forte e afirmação ousada:** "A Shopee matou a Black Friday", "O Bitcoin derreteu".
- **Fato concreto + pergunta que abre a curiosidade:** "Bitcoin derreteu: o menor preço em 2 anos. Hora de comprar ou esperar mais?"
- **Vilão, vítima ou virada:** quem ganhou, quem perdeu, o que ninguém percebeu.
- Números específicos sempre que existirem ("90% mais caro", "o maior IPO da história").
- Até ~70 caracteres na versão principal; ofereça 3–5 variações.

Limites (credibilidade é o ativo do canal):
- A afirmação do título precisa ser sustentada pelo vídeo e pelas fontes. Dramatizar, sim; inventar, não.
- Metáforas como "matou" e "derreteu" são aceitáveis quando os dados apontam na mesma direção.
- Em temas de investimento, a pergunta ("hora de comprar?") é respondida com contexto e história,
  nunca com recomendação de compra ou venda. Diga isso no vídeo.

O gancho dos primeiros 15 s segue o mesmo tom do título: entregue logo a afirmação forte e
prometa a explicação.

## Saída

1. Escreva `projetos/<projeto>/roteiro.json` (slug curto em minúsculas, sem acento).
2. Preencha `metadados`: 3–5 títulos no estilo dramático do canal (seção abaixo), descrição com
   capítulos e fontes, tags, 2–3 ideias de thumbnail.
3. Rode `npm run validar -- <projeto>` e corrija até passar sem avisos.
4. Rode `npm run still -- <projeto>` e olhe as imagens de `out/<projeto>-storyboard/` para revisar.
5. Mostre ao usuário: estrutura, duração estimada, nº de assets a gerar por fonte e os avisos.

Ao editar uma cena existente, preserve `tempo`/`palavras` das outras cenas; se mudar a narração de
uma cena já sincronizada, avise que é preciso regravar aquele trecho e rodar `npm run sincronizar`.
