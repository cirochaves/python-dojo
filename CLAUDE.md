# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

O DOJO é uma plataforma gamificada de ensino de Python , feita de HTML/CSS/JS estáticos servidos direto do disco, com Supabase como backend. O código, os comentários e o conteúdo são em português — mantenha esse idioma ao editar.

## Comandos

```bash
# servir o site (não há build — os arquivos são servidos como estão)
python3 -m http.server 8000

# validar todo o conteúdo E regerar db/seed_quests.sql
python3 tools/validar_conteudo.py

# executar os exemplos de código das lições e comparar com a saída declarada
python3 tools/conferir_exemplos.py
```

Não há npm, bundler, linter nem suíte de testes. Os dois scripts em `tools/` são a única verificação automatizada; rode ambos depois de mexer em `content/`. Ambos saem com código 1 em caso de falha.

## Arquitetura

### Sem build, escopo global, ordem de scripts importa

Cada página carrega seus scripts por `<script src>` na ordem certa e eles se comunicam por variáveis globais — não há módulos ES nem imports. `js/config.js` define `SUPABASE_URL`/`SUPABASE_ANON_KEY`; `js/markdown.js` define `MD`; `js/conteudo.js` define `Conteudo`; `js/fx.js` define `FX`. Só depois vem o script da página.

| Página | Script da página | O que faz |
|---|---|---|
| `index.html` | `js/auth.js` | login e cadastro |
| `app.html` | `js/app.js` | herói + mapa da senda |
| `quest.html` | `js/quest.js` | lição, prova e crédito de XP |

`auth.js`, `app.js` e `quest.js` declaram cada um seus próprios `db` e `$` no topo. Isso não colide porque nunca mais de um deles é carregado na mesma página — mas significa que adicionar um segundo script de página quebra tudo com `redeclaration of const`.

`js/config.js` é commitado com placeholders (`COLE_AQUI_...`) de propósito: a chave anon do Supabase é pública por natureza e quem protege os dados é o RLS. `auth.js` tem uma guarda no topo que detecta o placeholder, mostra um `alert` e dá `throw` — a página inteira fica inerte até `config.js` ser preenchido.

### O motor não conhece o conteúdo

A regra central do projeto: nada em `js/` sabe o que é uma quest específica. Todo o material didático vive em `content/` como JSON, e o motor apenas renderiza. Adicionar conteúdo nunca deveria exigir mexer em JavaScript.

O carregamento tem **duas camadas**, e a distinção importa:

```
content/trilha.json mapa dos círculos + lista dos 12 módulos (com status)
content/modulo-NN/_modulo.json índice do módulo: metadados leves de cada quest
content/modulo-NN/<slug>.json a quest completa: licao[] e prova[]
```

`carregarMapa` (`js/app.js`) carrega **apenas** `trilha.json` e os `_modulo.json` dos módulos com `status: "pronto"`. Os cards do mapa são montados a partir do índice. O arquivo completo da quest só é buscado quando o aluno abre `quest.html?q=<slug>`.

Consequência prática: uma quest citada no índice cujo arquivo ainda não existe **não quebra o mapa** — o card aparece normalmente e só falha ao ser aberto, com mensagem tratada em `quest.js`. Isso é intencional e permite transferir conteúdo aos poucos. Da mesma forma, `js/app.js` envolve cada `Conteudo.modulo()` em `try/catch` e degrada aquele módulo para "conteúdo indisponível" sem derrubar o resto. O único ponto que aborta o mapa inteiro é `trilha.json` falhar.

O índice **duplica** `titulo`, `raridade` e `xp` do arquivo da quest. É deliberado (o mapa não deve baixar quests inteiras), e `validar_conteudo.py` falha se os dois divergirem.

### XP nunca vem do navegador

Invariante de segurança do `db/schema.sql`. Toda escrita que concede XP passa por funções `security definer` chamadas via `db.rpc(...)`:

- `complete_quest(slug, score, max_score)` — valida existência, janela de tempo, faixa da nota e repetição; insere em `quest_completions` + `xp_events`
- `do_checkin()` — 1 por aluno por dia; devolve a sequência
- `update_my_name(nome)`

