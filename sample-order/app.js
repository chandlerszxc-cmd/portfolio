'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const peso = c => '₱' + (c / 100).toLocaleString('en-PH', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

/* ---------- reading the menu ---------- */
function parseCSV(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  row.push(cell); rows.push(row);
  return rows;
}
// "₱1,450.50" -> 145050 centavos. Anything unclear -> null, shown as "Ask for price".
function toCents(s) {
  const m = String(s).trim().match(/^(?:₱|php|p)?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{0,2})?$/i);
  const n = m ? Math.round(parseFloat(m[1].replace(/,/g, '') + (m[2] || '')) * 100) : 0;
  return n > 0 ? n : null;
}
const photoURL = s => /^https:\/\//i.test(s) ? s : /^[\w-]+\.(webp|jpe?g|png)$/i.test(s) ? 'img/' + s : '';
function toMenu(text) {
  const [head, ...rows] = parseCSV(text), at = {};
  head.forEach((h, i) => at[h.trim().toLowerCase()] = i);
  if (at.item === undefined || at.price === undefined) throw new Error('The menu needs Item and Price columns');
  const items = new Map();
  for (const r of rows) {
    const get = k => (r[at[k]] || '').trim(), name = get('item');
    if (!name) continue;
    const it = items.get(name) || { name, cat: get('category') || 'Menu', photo: '', about: '', sizes: [] };
    it.photo = it.photo || photoURL(get('photo')); it.about = it.about || get('description');
    const size = get('size'), key = name + '|' + size;
    if (!it.sizes.some(s => s.key === key))
      it.sizes.push({ key, name, size, photo: '', cents: toCents(get('price')), out: /^(no|n|false|0|x|sold ?out|ubos|wala)$/i.test(get('available')) });
    items.set(name, it);
  }
  if (!items.size) throw new Error('The menu is empty');
  items.forEach(it => it.sizes.forEach(s => s.photo = it.photo));
  return [...items.values()];
}
async function getText(url) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  try { const r = await fetch(url, { signal: stop.signal, cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return await r.text(); }
  finally { clearTimeout(t); }
}
// A normal Google Sheet link becomes its live CSV link. The Sheet must be viewable by anyone with the link.
function csvLink(url) {
  const id = url.match(/\/spreadsheets\/d\/([\w-]+)/), tab = url.match(/[#&?]gid=(\d+)/);
  return id ? 'https://docs.google.com/spreadsheets/d/' + id[1] + '/export?format=csv' + (tab ? '&gid=' + tab[1] : '') : url;
}
async function loadMenu() {
  if (SHOP.sheet) try { return toMenu(await getText(csvLink(SHOP.sheet))); } catch (e) {
    console.warn('Menu sheet not used:', e.message);
    $('notice').textContent = 'This is our saved menu. We will confirm the prices with you in chat.'; $('notice').hidden = false;
  }
  return toMenu(await getText('menu.csv'));
}

/* ---------- the order ---------- */
const KEY = 'order:' + SHOP.name, cart = new Map(), sizes = new Map();
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify([...cart])); } catch (e) {} };
const total = () => [...cart].reduce((t, [k, n]) => t + sizes.get(k).cents * n, 0);
const label = s => s.name + (s.size ? ' (' + s.size + ')' : '');
function setQty(key, n) {
  n = Math.max(0, Math.min(99, n));
  if (n) cart.set(key, n); else cart.delete(key);
  save(); draw();
}
function stepper(s) {
  const n = cart.get(s.key) || 0, box = el('span', { className: 'step' });
  const btn = (text, d, say) => { const b = el('button', { type: 'button', textContent: text }); b.setAttribute('aria-label', say + ' ' + label(s)); b.dataset.key = s.key; b.dataset.d = d; b.onclick = () => setQty(s.key, n + d); return b; };
  if (!n) { const b = btn('Add', 1, 'Add'); b.className = 'add'; box.append(b); }
  else box.append(btn('−', -1, 'Remove one'), el('span', { textContent: n }), btn('+', 1, 'Add one more'));
  return box;
}
function draw() {
  const f = document.activeElement, inLines = !!f && $('lines').contains(f), fk = f && f.dataset.key, fd = f && f.dataset.d;
  document.querySelectorAll('[data-slot]').forEach(slot => slot.replaceChildren(stepper(sizes.get(slot.dataset.slot))));
  $('lines').replaceChildren(...[...cart].map(([k, n]) => { const s = sizes.get(k); return el('li', {}, el('span', { className: 'what' }, el('b', { textContent: s.name }), el('small', { textContent: s.size })), stepper(s), el('span', { className: 'amt', textContent: peso(s.cents * n) })); }));
  if (fk) { // the buttons were rebuilt, so put keyboard focus back
    const same = [...document.querySelectorAll('[data-key]')].filter(b => b.dataset.key === fk);
    const near = same.filter(b => $('lines').contains(b) === inLines);
    (near.find(b => b.dataset.d === fd) || near[0] || same[0] || $('box')).focus({ preventScroll: true });
  }
  const old = new Set([...$('pieces').children].map(p => p.dataset.p)), all = [...cart], shown = all.slice(0, all.length > 9 ? 8 : 9);
  $('pieces').replaceChildren(...shown.map(([k, n]) => {
    const s = sizes.get(k), li = el('li', { className: old.has(k) ? '' : 'drop' }); li.dataset.p = k;
    li.append(s.photo ? el('img', { src: s.photo, alt: '' }) : el('i', { textContent: s.name[0] })); if (n > 1) li.append(el('em', { textContent: n })); return li;
  }), ...(all.length > 9 ? [el('li', { className: 'more', textContent: '+' + (all.length - 8) })] : []));
  const count = all.reduce((t, [, n]) => t + n, 0), sum = peso(total());
  $('empty').hidden = count > 0; $('order').hidden = !count; $('bar').hidden = !count;
  $('total').textContent = sum; $('barT').textContent = sum; $('barN').textContent = count + (count === 1 ? ' item' : ' items');
}
function drawMenu(items) {
  items.forEach(it => it.sizes.forEach(s => sizes.set(s.key, s)));
  try { for (const [k, n] of JSON.parse(sessionStorage.getItem(KEY) || '[]')) { const s = sizes.get(k); if (s && s.cents && !s.out && Number.isInteger(n) && n > 0 && n < 100) cart.set(k, n); } } catch (e) {}
  const cats = [...new Set(items.map(i => i.cat))];
  $('cats').replaceChildren(...(cats.length > 1 ? cats.map((c, i) => el('a', { href: '#c' + i, textContent: c })) : []));
  $('menu').replaceChildren(...cats.map((c, i) => el('section', { id: 'c' + i }, el('h2', { textContent: c }), el('div', { className: 'items' }, ...items.filter(x => x.cat === c).map(it => {
    const gone = it.sizes.every(s => s.out), pic = el('div', { className: 'pic' });
    if (it.photo) { const im = el('img', { src: it.photo, alt: '', loading: i ? 'lazy' : 'eager', width: 640, height: 480 }); im.onerror = () => { im.replaceWith(el('i', { textContent: it.name[0] })); it.sizes.forEach(s => s.photo = ''); draw(); }; pic.append(im); } else pic.append(el('i', { textContent: it.name[0] }));
    if (gone) pic.append(el('span', { className: 'gone', textContent: 'Sold out' }));
    return el('article', { className: gone ? 'item out' : 'item' }, pic, el('h3', { textContent: it.name }), el('p', { textContent: it.about }),
      ...it.sizes.map(s => { const end = el('span', { className: 'end' }); if (s.out) end.textContent = 'Sold out'; else if (s.cents) end.dataset.slot = s.key;
        return el('div', { className: 'size' }, el('span', { textContent: s.size || 'Each' }), el('b', { textContent: s.cents ? peso(s.cents) : 'Ask for price' }), end); }));
  })))));
  draw();
}

