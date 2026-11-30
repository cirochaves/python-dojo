// DOJO — camada de efeitos: ambiente, ícones, som e recompensa.
//
// Não conhece conteúdo nem banco: só recebe elementos e valores e anima.
// Tudo aqui é decorativo — se este arquivo não carregar, o site continua
// funcionando, apenas sem brilho.
//
// Respeita prefers-reduced-motion: com ele ligado, nenhuma animação roda
// (números aparecem no valor final, partículas e ambiente não são criados).
// O som é independente disso e tem botão próprio de mudo.

const FX = (function () {
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ============================================================
  // 1. ÍCONES — SVG desenhados à mão, herdam currentColor
  // ============================================================

  const ICONES = {
    pergaminho:
      '<path d="M7 5h9a1 1 0 0 1 1 1v13H9.5"/>' +
      '<path d="M7 5c-1.7 0-2.6 1-2.6 2.3S5.3 9.6 7 9.6h2"/>' +
      '<path d="M17 19c1.7 0 2.6-1 2.6-2.3S18.7 14.4 17 14.4"/>' +
      '<path d="M10 9h4M10 12h4M10 15h2.5"/>',
    runa:
      '<path d="M12 3l7.5 9-7.5 9-7.5-9z"/>' +
      '<path d="M12 7v10"/><path d="M12 10.5l3.2-2.2"/><path d="M12 13.5l-3.2 2.2"/>',
    pocao:
      '<path d="M9.6 3h4.8"/>' +
      '<path d="M10.4 3.4v4.2l-3.6 6.6A4.4 4.4 0 0 0 10.6 21h2.8a4.4 4.4 0 0 0 3.8-6.8l-3.6-6.6V3.4"/>' +
      '<path d="M7.6 14.6h8.8"/>' +
      '<circle cx="11" cy="17.4" r=".95"/><circle cx="13.7" cy="18.7" r=".65"/>',
    caveira:
      '<path d="M12 3c4.5 0 7.6 3 7.6 7.1 0 2.6-1.2 4.1-2.4 5.1-.6.5-.95 1-.95 1.85V19a2 2 0 0 1-2 2H9.75a2 2 0 0 1-2-2v-1.95c0-.85-.35-1.35-.95-1.85-1.2-1-2.4-2.5-2.4-5.1C4.4 6 7.5 3 12 3z"/>' +
      '<circle cx="9.15" cy="10.6" r="1.95"/><circle cx="14.85" cy="10.6" r="1.95"/>' +
      '<path d="M12 13.8v2.4"/><path d="M10.1 21v-2.3M13.9 21v-2.3"/>',
    chama:
      '<path d="M12 2.4c.45 3.1 2.05 4.3 3.4 5.75 1.35 1.45 2.05 3 2.05 4.75a5.45 5.45 0 0 1-10.9 0c0-2.45 1.45-3.8 2.7-5.4.95-1.25 1.45-2.7 1.45-4.15z"/>' +
      '<path d="M12 12.5c1.65 1.5 2.3 2.5 2.3 3.75a2.3 2.3 0 0 1-4.6 0c0-1.25.95-2.25 2.3-3.75z"/>'
  };

  // Escolhe o ícone pelo tema da quest. Só lê slug e título — nada é
  // acrescentado aos arquivos de conteúdo.
  // A ordem importa: 'falha' é testado antes de 'feitico' para que
  // "quando-o-feitico-falha" vire caveira, e não chama.
  const TEMAS = [
    ['caveira',    ['falha', 'erro', 'quebr', 'morte', 'caveira', 'excec']],
    ['chama',      ['feitico', 'fogo', 'chama', 'invocador', 'voz', 'ritual']],
    ['runa',       ['nome', 'runa', 'palavra', 'simbolo', 'texto', 'string']],
    ['pocao',      ['tipo', 'essenc', 'pocao', 'mistura', 'element']],
    ['pergaminho', ['aritmetic', 'calcul', 'numero', 'licao', 'pergaminho', 'leitura', 'senda']]
  ];

  function tema(slug, titulo) {
    const alvo = ((slug || '') + ' ' + (titulo || ''))
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // tira acentos
    for (const [nome, chaves] of TEMAS) {
      for (const c of chaves) {
        if (alvo.indexOf(c) !== -1) return nome;
      }
    }
    // sem palavra-chave: distribui de forma estável pelo slug
    let h = 0;
    for (let i = 0; i < alvo.length; i++) h = (h * 31 + alvo.charCodeAt(i)) >>> 0;
    const nomes = Object.keys(ICONES);
    return nomes[h % nomes.length];
  }

  // devolve o <svg> pronto para entrar no HTML do card
  function icone(slug, titulo) {
    const t = tema(slug, titulo);
    return '<span class="qc-icone i-' + t + '" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + ICONES[t] + '</svg></span>';
  }

  // ============================================================
  // 2. SOM — WebAudio puro, sem arquivos
  // ============================================================

  let ctx = null;
  let mudo = localStorage.getItem('dojo-mudo') === '1';

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // uma nota: envelope suave para não estalar
  function nota(freq, atraso, dur, tipo, vol) {
    const c = audio();
    if (!c) return;
    const t0 = c.currentTime + atraso;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = tipo || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol == null ? .18 : vol, t0 + .012);
    g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + .02);
  }

  // nota que desliza de uma frequência a outra
  function glissando(de, para, atraso, dur, tipo, vol) {
    const c = audio();
    if (!c) return;
    const t0 = c.currentTime + atraso;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = tipo || 'sine';
    osc.frequency.setValueAtTime(de, t0);
    osc.frequency.exponentialRampToValueAtTime(para, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol == null ? .18 : vol, t0 + .015);
    g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + .02);
  }

  const VOZES = {
    clique: function () {
      nota(320, 0, .07, 'triangle', .09);
      nota(480, .015, .05, 'sine', .05);
    },
    acerto: function () {
      // terça maior subindo: soa como "confirmado"
      nota(587.33, 0,    .13, 'sine', .14);   // ré
      nota(739.99, .075, .16, 'sine', .13);   // fá#
      nota(987.77, .15,  .30, 'sine', .11);   // si
    },
    erro: function () {
      // segunda menor descendo, curta — desanima sem irritar
      glissando(196, 138, 0, .26, 'sawtooth', .085);
      nota(146.83, .02, .22, 'triangle', .05);
    },
    fanfarra: function () {
      // arpejo maior + oitava final, com brilho por cima
      const base = [523.25, 659.25, 783.99, 1046.50];   // dó mi sol dó
      base.forEach(function (f, i) {
        nota(f, i * .1, .42, 'triangle', .14);
        nota(f * 2, i * .1 + .012, .3, 'sine', .045);   // harmônico
      });
      nota(1318.51, .44, .75, 'sine', .10);             // mi agudo sustentado
      nota(1567.98, .50, .70, 'sine', .06);
      glissando(880, 2093, .46, .55, 'sine', .035);     // brilho subindo
    },
    abrir: function () {
      glissando(180, 420, 0, .22, 'triangle', .07);
    },
    // página virando: sopro curto e seco entre etapas
    virar: function () {
      nota(240, 0, .05, 'triangle', .05);
      glissando(520, 300, .02, .1, 'sine', .035);
    }
  };

  function tocar(nome) {
    if (mudo) return;
    const v = VOZES[nome];
    if (!v) return;
    try { v(); } catch (e) { /* áudio é decorativo: nunca derruba a página */ }
  }

  function alternarMudo() {
    mudo = !mudo;
    localStorage.setItem('dojo-mudo', mudo ? '1' : '0');
    pintarBotaoMudo();
    if (!mudo) tocar('clique');
  }

  let btnMudo = null;

  function pintarBotaoMudo() {
    if (!btnMudo) return;
    btnMudo.setAttribute('aria-pressed', mudo ? 'true' : 'false');
    btnMudo.setAttribute('title', mudo ? 'Ativar som' : 'Silenciar');
    btnMudo.setAttribute('aria-label', mudo ? 'Ativar som' : 'Silenciar');
    btnMudo.classList.toggle('mudo', mudo);
    btnMudo.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9.5v5h3.2L12 18.6V5.4L7.2 9.5z"/>' +
      (mudo
        ? '<path d="M16 9.6l4 4.8M20 9.6l-4 4.8"/>'
        : '<path d="M15.4 9.4a3.6 3.6 0 0 1 0 5.2"/><path d="M17.9 7a7 7 0 0 1 0 10"/>') +
      '</svg>';
  }

  function criarBotaoMudo() {
    btnMudo = document.createElement('button');
    btnMudo.type = 'button';
    btnMudo.className = 'fx-som';
    btnMudo.addEventListener('click', alternarMudo);
    pintarBotaoMudo();
    document.body.appendChild(btnMudo);
  }

  // ============================================================
  // 3. AMBIENTE — névoa, brasas e vinheta
  // ============================================================

  function criarAmbiente() {
    if (reduz) return;
    const amb = document.createElement('div');
    amb.className = 'fx-amb';
    amb.setAttribute('aria-hidden', 'true');

    let html = '<div class="fx-nevoa n1"></div><div class="fx-nevoa n2"></div>' +
               '<div class="fx-nevoa n3"></div><div class="fx-brasas">';
    for (let i = 0; i < 26; i++) {
      // posição, duração e atraso variados para não parecer enfileirado
      const esq = (i * 37 + (i % 5) * 11) % 100;
      const dur = 13 + (i % 7) * 2.4;
      const atr = -(i * 1.7 % 20);
      const tam = 1.6 + (i % 4) * .7;
      html += '<i style="left:' + esq + '%;--dur:' + dur + 's;animation-delay:' + atr +
              's;--tam:' + tam + 'px"></i>';
    }
    html += '</div><div class="fx-vinheta"></div>';
    amb.innerHTML = html;
    document.body.appendChild(amb);
  }

  // ============================================================
  // 4. NÚMERO CONTANDO
  // ============================================================

  // Conta de 0 (ou `de`) até `ate`. Com reduced-motion, escreve direto.
  function contar(el, ate, opcoes) {
    const o = opcoes || {};
    const de = o.de || 0;
    const dur = o.dur || 900;
    const pre = o.prefixo || '';
    const pos = o.sufixo || '';
    if (!el) return;
    if (reduz) { el.textContent = pre + ate + pos; return; }

    const inicio = performance.now();
    (function passo(agora) {
      const t = Math.min(1, (agora - inicio) / dur);
      const suave = 1 - Math.pow(1 - t, 3);          // desacelera no fim
      el.textContent = pre + Math.round(de + (ate - de) * suave) + pos;
      if (t < 1) requestAnimationFrame(passo);
      else el.textContent = pre + ate + pos;
    })(inicio);
  }

  // ============================================================
  // 5. PARTÍCULAS
  // ============================================================

  // Explosão radial a partir do centro de `el`.
  function particulas(el, quantidade) {
    if (reduz || !el) return;
    const n = quantidade || 18;
    const caixa = document.createElement('div');
    caixa.className = 'fx-part';
    caixa.setAttribute('aria-hidden', 'true');

    let html = '';
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (i % 3) * .19;
      const dist = 48 + (i % 6) * 17;
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist - 20;          // leve viés para cima
      const tam = 1.8 + (i % 4) * .8;
      const atr = (i % 5) * 30;
      const dur = 680 + (i % 6) * 110;
      html += '<i style="--dx:' + dx.toFixed(1) + 'px;--dy:' + dy.toFixed(1) +
              'px;--tam:' + tam + 'px;animation-delay:' + atr + 'ms;--dur:' + dur + 'ms"></i>';
    }
    caixa.innerHTML = html;

    const alvo = el.closest('.panel') || el.parentElement || document.body;
    if (getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
    // centraliza a explosão no elemento
    const rEl = el.getBoundingClientRect();
    const rAlvo = alvo.getBoundingClientRect();
    caixa.style.left = (rEl.left - rAlvo.left + rEl.width / 2) + 'px';
    caixa.style.top = (rEl.top - rAlvo.top + rEl.height / 2) + 'px';

    alvo.appendChild(caixa);
    setTimeout(function () { caixa.remove(); }, 2200);
  }

  // ============================================================
  // 6. CARDS — cascata de entrada e inclinação 3D
  // ============================================================

  function realcarCards(raiz) {
    const cards = (raiz || document).querySelectorAll('.qcard');
    cards.forEach(function (c, i) {
      if (!reduz) c.style.setProperty('--i', i % 12);   // reinicia o atraso a cada 12
      c.classList.add('qc-pronto');
    });
    if (reduz) return;

    cards.forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        const r = c.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5;
        const py = (e.clientY - r.top) / r.height - .5;
        c.style.setProperty('--rx', (-py * 9).toFixed(2) + 'deg');
        c.style.setProperty('--ry', (px * 11).toFixed(2) + 'deg');
        c.style.setProperty('--bx', (px * 100 + 50).toFixed(1) + '%');
        c.style.setProperty('--by', (py * 100 + 50).toFixed(1) + '%');
      });
      c.addEventListener('pointerleave', function () {
        c.style.setProperty('--rx', '0deg');
        c.style.setProperty('--ry', '0deg');
      });
      c.addEventListener('click', function () { tocar('abrir'); });
    });
  }

  // ============================================================
  // 7. TRANSIÇÕES DE ETAPA E RETORNO DAS PREVISÕES
  // ============================================================

  // Troca o conteúdo de `el` e reanima a entrada. `render` faz a troca;
  // a direção ('frente' | 'tras') decide de que lado o conteúdo entra.
  // O reflow forçado é o que permite reiniciar a mesma animação.
  function transicao(el, render, direcao) {
    if (!el) return;
    tocar('virar');                       // som independe de reduced-motion
    if (reduz) { render(); return; }
    el.classList.remove('etapa-entra', 'etapa-entra-tras');
    render();
    void el.offsetWidth;
    el.classList.add(direcao === 'tras' ? 'etapa-entra-tras' : 'etapa-entra');
  }

  // Retorno de um palpite: som e, quando acerta, uma fagulha discreta.
  function revelarPrevisao(el, certo) {
    tocar(certo ? 'acerto' : 'erro');
    if (!el) return;
    if (!reduz) {
      el.classList.remove('prev-revela');
      void el.offsetWidth;
      el.classList.add('prev-revela');
      if (certo) particulas(el, 10);
    }
  }

  // ============================================================
  // 8. RECOMPENSA — selo girando + partículas + fanfarra
  // ============================================================

  // selo (obrigatório) + barra e rótulo do ganho (opcionais)
  function recompensa(selo, xp, barra, rotulo) {
    if (!selo) return;
    selo.classList.add('surgindo');
    tocar('fanfarra');
    contar(selo, xp, { prefixo: '+', dur: 1100 });

    // barra do ganho: enche de ponta a ponta enquanto o número sobe
    if (barra) {
      const caixa = barra.closest('.fim-xp');
      if (caixa) caixa.classList.remove('hide');
      encherBarra(barra, 100);
    }
    if (rotulo) contar(rotulo, xp, { prefixo: '+', sufixo: ' XP conquistado', dur: 1100 });

    if (reduz) return;
    setTimeout(function () { particulas(selo, 20); }, 210);
    setTimeout(function () { selo.classList.add('brilhando'); }, 900);
  }

  // enche a barra de XP animando a partir da largura atual
  function encherBarra(barra, pct) {
    if (!barra) return;
    const alvo = Math.max(0, Math.min(100, pct)) + '%';
    if (reduz) { barra.style.width = alvo; return; }
    barra.style.width = '0%';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        barra.classList.add('enchendo');
        barra.style.width = alvo;
      });
    });
  }

  // ============================================================
  // 9. INÍCIO
  // ============================================================

  function iniciar() {
    criarAmbiente();
    criarBotaoMudo();
    // som só pode nascer depois de um gesto do usuário
    document.addEventListener('pointerdown', function destravar() {
      audio();
      document.removeEventListener('pointerdown', destravar);
    }, { once: true });
    // clique nos botões principais
    document.addEventListener('click', function (e) {
      const b = e.target.closest('.btn, .tabbtn, .alt');
      if (b && !b.disabled) tocar('clique');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  return {
    reduz: reduz,
    icone: icone,
    tema: tema,
    tocar: tocar,
    contar: contar,
    particulas: particulas,
    realcarCards: realcarCards,
    transicao: transicao,
    revelarPrevisao: revelarPrevisao,
    recompensa: recompensa,
    encherBarra: encherBarra
  };
})();

if (typeof module !== 'undefined') { module.exports = FX; }
