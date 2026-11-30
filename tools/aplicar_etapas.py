#!/usr/bin/env python3
"""
Reorganiza as quests do modulo 1 em ETAPAS e insere blocos de PREVISAO.
Uso, a partir da raiz do repositorio:
    python3 tools/aplicar_etapas.py
E seguro rodar de novo: se a quest ja tem etapas, ela e pulada.
"""

import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PASTA = RAIZ / "content" / "modulo-01"

PREVISOES = {
    "m01-q02-nomes-de-poder": {
        7: {"conteudo": "Antes de rodar: `nome = \"Ana\"` e depois `print(\"nome\")` com aspas. O que sai?",
            "opcoes": ["Ana", "nome", "erro"],
            "correta": 1,
            "comentario": "Com aspas e texto literal. Sem aspas, Python busca o valor guardado sob aquele nome."},
        14: {"conteudo": "`xp = 100` e depois `xp = xp + 50`. Isso da erro, por ser impossivel em matematica?",
             "opcoes": ["Sim, da erro", "Nao: vira 150", "Nao: vira 100"],
             "correta": 1,
             "comentario": "Nao e uma equacao. Python calcula a direita primeiro (100+50) e so depois recola a etiqueta."},
        33: {"conteudo": "`print(pontos)` na linha 1 e `pontos = 10` na linha 2. Funciona?",
             "opcoes": ["Sim, Python le o arquivo todo antes", "Nao: NameError na linha 1"],
             "correta": 1,
             "comentario": "Python executa de cima para baixo e nao olha o futuro. Na linha 1 o nome ainda nao existe."},
        41: {"conteudo": "E `\"Ana\" = nome`, com os lados invertidos?",
             "opcoes": ["Funciona igual", "SyntaxError: o lado esquerdo tem que ser um nome"],
             "correta": 1,
             "comentario": "A prova mais direta de que `=` nao e igualdade: se fosse, os lados poderiam trocar."},
    },
    "m01-q03-tipos-de-essencia": {
        10: {"conteudo": "Antes de rodar: quanto da `\"42\" + \"1\"`?",
             "opcoes": ["43", "421", "erro"],
             "correta": 1,
             "comentario": "Sao duas strings, entao `+` gruda em vez de somar. Para somar seria preciso converter antes."},
        14: {"conteudo": "E `\"ha\" * 3`? Texto vezes numero.",
             "opcoes": ["TypeError", "hahaha", "ha3"],
             "correta": 1,
             "comentario": "Multiplicar texto por numero repete o texto. Parece curiosidade, mas vira um bug classico com input()."},
        24: {"conteudo": "`int(9.9)` — o que devolve?",
             "opcoes": ["10, arredondando", "9, cortando a parte decimal", "9.9"],
             "correta": 1,
             "comentario": "`int()` corta, nao arredonda. Para arredondar de verdade existe `round()`."},
        32: {"conteudo": "`print(\"nivel \" + 3)` — qual erro?",
             "opcoes": ["ValueError", "TypeError", "nenhum, imprime nivel 3"],
             "correta": 1,
             "comentario": "Os tipos sao incompativeis para o `+`. Python nao adivinha se voce quer somar ou grudar."},
    },
    "m01-q04-palavras-vivas": {
        8: {"conteudo": "Antes de rodar: `media = 7.35789` e `print(f\"{media:.1f}\")`. O que aparece?",
            "opcoes": ["7.35789", "7.4", "7.3"],
            "correta": 1,
            "comentario": "`.1f` limita a uma casa decimal e arredonda — 7.35789 vira 7.4."},
        23: {"conteudo": "`nome = \"dojo\"`, depois `nome.upper()`, depois `print(nome)`. O que sai?",
             "opcoes": ["DOJO", "dojo", "erro"],
             "correta": 1,
             "comentario": "Strings sao imutaveis: o metodo devolveu um texto novo e ninguem guardou. A variavel nao mudou."},
        36: {"conteudo": "`print(\"Ola, {nome}\")` sem o `f` antes das aspas. O que aparece?",
             "opcoes": ["Ola, Ana", "Ola, {nome}", "SyntaxError"],
             "correta": 1,
             "comentario": "Sem o `f`, as chaves sao texto comum e saem impressas literalmente. Sem erro, so saida errada."},
        40: {"conteudo": "`nivel = 3` e depois `nivel.upper()`. Qual erro?",
             "opcoes": ["TypeError", "AttributeError", "ValueError"],
             "correta": 1,
             "comentario": "AttributeError: aquele tipo nao possui esse recurso. Um int nao tem metodos de texto."},
    },
    "m01-q05-aritmetica-arcana": {
        7: {"conteudo": "Antes de rodar: `print(0.1 + 0.2)`. O que aparece exatamente?",
            "opcoes": ["0.3", "0.30000000000000004", "erro de precisao"],
            "correta": 1,
            "comentario": "Decimais sao guardados em base 2 e algumas fracoes nao tem representacao exata. Acontece em quase toda linguagem."},
        11: {"conteudo": "Quanto da `7 // 3`?",
             "opcoes": ["2.33", "2", "3"],
             "correta": 1,
             "comentario": "`//` divide e descarta a parte decimal. Nao arredonda: corta."},
        22: {"conteudo": "Quanto da `2 + 3 * 4`?",
             "opcoes": ["20", "14", "24"],
             "correta": 1,
             "comentario": "Multiplicacao vem antes da soma, como na matematica. Para obter 20 seriam precisos parenteses."},
        42: {"conteudo": "`print(2 ^ 10)` — o `^` e potencia em Python?",
             "opcoes": ["Sim, da 1024", "Nao: da 8, sem erro nenhum"],
             "correta": 1,
             "comentario": "O `^` e operador de bits. Resultado errado sem aviso e bem pior que um erro que interrompe."},
    },
    "m01-q06-a-voz-do-invocador": {
        13: {"conteudo": "A pessoa digita 5 em `quantidade = input(...)`. Depois vem `print(quantidade * 3)`. O que aparece?",
             "opcoes": ["15", "555", "TypeError"],
             "correta": 1,
             "comentario": "input() devolve texto, e texto vezes numero repete o texto. Nenhum erro, resposta errada."},
        17: {"conteudo": "Como se le `int(input(\"Idade: \"))`?",
             "opcoes": ["De fora para dentro: int primeiro", "De dentro para fora: input pega o texto, int converte"],
             "correta": 1,
             "comentario": "O que esta mais dentro roda primeiro. O input entrega a string, e o int a transforma em numero."},
        35: {"conteudo": "A pessoa digita 1.75 e o codigo e `int(input())`. O que acontece?",
             "opcoes": ["Vira 1", "Vira 2", "ValueError"],
             "correta": 2,
             "comentario": "`int()` so aceita texto de numero inteiro. Para decimais use `float()`."},
        39: {"conteudo": "`input(\"Nome: \")` sozinho, sem `nome =` na frente. Qual o problema?",
             "opcoes": ["Nenhum", "O valor digitado e descartado", "O programa nao pausa"],
             "correta": 1,
             "comentario": "O input roda e devolve o texto, mas sem atribuicao ninguem guarda. Sem variavel, nao ha memoria."},
    },
    "m01-q07-quando-o-feitico-falha": {
        4: {"conteudo": "Um traceback tem varias linhas. Por onde voce comeca a ler?",
            "opcoes": ["Pela primeira linha", "Pela ultima linha", "Pelo meio, onde esta o arquivo"],
            "correta": 1,
            "comentario": "A ultima linha traz o tipo do erro e a explicacao. Leia sempre de baixo para cima."},
        12: {"conteudo": "Seu programa nao imprime absolutamente nada, nem os prints do comeco. O que isso indica?",
             "opcoes": ["Erro de logica no meio", "SyntaxError: o programa nem chegou a rodar", "O computador travou"],
             "correta": 1,
             "comentario": "Erro de sintaxe e detectado antes da execucao. Procure aspas ou parenteses abertos."},
        18: {"conteudo": "`print(\"a\")` na linha 1 e `   print(\"b\")` com espacos na linha 2. Funciona?",
             "opcoes": ["Sim, espaco e ignorado", "Nao: IndentationError"],
             "correta": 1,
             "comentario": "Em Python o recuo tem significado sintatico. Espaco no inicio sem motivo e erro."},
        26: {"conteudo": "Um TypeError aparece e voce nao entende. Qual o primeiro passo?",
             "opcoes": ["Apagar a linha e reescrever", "Imprimir type() de cada variavel envolvida", "Reinstalar o Python"],
             "correta": 1,
             "comentario": "TypeError e quase sempre um valor que esta como texto sem voce perceber. Duas linhas de type() revelam."},
    },
}

