// DOJO — login e cadastro (index.html)

// guardas: biblioteca carregou? config foi preenchida?
if (typeof supabase === 'undefined') {
  alert('A biblioteca do Supabase não carregou. Verifique sua internet e recarregue a página.');
  throw new Error('supabase-js ausente');
}
if (SUPABASE_URL.indexOf('COLE_AQUI') === 0) {
  alert('Falta preencher o js/config.js com a URL e a chave do seu projeto Supabase.');
  throw new Error('config.js não preenchido');
}

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);

// já está logado? vai direto pro app
db.auth.getSession().then(({ data }) => {
  if (data.session) window.location.href = 'app.html';
});

// ---------- abas ----------
function showTab(which) {
  $('tab-in').classList.toggle('on', which === 'in');
  $('tab-up').classList.toggle('on', which === 'up');
  $('form-in').classList.toggle('hide', which !== 'in');
  $('form-up').classList.toggle('hide', which !== 'up');
  hideMsg();
}
$('tab-in').onclick = () => showTab('in');
$('tab-up').onclick = () => showTab('up');

// ---------- mensagens ----------
function showMsg(text, kind) {
  const m = $('msg');
  m.textContent = text;
  m.className = 'msg ' + kind;
}
function hideMsg() { $('msg').className = 'msg hide'; }

// traduz os erros mais comuns do Supabase (o resto aparece em inglês mesmo)
function friendly(msg) {
  if (!msg) return 'Algo deu errado. Tente de novo.';
  if (msg.indexOf('Invalid login credentials') !== -1) return 'E-mail ou senha incorretos.';
  if (msg.indexOf('already registered') !== -1) return 'Este e-mail já tem conta — use a aba Entrar.';
  if (msg.indexOf('at least 6') !== -1) return 'A senha precisa de pelo menos 6 caracteres.';
  if (msg.indexOf('valid email') !== -1) return 'Digite um e-mail válido.';
  return msg;
}

// ---------- entrar ----------
$('form-in').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideMsg();
  const btn = $('btn-in');
  btn.disabled = true;
  const { error } = await db.auth.signInWithPassword({
    email: $('in-email').value.trim(),
    password: $('in-pass').value,
  });
  btn.disabled = false;
  if (error) return showMsg(friendly(error.message), 'err');
  window.location.href = 'app.html';
});

// ---------- criar conta ----------
$('form-up').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideMsg();
  const name = $('up-name').value.trim();
  if (name.length < 2) return showMsg('Digite seu nome.', 'err');

  const btn = $('btn-up');
  btn.disabled = true;
  const { data, error } = await db.auth.signUp({
    email: $('up-email').value.trim(),
    password: $('up-pass').value,
    options: { data: { name: name } },  // o banco lê isso e cria o perfil com esse nome
  });
  btn.disabled = false;

  if (error) return showMsg(friendly(error.message), 'err');
  if (!data.session) {
    // o projeto ainda está exigindo confirmação por e-mail
    showMsg('Conta criada! Mas o projeto está pedindo confirmação por e-mail — ' +
      'confirme pelo link enviado, ou desligue "Confirm email" no painel do Supabase.', 'ok');
    return;
  }
  window.location.href = 'app.html';
});
