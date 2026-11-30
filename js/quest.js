// DOJO — tela da quest: lição, prova e XP.

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);

let QUEST = null;
let indice = 0;      // pergunta atual
let acertos = 0;
let respondida = false;

// ---------- etapas da lição ----------
// A lição é mostrada em fatias: cada etapa é {titulo, de, ate, gancho},
// com `de` e `ate` inclusivos apontando para índices de QUEST.licao.
// Quest sem o campo `etapas` cai numa etapa única com a lição inteira.
let ETAPAS = [];
let etapaAtual = 0;
// palpites já dados nos blocos de previsão, por índice global do bloco:
// mantém a revelação ao navegar entre etapas
const previsoes = {};

// ---------- blocos da lição ----------

const ROTULO = {
  analogia: 'Modelo mental',
  dica: 'Dica',
  aviso: 'Atenção',
  dissecacao: 'Peça por peça',
  pratica: 'Sua vez',
  resumo: 'Cola da lição'
};

// Bloco de previsão: o aluno arrisca um palpite antes de ver a resposta.
// Não vale XP e não trava o avanço — é só para criar expectativa.
// `idx` é o índice do bloco dentro de QUEST.licao, usado para lembrar
// o palpite quando a etapa é remontada.
function previsaoHTML(b, idx) {
  const escolhido = previsoes[idx];
  const feita = escolhido !== undefined;
  const opcoes = b.opcoes || [];

  const botoes = opcoes.map(function (o, i) {
    let cls = 'prev-opt';
    if (feita) {
      if (i === b.correta) cls += ' certa';
      else if (i === escolhido) cls += ' errada';
    }
    return '<button class="' + cls + '" type="button" data-i="' + i + '"' +
      (feita ? ' disabled' : '') + '>' +
      '<span class="altletra">' + 'ABCDE'[i] + '</span>' +
      '<span class="alttexto">' + MD.inline(o) + '</span></button>';
  }).join('');

  const certo = feita && escolhido === b.correta;
  const fb = feita
    ? '<div class="prev-fb ' + (certo ? 'ok' : 'nao') + '"><strong>' +
      (certo ? 'Você previu certo.' : 'Não era essa.') + '</strong> ' +
      MD.inline(b.comentario || '') + '</div>'
    : '<div class="prev-fb hide"></div>';

  return '<div class="bloco b-previsao" data-prev="' + idx + '">' +
    '<span class="btag">Arrisque um palpite</span>' +
    '<div class="prev-perg">' + MD.render(b.conteudo) + '</div>' +
    '<div class="prev-opcoes">' + botoes + '</div>' + fb +
    '<p class="prev-nota">Palpite não vale XP — serve para você testar sua intuição.</p></div>';
}

function blocoHTML(b, idx) {
  const t = b.tipo;

  if (t === 'previsao') {
    return previsaoHTML(b, idx);
  }
  if (t === 'codigo') {
    return '<div class="bloco b-codigo"><span class="btag">python</span>' +
      '<pre class="cod"><code>' + MD.escapar(b.conteudo) + '</code></pre></div>';
  }
  if (t === 'saida') {
    return '<div class="bloco b-saida"><span class="btag">saída</span>' +
      '<pre class="cod out"><code>' + MD.escapar(b.conteudo) + '</code></pre></div>';
  }
  if (t === 'solucao') {
    return '<details class="bloco b-solucao"><summary>Ver solução comentada</summary>' +
      '<pre class="cod"><code>' + MD.escapar(b.conteudo) + '</code></pre></details>';
  }
  if (t === 'texto') {
    return '<div class="bloco b-texto">' + MD.render(b.conteudo) + '</div>';
  }
  if (t === 'tabela' || t === 'resumo') {
    return '<div class="bloco b-' + t + '">' +
      (t === 'resumo' ? '<span class="btag">' + ROTULO.resumo + '</span>' : '') +
      MD.render(b.conteudo) + '</div>';
  }
  // analogia, dica, aviso, dissecacao, pratica
  return '<div class="bloco b-' + t + '"><span class="btag">' +
    (ROTULO[t] || t) + '</span>' + MD.render(b.conteudo) + '</div>';
}

function montarLicao() {
  $('qselo').textContent = QUEST.raridade;
  $('qselo').className = 'selo r-' + QUEST.raridade;
  $('qtitulo').textContent = QUEST.titulo;
  $('qresumo').textContent = QUEST.resumo || '';
  $('qtdperg').textContent = QUEST.prova.length;

  ETAPAS = normalizarEtapas();
  $('etapa-nav').classList.toggle('hide', ETAPAS.length < 2);

  // O gancho da primeira etapa não serve de isca para ninguém (a isca é
  // sempre a da etapa seguinte), então vira a chamada de abertura da quest.
  const chamada = ETAPAS.length > 1 ? (ETAPAS[0].gancho || '') : '';
  $('qchamada').textContent = chamada;
  $('qchamada').classList.toggle('hide', !chamada);

  irParaEtapa(etapaSalva(), 'frente');
}