ETAPAS = {
    "m01-q02-nomes-de-poder": [
        ("Etiqueta, nao caixinha", 0, 10, "O modelo mental que vale para o resto do curso."),
        ("Trocar o valor", 11, 15, "A etiqueta pode mudar de lugar a qualquer momento."),
        ("A conta impossivel", 16, 22, "Por que `x = x + 1` funciona em codigo e nao em matematica."),
        ("Como nomear", 23, 30, "Duas camadas de regra: a obrigatoria e a combinada."),
        ("Varios valores de uma vez", 31, 34, "Misturar texto e numero no print sem converter nada."),
        ("Usar antes de existir", 35, 43, "Os dois erros de nome que voce vai cometer hoje."),
        ("Os lados do igual", 44, 49, "A prova de que `=` nao significa igualdade."),
        ("Sua vez", 50, 53, "Monte a ficha de um heroi do zero."),
    ],
    "m01-q03-tipos-de-essencia": [
        ("Os quatro tipos", 0, 9, "Texto, inteiro, decimal e booleano — e o que cada um permite."),
        ("O mesmo sinal, dois sentidos", 10, 18, "Por que `+` as vezes soma e as vezes gruda."),
        ("Converter de um para outro", 19, 28, "int(), float() e str(): quando cada um serve."),
        ("Verdadeiro ou falso", 29, 34, "O tipo que parece inutil agora e move tudo no modulo 3."),
        ("Tipo errado, conteudo errado", 35, 47, "A diferenca fina entre TypeError e ValueError."),
        ("Sua vez", 48, 51, "Some valores que chegaram como texto."),
    ],
    "m01-q04-palavras-vivas": [
        ("Tres jeitos, um resultado", 0, 8, "Do jeito sofrido ao jeito moderno de montar texto."),
        ("Formatar numeros", 9, 12, "Duas casas decimais em vez de 33.33333333333333."),
        ("Metodos: ferramentas acopladas", 13, 24, "Por que se escreve `texto.upper()` e nao `upper(texto)`."),
        ("Strings nao mudam", 25, 34, "A armadilha silenciosa da imutabilidade."),
        ("Medir e procurar", 35, 38, "len() e o operador `in`."),
        ("Os tres tropecos", 39, 51, "Faltou o f, faltou o parentese, era um numero."),
        ("Sua vez", 52, 56, "Limpe um nome bagunçado vindo de formulario."),
    ],
    "m01-q05-aritmetica-arcana": [
        ("Os quatro obvios", 0, 10, "E duas surpresas escondidas na divisao."),
        ("Os tres que faltam", 11, 15, "Divisao inteira, resto e potencia."),
        ("Para que serve o resto", 16, 23, "Numero par, a cada N vezes, divisibilidade."),
        ("Quem vem primeiro", 24, 29, "Precedencia: a ordem que Python obedece."),
        ("Numeros grandes", 30, 35, "Underscore para ler e inteiros sem limite."),
        ("Zero, parenteses e o acento", 36, 48, "Tres erros, sendo um deles totalmente silencioso."),
        ("Sua vez", 49, 53, "Divida o espolio da missao entre o grupo."),
    ],
    "m01-q06-a-voz-do-invocador": [
        ("O programa que ouve", 0, 4, "input(): a ordem que pausa e espera."),
        ("A armadilha numero um", 5, 15, "O que input() devolve, e por que isso quebra contas."),
        ("Converter na entrada", 16, 25, "int(input()) lido de dentro para fora."),
        ("Limpar o que chega", 26, 31, "Usuario digita torto — e isso e previsivel."),
        ("Quando a conversao falha", 32, 43, "Os tres erros de entrada."),
        ("Sua vez", 44, 49, "Monte uma ficha a partir do que a pessoa digita."),
    ],
    "m01-q07-quando-o-feitico-falha": [
        ("Erro e diagnostico", 0, 3, "A leitura que separa quem trava de quem resolve."),
        ("Anatomia de um traceback", 4, 8, "Cada linha do relatorio, e por onde comecar."),
        ("O catalogo", 9, 12, "Os nove erros que aparecem no primeiro mes."),
        ("Antes ou durante", 13, 18, "O sinal que diz onde procurar sem pensar."),
        ("O erro so do Python", 19, 23, "Recuo no inicio da linha tem significado."),
        ("Metodo de depuracao", 24, 31, "Seis passos, e o que fazer quando nada faz sentido."),
        ("Sua vez", 32, 35, "Ache tres erros num programa quebrado."),
    ],
}


