#!/usr/bin/env python3
"""
Valida os arquivos de conteudo do DOJO e gera o seed SQL das quests.

Uso, a partir da raiz do repositorio:
    python3 tools/validar_conteudo.py

Se tudo estiver certo, escreve db/seed_quests.sql com as quests
prontas para colar no SQL Editor do Supabase.
"""

import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CONTEUDO = RAIZ / "content"
SAIDA_SQL = RAIZ / "db" / "seed_quests.sql"

RARIDADES = {"comum", "incomum", "raro", "epico", "lendario"}
TIPOS_BLOCO = {"texto", "codigo", "saida", "dica", "aviso",
               "analogia", "tabela", "dissecacao", "pratica", "solucao", "resumo",
               "previsao"}

erros = []
avisos = []


def erro(msg):
    erros.append(msg)


def carregar(caminho):
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        erro(f"{caminho.name}: JSON invalido na linha {e.lineno} — {e.msg}")
        return None


def validar_quest(q, arquivo, slugs_vistos):
    ident = q.get("slug", "<sem slug>")

    for campo in ("slug", "titulo", "raridade", "xp", "licao", "prova"):
        if campo not in q:
            erro(f"{arquivo}: quest '{ident}' sem o campo '{campo}'")
            return

    if q["slug"] in slugs_vistos:
        erro(f"{arquivo}: slug repetido '{q['slug']}' (ja usado em {slugs_vistos[q['slug']]})")
    else:
        slugs_vistos[q["slug"]] = arquivo

    if q["raridade"] not in RARIDADES:
        erro(f"{arquivo}: quest '{ident}' com raridade invalida '{q['raridade']}'")

    if not isinstance(q["xp"], int) or q["xp"] <= 0:
        erro(f"{arquivo}: quest '{ident}' com xp invalido ({q['xp']!r})")

    if not q["licao"]:
        erro(f"{arquivo}: quest '{ident}' com licao vazia")
    for i, bloco in enumerate(q["licao"]):
        if bloco.get("tipo") not in TIPOS_BLOCO:
            erro(f"{arquivo}: quest '{ident}', bloco {i}: tipo invalido '{bloco.get('tipo')}'")
        if not bloco.get("conteudo", "").strip():
            erro(f"{arquivo}: quest '{ident}', bloco {i}: conteudo vazio")

    # blocos de previsao precisam de opcoes, gabarito e comentario
    for i, bloco in enumerate(q["licao"]):
        if bloco.get("tipo") != "previsao":
            continue
        rot = f"{arquivo}: quest '{ident}', previsao no bloco {i}"
        ops = bloco.get("opcoes", [])
        if len(ops) < 2:
            erro(f"{rot}: precisa de pelo menos 2 opcoes")
        if len(set(ops)) != len(ops):
            erro(f"{rot}: opcoes repetidas")
        c = bloco.get("correta")
        if not isinstance(c, int) or not (0 <= c < len(ops)):
            erro(f"{rot}: gabarito fora do intervalo (correta={c!r})")
        if not bloco.get("comentario", "").strip():
            erro(f"{rot}: sem comentario")

    # etapas: continuas, sem buraco e cobrindo todos os blocos
    etapas = q.get("etapas")
    if etapas:
        esperado = 0
        for e in etapas:
            if not e.get("titulo", "").strip():
                erro(f"{arquivo}: quest '{ident}': etapa sem titulo")
            if e.get("de") != esperado:
                erro(f"{arquivo}: quest '{ident}': etapa '{e.get('titulo')}' "
                     f"comeca em {e.get('de')} mas a anterior parou em {esperado - 1}")
                break
            if not isinstance(e.get("ate"), int) or e["ate"] < e["de"]:
                erro(f"{arquivo}: quest '{ident}': etapa '{e.get('titulo')}' com intervalo invalido")
                break
            esperado = e["ate"] + 1
        else:
            if esperado != len(q["licao"]):
                erro(f"{arquivo}: quest '{ident}': etapas cobrem {esperado} blocos "
                     f"mas a licao tem {len(q['licao'])}")

    if len(q["prova"]) < 3:
        avisos.append(f"{arquivo}: quest '{ident}' tem so {len(q['prova'])} pergunta(s)")

    for i, p in enumerate(q["prova"]):
        rotulo = f"{arquivo}: quest '{ident}', pergunta {i + 1}"
        if not p.get("pergunta", "").strip():
            erro(f"{rotulo}: enunciado vazio")
        alts = p.get("alternativas", [])
        if len(alts) < 2:
            erro(f"{rotulo}: precisa de pelo menos 2 alternativas")
        if len(set(alts)) != len(alts):
            erro(f"{rotulo}: alternativas repetidas")
        correta = p.get("correta")
        if not isinstance(correta, int) or not (0 <= correta < len(alts)):
            erro(f"{rotulo}: gabarito fora do intervalo (correta={correta!r})")
        if not p.get("explicacao", "").strip():
            erro(f"{rotulo}: sem explicacao")