// Aceita a quest com ou sem `etapas`; descarta faixas inválidas em vez de
// quebrar a tela, e cai numa etapa única se sobrar nada.
function normalizarEtapas() {
  const n = QUEST.licao.length;
  const brutas = Array.isArray(QUEST.etapas) ? QUEST.etapas : [];
  const boas = brutas.filter(function (e) {
    return e && Number.isInteger(e.de) && Number.isInteger(e.ate) &&
      e.de >= 0 && e.ate < n && e.de <= e.ate;
  });
  if (!boas.length) return [{ titulo: '', de: 0, ate: n - 1, gancho: '' }];
  return boas;
}

// ---------- progresso salvo (localStorage, por slug) ----------

function chaveEtapa() { return 'dojo-etapa-' + QUEST.slug; }

function etapaSalva() {
  try {
    const v = parseInt(localStorage.getItem(chaveEtapa()), 10);
    if (isNaN(v)) return 0;
    return Math.max(0, Math.min(ETAPAS.length - 1, v));   // conteúdo pode ter encolhido
  } catch (e) { return 0; }
}

function salvarEtapa(i) {
  try { localStorage.setItem(chaveEtapa(), String(i)); } catch (e) { /* sem storage: segue sem lembrar */ }
}

function limparEtapa() {
  try { localStorage.removeItem(chaveEtapa()); } catch (e) { /* idem */ }
}

// ---------- navegação entre etapas ----------

function irParaEtapa(i, direcao) {
  etapaAtual = Math.max(0, Math.min(ETAPAS.length - 1, i));
  salvarEtapa(etapaAtual);

  const etapa = ETAPAS[etapaAtual];
  const ultima = etapaAtual === ETAPAS.length - 1;
  const total = ETAPAS.length;

  // fatia da lição correspondente a esta etapa, com o índice global preservado
  FX.transicao($('blocos'), function () {
    let html = '';
    for (let k = etapa.de; k <= etapa.ate; k++) {
      html += blocoHTML(QUEST.licao[k], k);
    }
    $('blocos').innerHTML = html;
  }, direcao);
  ligarPrevisoes();

  // cabeçalho e progresso
  $('etapa-num').textContent = 'etapa ' + (etapaAtual + 1) + ' de ' + total;
  $('etapa-tit').textContent = etapa.titulo || '';
  $('etapa-fill').style.width = Math.round(((etapaAtual + 1) / total) * 100) + '%';

  // isca: o gancho da PRÓXIMA etapa
  const proxima = ETAPAS[etapaAtual + 1];
  const gancho = proxima && proxima.gancho;
  $('gancho').textContent = gancho ? '↓ A seguir — ' + gancho : '';
  $('gancho').classList.toggle('hide', !gancho);

  // botões
  $('voltar-etapa').classList.toggle('hide', etapaAtual === 0);
  $('ir-prova').textContent = ultima ? 'Enfrentar a prova' : 'Continuar';
  $('ir-prova').classList.toggle('btn-full', etapaAtual === 0);
  $('aviso-prova').classList.toggle('hide', !ultima);

  window.scrollTo(0, 0);
}

// Liga os botões dos blocos de previsão da etapa recém-montada.
function ligarPrevisoes() {
  $('blocos').querySelectorAll('.b-previsao').forEach(function (caixa) {
    const idx = parseInt(caixa.dataset.prev, 10);
    if (previsoes[idx] !== undefined) return;          // já respondida
    const bloco = QUEST.licao[idx];
    caixa.querySelectorAll('.prev-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        responderPrevisao(caixa, bloco, idx, parseInt(btn.dataset.i, 10));
      });
    });
  });
}

function responderPrevisao(caixa, bloco, idx, escolha) {
  if (previsoes[idx] !== undefined) return;
  previsoes[idx] = escolha;
  const certo = escolha === bloco.correta;

  caixa.querySelectorAll('.prev-opt').forEach(function (btn) {
    const i = parseInt(btn.dataset.i, 10);
    btn.disabled = true;
    if (i === bloco.correta) btn.classList.add('certa');
    else if (i === escolha) btn.classList.add('errada');
  });

  const fb = caixa.querySelector('.prev-fb');
  fb.className = 'prev-fb ' + (certo ? 'ok' : 'nao');
  fb.innerHTML = '<strong>' + (certo ? 'Você previu certo.' : 'Não era essa.') +
    '</strong> ' + MD.inline(bloco.comentario || '');

  FX.revelarPrevisao(fb, certo);
}

// ---------- prova ----------

function montarPergunta() {
  const p = QUEST.prova[indice];
  respondida = false;

  $('pnum').textContent = 'pergunta ' + (indice + 1) + ' de ' + QUEST.prova.length;
  $('pfill').style.width = Math.round((indice / QUEST.prova.length) * 100) + '%';
  $('perg').innerHTML = MD.render(p.pergunta);

  $('alts').innerHTML = p.alternativas.map(function (alt, i) {
    return '<button class="alt" type="button" data-i="' + i + '">' +
      '<span class="altletra">' + 'ABCDE'[i] + '</span>' +
      '<span class="alttexto">' + MD.inline(alt) + '</span></button>';
  }).join('');

  Array.prototype.forEach.call($('alts').children, function (btn) {
    btn.onclick = function () { responder(parseInt(btn.dataset.i, 10)); };
  });

  $('feedback').className = 'feedback hide';
  $('proxima').className = 'btn btn-full hide';
}