As policies de RLS liberam **leitura** para qualquer autenticado (turma de 9 pessoas: ranking e progresso são públicos entre elas), mas não há policy de escrita nas tabelas de XP — sem policy, ninguém escreve direto. O cliente não consegue inserir `xp_events` mesmo se tentar. `quest_completions` tem `unique (user_id, quest_id)`, e `complete_quest` converte a violação em `'quest ja concluida'`, tratada na UI de `quest.js`.

`xp_events` é um livro-razão: cada ganho é uma linha, e o trigger `on_xp_event_insert` atualiza `profiles.xp_total`/`level`. Nunca atualize `xp_total` à mão — insira um `xp_event`.

**A curva de nível está duplicada** em `db/schema.sql` (`level_for_xp`) e em `js/app.js` (`levelInfo`), com a fórmula `100*(n-1)²`. Mudar uma sem a outra faz a barra de XP divergir do banco.

### Fluxo de publicação de conteúdo

`db/seed_quests.sql` é **gerado** — o cabeçalho avisa, e editar à mão é perdido no próximo run:

1. editar/adicionar JSON em `content/`
2. `python3 tools/validar_conteudo.py` → valida tudo e reescreve `db/seed_quests.sql`
3. colar o SQL gerado no SQL Editor do Supabase (é idempotente: `on conflict (slug) do update`)

O banco guarda só a "casca" da quest (slug, título, raridade, xp) para poder referenciá-la em `quest_completions`. Lição e prova nunca vão para o banco.

### Blocos de lição

`licao` é um array de blocos `{tipo, conteudo}`. Adicionar um tipo novo exige tocar em **três** lugares: `TIPOS_BLOCO` em `tools/validar_conteudo.py`, `blocoHTML` em `js/quest.js` e a classe `.b-<tipo>` em `css/dojo.css`. Tipos atuais: `texto`, `codigo`, `saida`, `dica`, `aviso`, `analogia`, `tabela`, `dissecacao`, `pratica`, `solucao`, `resumo`.

