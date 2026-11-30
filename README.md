# Python Dojo

Plataforma gamificada para aprender Python, com visual de RPG de fantasia sombria. O aluno percorre uma trilha de módulos, abre "quests" (lições em etapas curtas), arrisca previsões, faz a prova final e ganha XP, nível e posição no ranking da turma.

> Projeto pessoal, escrito do zero, usado por uma turma pequena de estudo. Este repositório é uma cópia pública sem as credenciais do banco: para rodar, use o seu próprio projeto no Supabase.

## O que tem de interessante

- **O motor não conhece o conteúdo.** Todo o material didático fica em `content/` como JSON. O JavaScript só renderiza; acrescentar uma quest nunca exige mexer em código.
- **XP nunca vem do navegador.** Toda escrita que concede XP passa por funções `security definer` no Postgres (`complete_quest`, `do_checkin`) chamadas via RPC. As tabelas de XP não têm policy de escrita no RLS, então o cliente não consegue se dar pontos nem se tentar. `xp_events` funciona como livro-razão, e um trigger atualiza o total e o nível.
- **Conteúdo validado por script.** `tools/validar_conteudo.py` confere todos os JSON e gera o `db/seed_quests.sql`. `tools/conferir_exemplos.py` executa os exemplos de código das lições e compara com a saída declarada.
- **Carregamento em duas camadas.** O mapa baixa só os índices dos módulos; a quest completa só é buscada ao abrir. Um módulo com problema degrada sozinho, sem derrubar o resto.
- **Pedagogia definida no projeto:** analogia antes da sintaxe, dissecação do primeiro exemplo, três erros reais com o traceback executado de verdade, prática guiada com solução recolhida e resumo em tabela.
- **Acessibilidade:** respeita `prefers-reduced-motion` no CSS e no JavaScript; efeitos e som são uma camada separada (`js/fx.js`) que pode falhar sem quebrar o site.

## Arquitetura

```mermaid
flowchart LR
    A[content/*.json<br/>lições e provas] -->|validar_conteudo.py| S[db/seed_quests.sql]
    S --> DB[(Supabase Postgres<br/>RLS + funções security definer)]
    A --> F[Front estático<br/>HTML, CSS, JS]
    F -->|login, leitura| DB
    F -->|db.rpc complete_quest / do_checkin| DB
```

| Página | Script | Função |
| --- | --- | --- |
| `index.html` | `js/auth.js` | Login e cadastro |
| `app.html` | `js/app.js` | Herói, nível e mapa da trilha |
| `quest.html` | `js/quest.js` | Lição em etapas, prova e crédito de XP |

## Como rodar

1. Crie um projeto no [Supabase](https://supabase.com) e rode `db/schema.sql` no SQL Editor.
2. Rode `python3 tools/validar_conteudo.py` e cole o `db/seed_quests.sql` gerado no SQL Editor.
3. Preencha `js/config.js` com a URL e a chave anon do seu projeto.
4. Sirva os arquivos:

```bash
python3 -m http.server 8000
```

Depois de mexer em `content/`, rode os dois scripts de `tools/`.

## Estado atual

Módulo 01 completo (7 quests) e módulo 02 em andamento. O banco já tem tabelas para masmorras, chefão de temporada, insígnias e arena, que ainda não chegaram ao front.

## Stack

HTML · CSS · JavaScript (sem build) · Supabase (Postgres, Auth, RLS, RPC) · Python (scripts de validação)

---

Feito por [Ciro Chaves](https://www.linkedin.com/in/cirochavesdev).