def sql_texto(s):
    return "'" + s.replace("'", "''") + "'"


def main():
    if not CONTEUDO.is_dir():
        print(f"ERRO: pasta nao encontrada: {CONTEUDO}")
        return 1

    trilha_path = CONTEUDO / "trilha.json"
    trilha = carregar(trilha_path) if trilha_path.exists() else None
    if trilha is None:
        erro("content/trilha.json ausente ou invalido")

    slugs_vistos = {}
    linhas_sql = []
    total_quests = 0

    modulos = sorted(CONTEUDO.glob("modulo-*/_modulo.json"))
    if not modulos:
        erro("nenhum arquivo modulo-*/_modulo.json encontrado em content/")

    for caminho in modulos:
        mod = carregar(caminho)
        if mod is None:
            continue
        for campo in ("slug", "titulo", "ordem", "quests"):
            if campo not in mod:
                erro(f"{caminho.name}: modulo sem o campo '{campo}'")
        for ordem, entrada in enumerate(mod.get("quests", []), start=1):
            # a quest completa vive no proprio arquivo; o indice so aponta
            arq = caminho.parent / (entrada["slug"] + ".json")
            if not arq.exists():
                erro(f"{caminho.parent.name}: indice cita '{entrada['slug']}' "
                     f"mas o arquivo {arq.name} nao existe")
                continue
            q = carregar(arq)
            if q is None:
                continue
            # indice e arquivo precisam concordar
            for campo in ("titulo", "raridade", "xp"):
                if entrada.get(campo) != q.get(campo):
                    erro(f"{caminho.parent.name}: '{entrada['slug']}' tem {campo} "
                         f"diferente no indice ({entrada.get(campo)!r}) "
                         f"e no arquivo ({q.get(campo)!r})")
            validar_quest(q, arq.name, slugs_vistos)
            total_quests += 1
            if not erros:
                linhas_sql.append(
                    "  ({slug}, {mod}, {titulo}, {rar}, {xp}, {ordem})".format(
                        slug=sql_texto(q["slug"]),
                        mod=sql_texto(mod["slug"]),
                        titulo=sql_texto(q["titulo"]),
                        rar=sql_texto(q["raridade"]),
                        xp=q["xp"],
                        ordem=ordem,
                    )
                )

    # conferir se a trilha aponta para modulos que existem
    if trilha:
        no_disco = {p.parent.name for p in modulos}
        for m in trilha.get("modulos", []):
            if m.get("status") == "pronto" and m["slug"] not in no_disco:
                erro(f"trilha.json: modulo '{m['slug']}' marcado como pronto mas o arquivo nao existe")

    for a in avisos:
        print("AVISO:", a)
    for e in erros:
        print("ERRO:", e)

    if erros:
        print(f"\n{len(erros)} erro(s). Nada foi gerado.")
        return 1

    SAIDA_SQL.parent.mkdir(parents=True, exist_ok=True)
    SAIDA_SQL.write_text(
        "-- Gerado por tools/validar_conteudo.py — nao edite a mao.\n"
        "-- Cadastra/atualiza as quests no banco. Pode rodar quantas vezes quiser.\n\n"
        "insert into public.quests (slug, module, title, rarity, xp, sort_order)\n"
        "values\n"
        + ",\n".join(linhas_sql)
        + "\non conflict (slug) do update set\n"
        "  module     = excluded.module,\n"
        "  title      = excluded.title,\n"
        "  rarity     = excluded.rarity,\n"
        "  xp         = excluded.xp,\n"
        "  sort_order = excluded.sort_order;\n",
        encoding="utf-8",
    )

    print(f"OK: {len(modulos)} modulo(s), {total_quests} quest(s) validadas.")
    print(f"Gerado: {SAIDA_SQL.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
