// DOJO — carregamento dos arquivos de conteúdo.
// O motor nunca conhece o conteúdo: só lê estes arquivos.
//
// Estrutura na pasta content/:
//   trilha.json                 mapa dos círculos e módulos
//   modulo-01/_modulo.json      título do módulo + índice das quests (leve)
//   modulo-01/<slug>.json       uma quest completa por arquivo
//
// O mapa carrega só os índices; a quest inteira só é buscada
// quando o aluno abre ela.

const Conteudo = (function () {
  const cache = {};

  async function json(caminho) {
    if (cache[caminho]) return cache[caminho];
    const r = await fetch(caminho);
    if (!r.ok) throw new Error('Não consegui carregar ' + caminho + ' (' + r.status + ')');
    const dados = await r.json();
    cache[caminho] = dados;
    return dados;
  }

  async function trilha() {
    return json('content/trilha.json');
  }

  // índice do módulo: metadados + lista resumida de quests (sem lição nem prova)
  async function modulo(slug) {
    return json('content/' + slug + '/_modulo.json');
  }

  // uma quest completa, com lição e prova
  async function questDoModulo(slugModulo, slugQuest) {
    return json('content/' + slugModulo + '/' + slugQuest + '.json');
  }

  // Procura a quest pelo slug nos módulos marcados como prontos.
  // Devolve { quest, modulo } ou null.
  async function quest(slugQuest) {
    const t = await trilha();
    const prontos = t.modulos.filter(function (m) { return m.status === 'pronto'; });
    for (let i = 0; i < prontos.length; i++) {
      const mod = await modulo(prontos[i].slug);
      const naLista = mod.quests.some(function (q) { return q.slug === slugQuest; });
      if (naLista) {
        const completa = await questDoModulo(prontos[i].slug, slugQuest);
        return { quest: completa, modulo: mod };
      }
    }
    return null;
  }

  return {
    trilha: trilha,
    modulo: modulo,
    quest: quest,
    questDoModulo: questDoModulo
  };
})();

if (typeof module !== 'undefined') { module.exports = Conteudo; }