/* ---------- dates, hours and shop details ---------- */
const manila = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: p.weekday, iso: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute }; };
const dayOf = iso => DAYS[new Date(iso + 'T00:00:00Z').getUTCDay()];
const plus = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nice = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const clock = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' AM' : ' PM'); };
const firstDay = () => { // skips closed days, and today once the shop has closed
  const now = manila(); let d = plus(now.iso, SHOP.leadDays);
  if (d === now.iso && SHOP.hours[now.day] && now.time >= SHOP.hours[now.day][1]) d = plus(d, 1);
  for (let i = 0; i < 7 && !SHOP.hours[dayOf(d)]; i++) d = plus(d, 1);
  return d;
};
function setupShop() {
  document.querySelectorAll('[data-shop]').forEach(e => e.textContent = SHOP[e.dataset.shop] || '');
  Object.entries(SHOP.colors).forEach(([k, v]) => document.documentElement.style.setProperty('--' + k, v));
  $('sample').hidden = !SHOP.sample;
  const now = manila(), h = SHOP.hours[now.day], open = h && now.time >= h[0] && now.time < h[1];
  $('status').textContent = open ? 'Open until ' + clock(h[1]) : 'Closed now, but you can still order';
  $('hours').append(...Object.keys(FULL).map(d => { const t = SHOP.hours[d]; return el('tr', { className: d === now.day ? 'now' : '' }, el('th', { scope: 'row', textContent: FULL[d] }), el('td', { textContent: t ? clock(t[0]) + ' to ' + clock(t[1]) : 'Closed' })); }));
  const closed = Object.keys(FULL).filter(d => !SHOP.hours[d]).map(d => FULL[d]);
  $('day').min = firstDay();
  $('dayHint').textContent = 'Earliest is ' + nice(firstDay()) + '.' + (closed.length ? ' Closed on ' + closed.join(' and ') + '.' : '');
  if (SHOP.mapLink) { $('map').href = SHOP.mapLink; $('map').hidden = false; }
  how();
}
const isDelivery = () => document.querySelector('[name=how]:checked').value === 'Delivery';
function how() { $('addrRow').hidden = !isDelivery(); $('howHint').textContent = isDelivery() ? SHOP.delivery : 'Pick up at ' + SHOP.address + '.'; }
document.querySelectorAll('[name=how]').forEach(r => r.onchange = how);

