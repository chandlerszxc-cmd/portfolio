'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const peso = c => '₱' + (c / 100).toLocaleString('en-PH', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const OUT = 'cubic-bezier(.22,1,.36,1)';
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
let changed = ''; // the item whose number should pop
function setQty(key, n) {
  changed = key;
  n = Math.max(0, Math.min(99, n));
  if (n) cart.set(key, n); else cart.delete(key);
  save(); draw(); changed = '';
}
function stepper(s) {
  const n = cart.get(s.key) || 0, box = el('span', { className: 'step' });
  const btn = (text, d, say) => { const b = el('button', { type: 'button', textContent: text }); b.setAttribute('aria-label', say + ' ' + label(s)); b.dataset.key = s.key; b.dataset.d = d; b.onclick = () => { const from = d > 0 && b.closest('.item'); setQty(s.key, n + d); if (from) fly(from, s.key); }; return b; };
  if (!n) { const b = btn('Add', 1, 'Add'); b.className = 'add'; box.append(b); }
  else box.append(btn('−', -1, 'Remove one'), el('span', { className: s.key === changed ? 'pop' : '', textContent: n }), btn('+', 1, 'Add one more'));
  return box;
}
// A copy of the photo travels from the menu to the order box (or to the bar on phones).
function fly(card, key) {
  const pic = card.querySelector('.pic img'), to = phone.matches ? $('bar') : [...$('pieces').children].find(p => p.dataset.p === key) || $('trayb');
  if (calm()) return;
  to.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: 320, delay: pic ? 430 : 0, easing: OUT });
  if (!pic) return;
  const a = pic.getBoundingClientRect(), b = to.getBoundingClientRect(), side = Math.min(a.width, a.height, 150);
  const c = el('img', { src: pic.src, alt: '', className: 'fly' });
  c.style.cssText = `width:${side}px;height:${side}px;left:${a.left + (a.width - side) / 2}px;top:${a.top + (a.height - side) / 2}px`;
  document.body.append(c);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * .45}px,${y * .45 - 70}px) scale(.8)`, opacity: 1, offset: .45 }, { transform: `translate(${x}px,${y}px) scale(.25)`, opacity: .5 }], { duration: 560, easing: 'cubic-bezier(.4,.1,.3,1)' }).finished.finally(() => c.remove());
}
let sumWas = '';
function draw() {
  const f = document.activeElement, inLines = !!f && $('lines').contains(f), fk = f && f.dataset.key, fd = f && f.dataset.d;
  document.querySelectorAll('[data-slot]').forEach(slot => slot.replaceChildren(stepper(sizes.get(slot.dataset.slot))));
  const had = new Set([...$('lines').children].map(l => l.dataset.l));
  $('lines').replaceChildren(...[...cart].map(([k, n]) => { const s = sizes.get(k), li = el('li', { className: had.has(k) ? '' : 'in' }); li.dataset.l = k; li.append( el('span', { className: 'what' }, el('b', { textContent: s.name }), el('small', { textContent: s.size })), stepper(s), el('span', { className: 'amt', textContent: peso(s.cents * n) })); return li; }));
  document.querySelectorAll('[data-count]').forEach(e => { const n = cart.get(e.dataset.count); e.textContent = n || ''; e.hidden = !n; });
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
  if (sum !== sumWas && count && !calm()) [$('total'), $('barT')].forEach(e => e.animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: OUT }));
  sumWas = sum;
  $('total').textContent = sum; $('barT').textContent = sum; $('barN').textContent = count + (count === 1 ? ' item' : ' items');
}
function drawMenu(items) {
  items.forEach(it => it.sizes.forEach(s => sizes.set(s.key, s)));
  try { for (const [k, n] of JSON.parse(sessionStorage.getItem(KEY) || '[]')) { const s = sizes.get(k); if (s && s.cents && !s.out && Number.isInteger(n) && n > 0 && n < 100) cart.set(k, n); } } catch (e) {}
  const cats = [...new Set(items.map(i => i.cat))];
  $('cats').replaceChildren(...(cats.length > 1 ? cats.map((c, i) => el('a', { href: '#c' + i, textContent: c })) : []));
  $('menu').replaceChildren(...cats.map((c, i) => el('section', { id: 'c' + i }, el('h2', { textContent: c }), el('div', { className: 'items' }, ...items.filter(x => x.cat === c).map(it => {
    const gone = it.sizes.every(s => s.out), pic = el('div', { className: 'pic' }), id = 'i' + items.indexOf(it);
    if (it.photo) { const im = el('img', { src: it.photo, alt: '', loading: i ? 'lazy' : 'eager', width: 640, height: 480 }); im.onerror = () => { im.replaceWith(el('i', { textContent: it.name[0] })); it.sizes.forEach(s => s.photo = ''); draw(); }; pic.append(im); } else pic.append(el('i', { textContent: it.name[0] }));
    if (gone) pic.append(el('span', { className: 'gone', textContent: 'Sold out' }));
    const can = it.sizes.filter(s => s.cents && !s.out), first = can.find(s => cart.has(s.key)) || can[0], act = el('div', { className: 'act' });
    if (first) act.dataset.slot = first.key; else act.textContent = gone ? 'Not available right now' : 'Message us to order this';
    const price = s => el('span', { className: 'cost', textContent: s.cents ? peso(s.cents) : 'Ask for price' });
    let pick;
    if (it.sizes.length === 1) pick = el('p', { className: 'one' }, el('span', { textContent: it.sizes[0].size }), price(it.sizes[0]));
    else {
      pick = el('div', { className: 'sizes', role: 'radiogroup' }); pick.setAttribute('aria-label', 'Size of ' + it.name);
      pick.append(...it.sizes.map(s => {
        const r = el('input', { type: 'radio', name: id, checked: s === first, disabled: !can.includes(s) }), n = el('em', { hidden: true });
        n.dataset.count = s.key; r.onchange = () => { act.dataset.slot = s.key; draw(); };
        return el('label', { className: s.out ? 'no' : '' }, r, el('b', { textContent: s.size || 'Each' }), s.out ? el('span', { className: 'cost', textContent: 'Sold out' }) : price(s), n);
      }));
    }
    return el('article', { id, className: gone ? 'item out' : 'item' }, pic, el('div', { className: 'txt' }, el('h3', { textContent: it.name }), el('p', { textContent: it.about })), pick, act);
  })))));
  draw(); hero(items); reveal(); spy();
}

/* ---------- motion and navigation ---------- */
// The opening box: one treat from each section first, then the rest.
function hero(items) {
  const good = items.filter(i => i.photo && i.sizes.some(s => s.cents && !s.out)), seen = new Set();
  const mix = [...good.filter(i => !seen.has(i.cat) && seen.add(i.cat)), ...good].filter((x, i, all) => all.indexOf(x) === i).slice(0, good.length < 6 ? 3 : 6);
  if (mix.length < 3) { document.querySelector('.open').hidden = true; return; }
  $('heroTray').replaceChildren(...mix.map((it, i) => {
    const a = el('a', { href: '#i' + items.indexOf(it) }, el('img', { src: it.photo, alt: '', width: 640, height: 480 }), el('span', { textContent: it.name })), li = el('li', {}, a);
    a.onclick = e => { e.preventDefault(); const c = document.querySelector(a.getAttribute('href')); c.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); c.classList.remove('glow'); void c.offsetWidth; c.classList.add('glow'); (c.querySelector('.act button') || c).focus({ preventScroll: true }); };
    li.style.setProperty('--n', i); return li;
  }));
  document.querySelector('.open').classList.add('go-open');
}
function reveal() {
  if (calm() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.filter(x => x.isIntersecting).forEach((x, i) => { x.target.style.setProperty('--n', i); x.target.classList.add('on'); io.unobserve(x.target); }), { rootMargin: '0px 0px -40px' });
  document.querySelectorAll('.item').forEach(x => { x.classList.add('r'); io.observe(x); });
}
// The pill in the section bar follows the part of the menu on screen.
function spy() {
  const links = [...$('cats').children]; if (!links.length) return;
  const pill = el('i', { className: 'pill' }); $('cats').prepend(pill);
  const mark = a => {
    links.forEach(l => l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    pill.style.width = a.offsetWidth + 'px'; pill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
    $('cats').scrollTo({ left: a.offsetLeft - ($('cats').clientWidth - a.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  };
  const now = () => { const tops = links.map(l => document.querySelector(l.hash).getBoundingClientRect().top), end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; return links[Math.max(0, tops.findLastIndex(t => t < innerHeight * .4))] || (end && links.at(-1)); };
  let was, due; const tick = () => { due = 0; const a = now(); if (a !== was) mark(was = a); };
  addEventListener('scroll', () => { due = due || requestAnimationFrame(tick); }, { passive: true });
  addEventListener('resize', () => mark(was)); document.fonts?.ready.then(() => mark(was)); mark(was = now());
}
// On phones the order opens as a sheet from the bottom. The phone's Back button closes it.
const phone = matchMedia('(max-width:940px)'); let sheet = false;
function setSheet(on) {
  sheet = on && phone.matches;
  document.documentElement.classList.toggle('sheet', sheet);
  $('shade').hidden = !sheet; $('box').inert = phone.matches && !sheet;
  document.querySelectorAll('[data-page]').forEach(e => e.inert = sheet);
  if (sheet) { $('box').setAttribute('role', 'dialog'); $('box').setAttribute('aria-modal', 'true'); $('box').scrollTop = 0; $('hide').focus(); }
  else { $('box').removeAttribute('role'); $('box').removeAttribute('aria-modal'); }
}
const closeSheet = () => { if (history.state?.sheet) history.back(); else setSheet(false); };
$('bar').onclick = () => { history.pushState({ sheet: 1 }, ''); setSheet(true); };
$('hide').onclick = $('shade').onclick = closeSheet;
addEventListener('popstate', () => { if (sheet) { setSheet(false); ($('bar').hidden ? document.querySelector('.act button') : $('bar'))?.focus({ preventScroll: true }); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet && !$('done').open) closeSheet(); });
phone.onchange = () => setSheet(false);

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
  $('status').classList.toggle('yes', !!open);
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
['who', 'addr', 'day'].forEach(id => $(id).addEventListener('input', () => { if ($(id).value.trim()) { $(id + 'E').hidden = true; $(id).setAttribute('aria-invalid', 'false'); $(id).removeAttribute('aria-describedby'); } }));
const oneLine = id => $(id).value.trim().replace(/\s+/g, ' ');
const message = () => ['Hi ' + SHOP.name + '! I would like to order:', '',
  ...[...cart].map(([k, n]) => n + ' x ' + label(sizes.get(k)) + ' - ' + peso(sizes.get(k).cents * n)), '',
  'Total: ' + peso(total()) + (isDelivery() ? ' (delivery fee not included)' : ''), '',
  'Name: ' + oneLine('who'), isDelivery() ? 'Delivery to: ' + oneLine('addr') : 'Pickup', 'Date: ' + nice($('day').value),
  ...(oneLine('note') ? ['Note: ' + oneLine('note')] : []), '', 'Please confirm if this is okay. Thank you!'].join('\n');
async function copy() {
  let ok = false;
  try { await navigator.clipboard.writeText($('msg').value); ok = true; } catch (e) { $('msg').focus(); $('msg').select(); try { ok = document.execCommand('copy'); } catch (e2) {} $('msg').scrollTop = 0; }
  $('done').classList.toggle('ok', ok); $('copy').textContent = ok ? 'Copied' : 'Copy order'; clearTimeout(copy.t); copy.t = setTimeout(() => $('copy').textContent = 'Copy order', 2500);
  $('doneP').textContent = (ok ? 'Your order is copied.' : 'Press and hold the text below to copy it.') + (SHOP.sample ? ' This is a sample shop, so nothing was sent.' : ' Open Messenger, paste it in the chat and send. Your order is not placed until the shop replies.');
}
$('order').onsubmit = e => { e.preventDefault(); if (!cart.size || !check()) return; $('msg').value = message(); $('done').showModal(); $('copy').focus(); $('msg').scrollTop = 0; copy(); };
$('copy').onclick = copy;
$('shut').onclick = () => $('done').close();
if (/^https:\/\//.test(SHOP.messenger) && !SHOP.sample) $('open').href = SHOP.messenger; else $('open').hidden = true;
if (SHOP.sample) { $('doneT').textContent = 'What the shop would receive'; $('send').textContent = 'Preview the order message'; }

setupShop();
loadMenu().then(drawMenu).catch(e => { console.error(e); $('menu').replaceChildren(el('p', { className: 'wait', textContent: 'The menu did not load. Refresh the page, or message the shop to order.' })); });
draw();
if (history.state?.sheet) history.replaceState(null, '');
setSheet(false);