function responder(escolha) {
  if (respondida) return;
  respondida = true;

  const p = QUEST.prova[indice];
  const certo = escolha === p.correta;
  if (certo) acertos++;
  FX.tocar(certo ? 'acerto' : 'erro');

  Array.prototype.forEach.call($('alts').children, function (btn) {
    const i = parseInt(btn.dataset.i, 10);
    btn.disabled = true;
    if (i === p.correta) btn.classList.add('certa');
    else if (i === escolha) btn.classList.add('errada');
  });

  $('feedback').className = 'feedback ' + (certo ? 'ok' : 'nao');
  $('feedback').innerHTML = '<strong>' + (certo ? 'Correto.' : 'Não é essa.') +
    '</strong> ' + MD.inline(p.explicacao);

  $('proxima').className = 'btn btn-full';
  $('proxima').textContent =
    indice + 1 < QUEST.prova.length ? 'Próxima' : 'Concluir a quest';
}

$('proxima').onclick = function () {
  indice++;
  if (indice < QUEST.prova.length) montarPergunta();
  else finalizar();
};

// ---------- fim ----------

async function finalizar() {
  $('tela-prova').className = 'hide';
  $('tela-fim').className = '';

  const total = QUEST.prova.length;
  const pct = Math.round((acertos / total) * 100);
  $('fimtit').textContent = acertos + ' de ' + total + ' certas';

  // 60% é o mínimo para levar o XP
  if (pct < 60) {
    $('selo-xp').textContent = pct + '%';
    $('selo-xp').className = 'selo-xp fraco';
    $('fimsub').textContent =
      'Faltou pouco. São necessários 60% para reivindicar o XP — releia a lição e tente de novo.';
    $('fim-acoes').innerHTML =
      '<button class="btn btn-full" id="refazer" type="button">Reler e tentar de novo</button>';
    $('refazer').onclick = function () { window.location.reload(); };
    return;
  }

  $('selo-xp').textContent = '…';
  $('fimsub').textContent = 'Registrando sua conquista…';

  const { data, error } = await db.rpc('complete_quest', {
    p_quest_slug: QUEST.slug,
    p_score: acertos,
    p_max_score: total
  });

  if (error) {
    const jaFeita = (error.message || '').indexOf('ja concluida') !== -1;
    $('selo-xp').textContent = jaFeita ? '✓' : '!';
    $('selo-xp').className = 'selo-xp ' + (jaFeita ? '' : 'fraco');
    $('fimsub').textContent = jaFeita
      ? 'Você já tinha concluído esta quest — o XP só é creditado uma vez.'
      : 'Não consegui registrar o XP: ' + error.message;
  } else {
    // selo girando + partículas + barra subindo + número contando + fanfarra
    FX.recompensa($('selo-xp'), data.xp_earned, $('fim-xpfill'), $('fim-xpl'));
    $('fimsub').textContent = 'XP creditado. O ranking já reflete isso.';
  }

  $('fim-acoes').innerHTML = '<a class="btn btn-full" href="app.html">Voltar ao mapa</a>';
}

// ---------- início ----------

// avança de etapa; na última, abre a prova
$('ir-prova').onclick = function () {
  if (etapaAtual < ETAPAS.length - 1) {
    irParaEtapa(etapaAtual + 1, 'frente');
    return;
  }
  $('tela-licao').className = 'hide';
  $('tela-prova').className = '';
  montarPergunta();
  window.scrollTo(0, 0);
};

$('voltar-etapa').onclick = function () {
  irParaEtapa(etapaAtual - 1, 'tras');
};

$('recomecar').onclick = function () {
  limparEtapa();
  irParaEtapa(0, 'tras');
};

function erro(texto) {
  $('carregando').className = 'hide';
  $('msg').textContent = texto;
  $('msg').className = 'msg err';
}

async function init() {
  const { data } = await db.auth.getSession();
  if (!data.session) { window.location.href = 'index.html'; return; }

  const slug = new URLSearchParams(window.location.search).get('q');
  if (!slug) return erro('Nenhuma quest indicada no endereço.');

  let achada;
  try {
    achada = await Conteudo.quest(slug);
  } catch (e) {
    return erro('Não consegui carregar o conteúdo: ' + e.message);
  }
  if (!achada) return erro('Quest não encontrada: ' + slug);

  QUEST = achada.quest;
  $('qmod').textContent = achada.modulo.titulo;
  document.title = QUEST.titulo + ' — O DOJO';

  montarLicao();
  $('carregando').className = 'hide';
  $('tela-licao').className = '';
}

init();
