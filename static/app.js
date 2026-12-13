const $ = s => document.querySelector(s);
const DEF = {model: '', system: 'You are Batu, a friendly assistant. Be clear and concise.', temp: 0.7};
const S = {cur: null, busy: false, ctrl: null, user: null, cfg: {...DEF}};
const DEFAULT_BACKEND_URL = 'https://batu-chat.onrender.com';
const BACKEND_URL_KEY = 'batu:backend-url';
let BACKEND_URL = (localStorage.getItem(BACKEND_URL_KEY) || DEFAULT_BACKEND_URL).trim().replace(/\/+$/, '') || DEFAULT_BACKEND_URL;
const baseUrl = () => BACKEND_URL.replace(/\/+$/, '');
const apiUrl = path => `${baseUrl()}/api${path}`;
const assetUrl = path => {
  if (!path.startsWith('/')) return path;
  const isSameOrigin = window.location.origin === baseUrl();
  return isSameOrigin ? path : `${baseUrl()}${path}`;
};
let cfgKey = null;
let authMode = 'login';
let authGeneration = 0;
const saveCfg = () => { if (cfgKey) localStorage.setItem(cfgKey, JSON.stringify(S.cfg)); };
const STARTERS = ['Explain recursion with a Python example', 'Plan a 3-day study schedule for SQL',
  'Compare REST and GraphQL in a table', 'Help me debug a KeyError in my code'];

function syncStaticLogos() {
  document.querySelectorAll('.bat-logo-img').forEach(img => {
    img.src = assetUrl('/static/bat-icon.png');
  });
}

async function api(path, opts = {}) {
  const generation = authGeneration;
  const r = await fetch(apiUrl(path), {
    headers: {'Content-Type': 'application/json'},
    ...opts,
    credentials: 'include'
  });
  const text = await r.text();
  const contentType = r.headers.get('content-type') || '';
  const isJson = contentType.toLowerCase().includes('application/json') ||
    contentType.toLowerCase().includes('+json');
  let data;
  if (!isJson) {
    throw new Error('Server returned an unexpected page instead of JSON. Check the login API route.');
  }
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Server returned an unexpected page instead of JSON. Check the login API route.');
  }
  if (!r.ok) {
    const d = data.detail || data;
    if (r.status === 401 && S.user && generation === authGeneration && !path.startsWith('/auth/')) {
      showAuth('Your session expired. Please sign in again.');
    }
    const error = new Error(
      (typeof d === 'object' && d.message) || (typeof d === 'string' ? d : data.message) ||
      `Request failed (${r.status})`
    );
    error.status = r.status;
    throw error;
  }
  return data;
}

function showAuth(message = '') {
  authGeneration++;
  S.ctrl?.abort();
  S.busy = false; S.ctrl = null;
  S.user = null; S.cur = null; cfgKey = null; S.cfg = {...DEF};
  $('#chats').replaceChildren();
  $('#msgs').replaceChildren();
  $('#title').textContent = 'Batu Chat';
  $('#app').hidden = true;
  $('#auth').hidden = false;
  $('#auth-error').textContent = message;
  $('#auth-error').hidden = !message;
  $('#auth-password').value = '';
  $('#auth-email').focus();
}

function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === 'register';
  $('#auth-submit').textContent = registering ? 'Create account' : 'Sign in';
  $('#auth-password').autocomplete = registering ? 'new-password' : 'current-password';
  $('#auth-prompt').textContent = registering ? 'Already have an account?' : 'New to Batu Chat?';
  $('#auth-toggle').textContent = registering ? 'Sign in' : 'Create an account';
  $('#auth-error').hidden = true;
}

function signedIn(email) {
  authGeneration++;
  setAuthMode('login');
  S.user = email;
  S.cur = null;
  S.busy = false;
  $('#chats').replaceChildren();
  $('#msgs').replaceChildren();
  $('#title').textContent = 'Batu Chat';
  cfgKey = 'batu:' + encodeURIComponent(email);
  try {
    S.cfg = {...DEF, ...JSON.parse(localStorage.getItem(cfgKey) || '{}')};
  } catch {
    S.cfg = {...DEF};
  }
  $('#user-email').textContent = email;
  $('#web-search').checked = false;
  $('#auth').hidden = true;
  $('#app').hidden = false;
  showEmpty();
  loadChats().catch(e => showErr(e.message));
  loadModels();
}

async function bootAuth() {
  try {
    const user = await api('/auth/me');
    signedIn(user.email);
  } catch (error) {
    showAuth(error.status === 401 ? '' : error.message);
  }
}

