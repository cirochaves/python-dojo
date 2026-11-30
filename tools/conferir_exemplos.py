#!/usr/bin/env python3
"""Executa os blocos de codigo das licoes e compara com a saida declarada."""
import json, pathlib, re, subprocess, sys, tempfile

RAIZ = pathlib.Path(__file__).resolve().parent.parent
falhas = 0
checados = 0
pulados = []

for caminho in sorted((RAIZ / "content").glob("modulo-*/m*.json")):
    for q in [json.loads(caminho.read_text(encoding="utf-8"))]:
        blocos = q["licao"]
        for i, b in enumerate(blocos):
            if b["tipo"] not in ("codigo", "solucao"):
                continue
            prox = blocos[i + 1] if i + 1 < len(blocos) else None
            if not prox or prox["tipo"] != "saida":
                continue
            codigo = b["conteudo"]
            esperado = prox["conteudo"]
            # exemplos com input() ou que ilustram erro sao conferidos a mao
            if "input(" in codigo or "Error" in esperado:
                pulados.append(f"{q['slug']} bloco {i}")
                continue
            with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False,
                                             encoding="utf-8") as f:
                f.write(codigo)
                tmp = f.name
            r = subprocess.run([sys.executable, tmp], capture_output=True, text=True)
            checados += 1
            # enderecos de memoria (0x7f...) mudam a cada execucao: normaliza
            norm = lambda t: re.sub(r"0x[0-9a-f]+", "0xADDR", t)
            obtido = norm(r.stdout.rstrip("\n"))
            esperado = norm(esperado)
            if r.returncode != 0:
                print(f"FALHA (erro ao rodar) {q['slug']} bloco {i}:\n{r.stderr.strip()}")
                falhas += 1
            elif obtido != esperado:
                print(f"FALHA (saida diferente) {q['slug']} bloco {i}")
                print(f"  esperado: {esperado!r}")
                print(f"  obtido:   {obtido!r}")
                falhas += 1

print(f"\n{checados} exemplo(s) executados, {falhas} falha(s).")
print(f"{len(pulados)} conferido(s) a mao (input/erro): {', '.join(pulados) or '-'}")
sys.exit(1 if falhas else 0)