/* ---------- sending ---------- */
function check() {
  const day = $('day').value, bad = {
    who: $('who').value.trim() ? '' : 'Type your name so the shop knows whose order this is.',
    addr: !isDelivery() || $('addr').value.trim() ? '' : 'Type the address for delivery.',
    day: !day ? 'Choose the date you need it.' : day < firstDay() ? 'We need more time. The earliest date is ' + nice(firstDay()) + '.' : !SHOP.hours[dayOf(day)] ? 'We are closed on ' + FULL[dayOf(day)] + '. Choose another day.' : ''
  };
  let first;
  for (const [id, text] of Object.entries(bad)) { $(id + 'E').textContent = text; $(id + 'E').hidden = !text; $(id).setAttribute('aria-invalid', !!text); if (text) { $(id).setAttribute('aria-describedby', id + 'E'); first = first || $(id); } else $(id).removeAttribute('aria-describedby'); }
  if (first) first.focus();
  return !first;
}
const oneLine = id => $(id).value.trim().replace(/\s+/g, ' ');
const message = () => ['Hi ' + SHOP.name + '! I would like to order:', '',
  ...[...cart].map(([k, n]) => n + ' x ' + label(sizes.get(k)) + ' - ' + peso(sizes.get(k).cents * n)), '',
  'Total: ' + peso(total()) + (isDelivery() ? ' (delivery fee not included)' : ''), '',
  'Name: ' + oneLine('who'), isDelivery() ? 'Delivery to: ' + oneLine('addr') : 'Pickup', 'Date: ' + nice($('day').value),
  ...(oneLine('note') ? ['Note: ' + oneLine('note')] : []), '', 'Please confirm if this is okay. Thank you!'].join('\n');
async function copy() {
  let ok = false;
  try { await navigator.clipboard.writeText($('msg').value); ok = true; } catch (e) { $('msg').focus(); $('msg').select(); try { ok = document.execCommand('copy'); } catch (e2) {} $('msg').scrollTop = 0; }
  $('doneP').textContent = (ok ? 'Your order is copied.' : 'Press and hold the text below to copy it.') + (SHOP.sample ? ' This is a sample shop, so nothing was sent.' : ' Open Messenger, paste it in the chat and send. Your order is not placed until the shop replies.');
}
$('order').onsubmit = e => { e.preventDefault(); if (!cart.size || !check()) return; $('msg').value = message(); $('done').showModal(); copy(); };
$('copy').onclick = copy;
$('shut').onclick = () => $('done').close();
if (/^https:\/\//.test(SHOP.messenger) && !SHOP.sample) $('open').href = SHOP.messenger; else $('open').hidden = true;
if (SHOP.sample) { $('doneT').textContent = 'What the shop would receive'; $('send').textContent = 'Preview the order message'; }

setupShop();
loadMenu().then(drawMenu).catch(e => { console.error(e); $('menu').replaceChildren(el('p', { className: 'wait', textContent: 'The menu did not load. Refresh the page, or message the shop to order.' })); });
draw();
// The phone bar hides while the box is on screen.
new IntersectionObserver(([x]) => $('bar').classList.toggle('off', x.isIntersecting), { threshold: 0, rootMargin: '0px 0px -80px' }).observe($('box'));