// ---------- rendering ----------
marked.setOptions({breaks: true});
function render(el, text) {
  el.innerHTML = DOMPurify.sanitize(marked.parse(text));
  el.querySelectorAll('pre').forEach(pre => {
    const code = pre.querySelector('code');
    if (!code) return;
    hljs.highlightElement(code);
    const b = document.createElement('button');
    b.className = 'copy'; b.textContent = 'Copy';
    b.onclick = async () => {
      await navigator.clipboard.writeText(code.textContent);
      b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1500);
    };
    pre.appendChild(b);
  });
}
function addMsg(role, text = '') {
  $('#msgs').querySelector('.empty')?.remove();
  const row = document.createElement('div');
  row.className = 'message-row ' + role + '-row';
  const d = document.createElement('div');
  d.className = 'msg ' + role;
  if (role === 'user') {
    d.textContent = text;
  } else {
    const avatar = document.createElement('img');
    avatar.className = 'assistant-avatar';
    avatar.src = assetUrl('/static/bat-icon.png');
    avatar.alt = 'Batu';
    avatar.width = 34;
    avatar.height = 34;
    const content = document.createElement('div');
    content.className = 'msg-content';
    d.appendChild(content);
    row.appendChild(avatar);
    if (text) render(content, text);
  }
  row.appendChild(d);
  $('#msgs').appendChild(row);
  scroll();
  return d;
}
function addSources(bubble, sources) {
  const safeSources = sources.filter(source => /^https?:\/\//i.test(source.url || ''));
  if (!safeSources.length) return;
  const section = document.createElement('div');
  section.className = 'sources';
  const label = document.createElement('span');
  label.textContent = 'Sources';
  section.appendChild(label);
  safeSources.forEach(source => {
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.title || source.url;
    section.appendChild(link);
  });
  bubble.appendChild(section);
}
const scroll = () => { const c = $('#chat'); c.scrollTop = c.scrollHeight; };
function showEmpty() {
  $('#msgs').innerHTML = '<div class="empty"><h2>Batu Chat</h2><p>Ask a question or choose a starter below.</p><div class="chips"></div></div>';
  STARTERS.forEach(t => {
    const b = document.createElement('button'); b.textContent = t; b.onclick = () => send(t);
    $('.chips').appendChild(b);
  });
}
function showErr(msg) { $('#errtxt').textContent = msg; $('#err').hidden = false; }
const hideErr = () => $('#err').hidden = true;

// ---------- chats ----------
async function loadChats() {
  const generation = authGeneration;
  const chats = await api('/chats');
  if (generation !== authGeneration) return;
  const ul = $('#chats'); ul.innerHTML = '';
  chats.forEach(c => {
    const li = document.createElement('li');
    li.className = c.id === S.cur ? 'on' : '';
    li.innerHTML = '<span></span><button title="Rename">Rename</button><button title="Delete">Delete</button>';
    li.querySelector('span').textContent = c.title;
    li.onclick = () => openChat(c.id, c.title);
    const [ren, del] = li.querySelectorAll('button');
    ren.onclick = async e => {
      e.stopPropagation();
      const t = prompt('Rename chat', c.title);
      if (t) { await api('/chats/' + c.id, {method: 'PATCH', body: JSON.stringify({title: t})}); loadChats(); if (c.id === S.cur) $('#title').textContent = t; }
    };
    del.onclick = async e => {
      e.stopPropagation();
      if (!confirm('Delete this chat?')) return;
      await api('/chats/' + c.id, {method: 'DELETE'});
      if (c.id === S.cur) newChat();
      loadChats();
    };
    ul.appendChild(li);
  });
}
async function openChat(id, title) {
  if (S.busy) return;
  const generation = authGeneration;
  S.cur = id; hideErr();
  $('#title').textContent = title;
  const msgs = await api(`/chats/${id}/messages`);
  if (generation !== authGeneration) return;
  $('#msgs').innerHTML = '';
  msgs.length ? msgs.forEach(m => addMsg(m.role, m.content)) : showEmpty();
  loadChats();
  if (innerWidth < 720) $('#side').classList.add('hide');
}
function newChat() {
  if (S.busy) return;
  S.cur = null;
  $('#title').textContent = 'Batu Chat';
  hideErr();
  showEmpty();
  loadChats();
  if (innerWidth < 720) $('#side').classList.add('hide');
}

// ---------- sending ----------
async function send(text, retry = false) {
  if (S.busy) return;
  const generation = authGeneration;
  if (!S.cfg.model) return showErr('No model selected. Start Ollama and pull a model, then reload.');
  if (!retry && !text.trim()) return;
  const webSearch = $('#web-search').checked;
  $('#web-search').checked = false;
  if (!S.cur) { S.cur = (await api('/chats', {method: 'POST'})).id; }
  if (generation !== authGeneration) return;
  hideErr(); S.busy = true; $('#send').textContent = 'Stop';
  const userRow = !retry ? addMsg('user', text).closest('.message-row') : null;
  const bub = addMsg('assistant'); bub.classList.add('typing');
  let full = '', failed = false, queued = false, rejectedInput = false;
  const paint = () => { queued = false; bub.classList.remove('typing'); render(bub.querySelector('.msg-content'), full); scroll(); };
  S.ctrl = new AbortController();
  try {
    const r = await fetch(apiUrl(`/chats/${S.cur}/stream`), {
      method: 'POST', credentials: 'include', headers: {'Content-Type': 'application/json'}, signal: S.ctrl.signal,
      body: JSON.stringify({
        content: text,
        model: S.cfg.model,
        system: S.cfg.system,
        temperature: S.cfg.temp,
        retry,
        web_search: webSearch
      })
    });
    if (!r.ok) {
      const detail = (await r.json().catch(() => ({}))).detail || {};
      if (detail.code === 'unsafe_input') {
        rejectedInput = true;
        userRow?.remove();
      }
      const error = new Error(detail.message || 'Request failed');
      if (r.status === 401 && generation === authGeneration) showAuth('Your session expired. Please sign in again.');
      throw error;
    }
    const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    while (true) {
      const {done, value} = await reader.read();
      if (generation !== authGeneration) return;
      if (done) break;
      buf += dec.decode(value, {stream: true});
      const events = buf.split('\n\n'); buf = events.pop();
      for (const ev of events) {
        if (!ev.startsWith('data:')) continue;
        const o = JSON.parse(ev.slice(5));
        if (o.t) { full += o.t; if (!queued) { queued = true; requestAnimationFrame(paint); } }
        if (o.sources) addSources(bub, o.sources);
        if (o.error) { failed = true; showErr(o.error.message); }
      }
    }
  } catch (e) {
    if (generation === authGeneration && e.name !== 'AbortError') { failed = true; showErr(e.message); }
  }
  if (generation !== authGeneration) return;
  if (full) paint();
  if (failed && !full || !full) bub.closest('.message-row').remove();
  if (rejectedInput && !$('#msgs .message-row')) showEmpty();
  S.busy = false; S.ctrl = null; $('#send').textContent = 'Send';
  loadChats();
}

// ---------- setup ----------
async function loadModels() {
  const sel = $('#model');
  try {
    const d = await api('/models');
    sel.innerHTML = '';
    d.models.forEach(m => sel.add(new Option(m, m)));
    if (d.error) showErr(d.error);
    if (!d.models.includes(S.cfg.model)) S.cfg.model = d.default || '';
    sel.value = S.cfg.model; saveCfg();
  } catch (e) { showErr(e.message); }
}
$('#model').onchange = e => { S.cfg.model = e.target.value; saveCfg(); };
$('#send').onclick = () => S.busy ? S.ctrl.abort() : (send($('#input').value), $('#input').value = '', autosize());
$('#input').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#send').click(); }
};
const autosize = () => { const t = $('#input'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
$('#input').oninput = autosize;
$('#new').onclick = newChat;
$('#toggle').onclick = () => $('#side').classList.toggle('hide');
$('#retry').onclick = () => { loadModels(); send('', true); };
$('#clear').onclick = async () => {
  if (!S.cur || S.busy || !confirm('Clear all messages in this chat?')) return;
  await api(`/chats/${S.cur}/messages`, {method: 'DELETE'});
  $('#title').textContent = 'New chat'; showEmpty(); loadChats();
};
$('#gear').onclick = () => { $('#sys').value = S.cfg.system; $('#temp').value = S.cfg.temp; $('#tval').textContent = S.cfg.temp; $('#backend-url').value = BACKEND_URL; $('#dlg').showModal(); };
$('#backend-url').value = BACKEND_URL;
$('#backend-url').onchange = e => {
  BACKEND_URL = e.target.value.trim().replace(/\/+$/, '') || DEFAULT_BACKEND_URL;
  e.target.value = BACKEND_URL;
  localStorage.setItem(BACKEND_URL_KEY, BACKEND_URL);
  syncStaticLogos();
};
$('#sys').oninput = e => { S.cfg.system = e.target.value; saveCfg(); };
$('#temp').oninput = e => { S.cfg.temp = +e.target.value; $('#tval').textContent = e.target.value; saveCfg(); };
$('#reset').onclick = () => { Object.assign(S.cfg, DEF, {model: $('#model').value}); saveCfg(); $('#sys').value = DEF.system; $('#temp').value = DEF.temp; $('#tval').textContent = DEF.temp; };
$('#auth-form').onsubmit = async e => {
  e.preventDefault();
  const submit = $('#auth-submit');
  submit.disabled = true;
  $('#auth-error').hidden = true;
  try {
    const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login';
    const user = await api(endpoint, {
      method: 'POST',
      body: JSON.stringify({email: $('#auth-email').value, password: $('#auth-password').value})
    });
    $('#auth-password').value = '';
    signedIn(user.email);
  } catch (error) {
    $('#auth-error').textContent = error.message;
    $('#auth-error').hidden = false;
  } finally {
    submit.disabled = false;
  }
};
$('#auth-toggle').onclick = () => setAuthMode(authMode === 'login' ? 'register' : 'login');
$('#switch-user').onclick = async () => {
  const button = $('#switch-user');
  button.disabled = true;
  try {
    await api('/auth/logout', {method: 'POST'});
    setAuthMode('login');
    showAuth();
  } catch (error) {
    showErr(error.message);
  } finally {
    button.disabled = false;
  }
};
if (innerWidth < 720) $('#side').classList.add('hide');
syncStaticLogos();
bootAuth();