def aplicar(slug):
    caminho = PASTA / f"{slug}.json"
    if not caminho.exists():
        return f"AUSENTE  {slug}"
    q = json.loads(caminho.read_text(encoding="utf-8"))
    if "etapas" in q:
        return f"ja tinha etapas, pulei  {slug}"
    blocos = list(q["licao"])
    prevs = PREVISOES.get(slug, {})
    for idx in sorted(prevs, reverse=True):
        p = dict(prevs[idx])
        p["tipo"] = "previsao"
        blocos.insert(idx, p)
    q["licao"] = blocos
    etapas = [{"titulo": t, "de": d, "ate": a, "gancho": g}
              for t, d, a, g in ETAPAS[slug]]
    esperado = 0
    for e in etapas:
        if e["de"] != esperado:
            return f"ERRO  {slug}: etapa '{e['titulo']}' comeca em {e['de']}, esperava {esperado}"
        esperado = e["ate"] + 1
    if esperado != len(blocos):
        return f"ERRO  {slug}: etapas cobrem {esperado} blocos, a licao tem {len(blocos)}"
    q["etapas"] = etapas
    caminho.write_text(json.dumps(q, ensure_ascii=False, indent=2), encoding="utf-8")
    return f"OK  {slug}: {len(blocos)} blocos, {len(etapas)} etapas, {len(prevs)} previsoes"


def main():
    if not PASTA.is_dir():
        print(f"ERRO: pasta nao encontrada: {PASTA}")
        return 1
    houve_erro = False
    for slug in ETAPAS:
        r = aplicar(slug)
        print(r)
        if r.startswith("ERRO"):
            houve_erro = True
    print("\nAgora rode: python3 tools/validar_conteudo.py")
    return 1 if houve_erro else 0


if __name__ == "__main__":
    sys.exit(main())
