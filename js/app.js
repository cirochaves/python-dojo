// DOJO — app logado: herói + mapa da senda.

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);

// mesma curva do banco: nível n começa em 100*(n-1)² XP
function levelInfo(xp) {
  const level = Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);
  const base = 100 * (level - 1) * (level - 1);
  const next = 100 * level * level;
  const pct = Math.round(((xp - base) / (next - base)) * 100);
  return { level: level, next: next, pct: pct };
}

function showErr(texto) {
  $('msg').textContent = texto;
  $('msg').className = 'msg err';
}

function esc(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---------- herói ----------

async function carregarHeroi(userId) {
  const res = await db.from('profiles').select('*').eq('id', userId).single();
  if (res.error || !res.data) {
    showErr('Não consegui carregar seu perfil' + (res.error ? ': ' + res.error.message : '.'));
    return null;
  }
  const p = res.data;

  $('sigil-letter').textContent = (p.name || '?').charAt(0).toUpperCase();
  $('sigil-img').src = 'https://api.dicebear.com/9.x/rings/svg?seed=' +
    encodeURIComponent(p.sigil_seed) + '&backgroundColor=241c40';

  const li = levelInfo(p.xp_total);
  $('hname').textContent = p.name;
  $('hlevel').textContent = 'Nível ' + li.level + (p.is_admin ? ' · Mestre do Dojo' : '');
  if ($('lvl-num')) $('lvl-num').textContent = li.level;
  FX.encherBarra($('xpfill'), li.pct);
  FX.contar($('xpnow'), p.xp_total, { sufixo: ' XP' });
  $('xpnext').textContent = (li.next - p.xp_total) + ' XP até o nível ' + (li.level + 1);
  return p;
}

// ---------- mapa ----------

function cardQuest(q, feita) {
  return '<a class="qcard' + (feita ? ' feita' : '') + '" href="quest.html?q=' +
    encodeURIComponent(q.slug) + '">' +
    FX.icone(q.slug, q.titulo) +
    '<span class="qc-selo r-' + q.raridade + '">' + q.raridade + '</span>' +
    '<span class="qc-tit">' + esc(q.titulo) + '</span>' +
    '<span class="qc-res">' + esc(q.resumo || '') + '</span>' +
    '<span class="qc-pe">' + (feita ? 'concluída' : q.xp + ' XP') + '</span></a>';
}

async function carregarMapa(userId) {
  let trilha;
  try {
    trilha = await Conteudo.trilha();
  } catch (e) {
    showErr('Não consegui carregar a trilha: ' + e.message);
    return;
  }

  // quais quests este aluno já concluiu
  const feitas = {};
  const res = await db.from('quest_completions').select('quest_id, quests(slug)').eq('user_id', userId);
  if (!res.error && res.data) {
    res.data.forEach(function (c) {
      if (c.quests && c.quests.slug) feitas[c.quests.slug] = true;
    });
  }

  const porSlug = {};
  trilha.modulos.forEach(function (m) { porSlug[m.slug] = m; });

  let html = '';
  for (const circulo of trilha.circulos) {
    html += '<div class="circulo"><div class="ctit">' + esc(circulo.titulo) + '</div>' +
      '<div class="cdesc">' + esc(circulo.descricao) + '</div>';

    for (const slug of circulo.modulos) {
      const info = porSlug[slug];
      if (!info) continue;

      if (info.status !== 'pronto') {
        html += '<div class="panel modulo bloqueado">' +
          '<div class="mtit">' + esc(info.titulo) + '</div>' +
          '<div class="mres">' + esc(info.resumo) + '</div>' +
          '<div class="mbloq">em preparo · ' + info.quests + ' quests</div></div>';
        continue;
      }

      let mod;
      try {
        mod = await Conteudo.modulo(slug);
      } catch (e) {
        html += '<div class="panel modulo"><div class="mtit">' + esc(info.titulo) +
          '</div><div class="mres err-inline">conteúdo indisponível</div></div>';
        continue;
      }

      const total = mod.quests.length;
      const prontas = mod.quests.filter(function (q) { return feitas[q.slug]; }).length;
      html += '<div class="panel modulo">' +
        '<div class="mtit">' + esc(mod.titulo) +
        '<span class="mprog">' + prontas + '/' + total + '</span></div>' +
        '<div class="mres">' + esc(info.resumo) + '</div>' +
        '<div class="qgrid">' +
        mod.quests.map(function (q) { return cardQuest(q, !!feitas[q.slug]); }).join('') +
        '</div></div>';
    }
    html += '</div>';
  }

  $('mapa').innerHTML = html;
  FX.realcarCards($('mapa'));   // cascata de entrada + inclinação 3D
}

// ---------- início ----------

$('logout').onclick = async function () {
  await db.auth.signOut();
  window.location.href = 'index.html';
};

async function init() {
  const { data } = await db.auth.getSession();
  if (!data.session) { window.location.href = 'index.html'; return; }
  const perfil = await carregarHeroi(data.session.user.id);
  if (perfil) await carregarMapa(data.session.user.id);
}

init();