`js/markdown.js` é um renderizador mínimo próprio (negrito, itálico, código, tabelas, cercas ```) que **escapa HTML antes de qualquer coisa** — mantenha essa ordem ao mexer nele.

### Camada de efeitos (`js/fx.js`)

`FX` concentra tudo que é decorativo: ambiente (névoa, brasas, vinheta), partículas, contagem de números, som por WebAudio e os ícones das quests. É puramente aditivo — se o arquivo não carregar, o site funciona sem brilho. Nada ali conhece conteúdo ou banco.

Dois pontos que não são óbvios:

- **Os ícones de quest são derivados, não declarados.** `FX.tema()` escolhe entre pergaminho/runa/poção/caveira/chama por palavra-chave em `slug` + `titulo`, com hash estável de fallback. A ordem da tabela `TEMAS` importa: `falha` é testado antes de `feitico` para que "quando-o-feitico-falha" vire caveira. Nenhum campo novo foi acrescentado aos JSON de conteúdo, e não deve ser.
- **`prefers-reduced-motion` é lido nos dois lados.** O CSS zera animação/transição e esconde as camadas de ambiente; o `fx.js` lê a mesma media query em `FX.reduz` e nem chega a criar partículas ou brasas, além de escrever números direto no valor final. Ao adicionar efeito novo, cubra os dois. O som é deliberadamente independente disso — tem botão próprio de mudo, persistido em `localStorage['dojo-mudo']`.

Um detalhe de CSS que já causou conflito: `.qcard` usa a propriedade `animation` para a cascata de entrada, então efeitos contínuos por raridade (como a aura da lendária) vão num pseudo-elemento, não no card.

### Exemplos de código quebrados de propósito

Várias lições ensinam a ler mensagens de erro e por isso contêm Python que **não compila** (parêntese aberto, `"Ana" = nome`, indentação inválida). Cada um vem precedido de um texto anunciando o erro e seguido de um bloco `saida` com o traceback. `conferir_exemplos.py` pula automaticamente blocos cujo `saida` contém `Error` ou cujo código usa `input(`. Não "conserte" esses exemplos, e não faça validação cega de sintaxe sobre `content/`.

## Decisões de conteúdo e produto

Estas são escolhas deliberadas, não acidentes de implementação. Ao criar ou revisar conteúdo, siga-as; ao mexer no motor, não as quebre sem combinar antes.

### Formato de quest

- **Etapas curtas, até 8 blocos cada.** A lição é fatiada em etapas (`etapas[]` no JSON) e mostrada uma por vez. Para **conteúdo novo, do módulo 02 em diante, o teto é de 8 blocos por etapa** — passou disso, quebre em duas. O módulo 01 foi escrito antes dessa regra e **fica como está**: 6 a 8 etapas por quest, com etapas de 3 a 13 blocos (média 7,4). Não refatie o módulo 01 para encaixar no teto; a regra vale daqui para a frente.
- **Previsões não valem XP e não persistem.** O bloco `previsao` é um convite a arriscar um palpite antes de ver a resposta. Não credita nada, não trava o avanço, e o palpite vive só em memória — sobrevive à navegação entre etapas, mas se perde ao recarregar. É de propósito: o valor está no ato de arriscar, não no placar.
- **A prova fica inteira no fim,** valendo o XP, com **60% de acerto como mínimo** para creditar. Quem não atinge, releia e refaz — o XP só é creditado uma vez, garantido pelo `unique (user_id, quest_id)` em `quest_completions`.

### Padrão de profundidade (obrigatório)

Toda quest precisa entregar, nesta lógica:

1. **Analogia antes da sintaxe** — o modelo mental vem primeiro; o código ilustra o modelo, não o contrário.
2. **Dissecação do primeiro exemplo** — o primeiro trecho de código é aberto peça por peça, sem pular nada por parecer óbvio.
3. **Três erros reais**, com a mensagem de erro **executada de verdade** e colada no bloco `saida`. Não invente traceback: rode e copie. É por isso que vários exemplos de lição não compilam de propósito.
4. **Prática guiada com solução comentada** — bloco `pratica` seguido de `solucao`, que fica fechado num `<details>` para o aluno tentar antes.
5. **Resumo em tabela** — o bloco `resumo` fecha a lição como cola consultável.

### Conteúdo original

**Livros são referência, nunca fonte de cópia.** O campo `referencia` em `trilha.json` (ex.: "Curso Intensivo de Python, caps. 1–2") aponta o assunto e a ordem — não é origem de texto. Toda lição, exemplo, analogia e pergunta é escrita do zero para o Dojo. Não reproduza trechos, exercícios ou sequências de exemplo de material de terceiros.

### Mecânica de engajamento

- **Gancho da próxima etapa no fim da atual.** Cada etapa tem um `gancho`; ao terminar a etapa *i*, o aluno vê o gancho de *i+1* como isca antes do botão Continuar. O `gancho[0]`, que não serve de isca para ninguém, é usado como chamada de abertura no cabeçalho da quest.
- **Progresso granular.** A etapa em que o aluno parou é salva por quest em `localStorage['dojo-etapa-<slug>']` e retomada na volta. Isso e o fatiamento existem para o mesmo fim: nunca devolver o aluno a um paredão de texto.
- **Retorno em menos de 10 segundos.** Nenhuma ação do aluno deve ficar sem resposta visível por mais que isso — daí as previsões respondendo na hora, o feedback imediato por pergunta na prova e a recompensa animada ao concluir.
- **Streak com escudos, não punição.** A sequência de check-ins deve perdoar faltas gastando um "escudo" acumulado, em vez de zerar e punir. **Ainda não implementado:** hoje `public.current_streak()` faz exatamente o oposto — percorre os dias para trás e para no primeiro buraco, zerando a sequência. Implementar escudos exige mexer nessa função e provavelmente numa tabela nova; até lá, não descreva a mecânica atual como se fosse perdoada.

## Estado atual

Módulo 01 completo (7 quests). `trilha.json` declara 12 módulos; os demais estão com `status` diferente de `pronto` e aparecem bloqueados no mapa. O schema já tem tabelas para masmorras, chefão de temporada, insígnias e arena — as features ainda não foram implementadas no front, e a escrita delas entra junto com cada uma, via RPC.
