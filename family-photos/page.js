{
const $ = i => document.getElementById(i), S = window.familyStore;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const keep = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
let all = [], now = [], at = 0, name = keep.get('familyName', ''), mine = keep.get('familyMine', {}), caps = {}, urls = {}, busy = false;
const pad = n => String(n).padStart(3, '0'), day = t => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const plain = /^(The dog|A dog|Other passengers|Other guests|A server|A dealer|Guests)$/;
const tests = { names: e => e.others && !plain.test(e.others), date: e => /^About|early/.test(e.date), said: e => (caps[e.key] || []).length, fam: e => e.family, hand: e => e.has_hand };
const need = async (bucket, paths) => { // Links last 6 hours; ask again after 5.
  const old = Date.now() - 18e6, miss = [...new Set(paths)].filter(p => p && !(urls[bucket + p]?.t > old));
  if (miss.length) { const got = await S.links(bucket, miss); for (const p in got) urls[bucket + p] = { u: got[p], t: Date.now() } }
};
const url = (b, p) => urls[b + p]?.u || '', small = e => e.family ? ['family-uploads', e.preview] : ['sheet', `s/${pad(e.id)}.jpg`];

const eye = new IntersectionObserver(async v => {
  const im = v.filter(x => x.isIntersecting).map(x => x.target); if (!im.length) return; im.forEach(i => eye.unobserve(i));
  try { for (const b of ['sheet', 'family-uploads']) await need(b, im.filter(i => i.dataset.b === b).map(i => i.dataset.p)) } catch { im.forEach(i => i.alt = 'Picture did not load. ' + i.alt); return }
  im.forEach(i => { const u = url(i.dataset.b, i.dataset.p); if (u) i.src = u });
}, { rootMargin: '900px' });

const index = () => all.forEach(e => e.hay = [e.title, e.date, e.people.join(' '), e.others, e.front, e.back, e.grp, e.author, ...(caps[e.key] || []).map(c => c.body + ' ' + c.author)].join(' ').toLowerCase());
const card = (e, i) => {
  const [b, p] = small(e), n = (caps[e.key] || []).length;
  return `<li><button data-i="${i}"><div class="pic">${p ? `<img data-b="${b}" data-p="${esc(p)}" alt="${esc(e.title)}">` : 'Preview coming soon'}</div><div class="when"><b>${esc(e.date || 'No date yet')}</b><i>${e.family ? '' : e.id}</i></div><span>${esc(e.title)}</span><span class="who">${esc([e.people.join(', '), e.others && 'Not named: ' + e.others, e.family && 'Added by ' + e.author].filter(Boolean).join('. '))}</span>${n ? `<span class="said">${n} family caption${n > 1 ? 's' : ''}</span>` : ''}</button></li>`;
};
const draw = () => {
  const w = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), p = $('who').value, t = tests[$('need').value];
  now = all.filter(e => (!p || e.people.includes(p)) && (!t || t(e)) && w.every(x => /^\d{1,3}$/.test(x) ? +x === e.id : e.hay.includes(x)));
  $('count').textContent = now.length + (now.length === 1 ? ' photo' : ' photos');
  const by = new Map(); now.forEach((e, i) => { const k = e.family ? 'Added by family' : e.sort.slice(0, 3) + '0s'; by.has(k) || by.set(k, []); by.get(k).push([e, i]) });
  $('jump').innerHTML = [...by.keys()].map((k, i) => `<a href="#g${i}">${k}</a>`).join('');
  $('m').innerHTML = [...by].map(([k, v], i) => `<section id="g${i}"><h2>${k}</h2><ul>${v.map(x => card(...x)).join('')}</ul></section>`).join('') || '<p>No photos match. Clear the search or choose Everyone and All photos.</p>';
  eye.disconnect(); $('m').querySelectorAll('img[data-p]').forEach(i => eye.observe(i));
};
const drawCaps = e => {
  $('caps').innerHTML = (caps[e.key] || []).map(c => `<div class="cap"><p>${esc(c.body)}</p><small>${esc(c.author)}, ${esc(day(c.created_at))}</small>${mine[c.id] ? ` <button type="button" class="x" data-k="caption" data-r="${esc(c.id)}">Remove</button>` : ''}</div>`).join('') || '<p>No captions yet.</p>';
};
const show = async i => {
  at = (i + now.length) % now.length; const e = now[at], im = $('di');
  im.alt = e.title; im.removeAttribute('src'); im.hidden = false; $('dn').textContent = ''; $('dt').textContent = e.title; $('ct').value = keep.get('draft' + e.key, ''); $('cerr').textContent = $('serr').textContent = '';
  $('dl').innerHTML = [['Number', e.family ? '' : e.id], ['Date', e.date], ['People', e.people.join(', ')], ['Not named', e.others], ['On the front', e.front], ['On the back', e.back], ['Added by', e.author]].filter(r => r[1]).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('') + (e.has_hand ? '<dt>Handwriting on the back</dt><dd><img class="hw" id="hw" alt="The handwriting"></dd>' : '') + (e.family && mine[e.id] ? `<dd><button type="button" class="x" data-k="upload" data-r="${esc(e.id)}">Remove this photo</button></dd>` : '');
  drawCaps(e);
  const [b, s] = small(e), big = e.family ? e.preview : `l/${pad(e.id)}.jpg`, hw = e.has_hand ? `h/${pad(e.id)}.jpg` : '';
  if (!s) { im.hidden = true; $('dn').textContent = 'Preview coming soon' }
  else { if (url(b, s)) im.src = url(b, s); try { await need(b, [big, hw]) } catch { if (now[at] === e && !im.src) $('dn').textContent = 'The picture did not load. Close it and try again.'; return } if (now[at] === e) { if (url(b, big)) im.src = url(b, big); if (hw && $('hw')) $('hw').src = url(b, hw) } }
};
const load = async () => {
  $('m').innerHTML = '<p>Loading the photos…</p>'; $('me').textContent = name;
  const [ph, up, cs] = await Promise.all([S.photos(), S.uploads(), S.captions()]);
  caps = {}; cs.forEach(c => (caps[c.upload_id || c.photo_id] ??= []).push(c));
  all = [...up.map(u => ({ ...u, key: u.id, family: true, title: u.about || 'Photo from ' + u.author, date: u.taken, people: u.people.split(',').map(x => x.trim()).filter(Boolean), others: '', front: '', back: '', sort: '' })), ...ph.map(p => ({ ...p, key: p.id }))];
  index(); const c = {}, had = $('who').value; all.forEach(e => e.people.forEach(p => c[p] = (c[p] || 0) + 1));
  $('who').innerHTML = '<option value="">Everyone</option>' + Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b)).map(p => `<option value="${esc(p)}">${esc(p)} (${c[p]})</option>`).join(''); $('who').value = c[had] ? had : '';
  draw();
};
const open = async () => { $('gate').hidden = true; $('app').hidden = false; try { await load() } catch (e) { console.error(e); $('m').innerHTML = '<p class="err">The photos did not load. Check your connection and reload the page.</p>' } };
const gate = () => { $('app').hidden = true; $('gate').hidden = false; $('nm').value = name };

$('gate').onsubmit = async v => {
  v.preventDefault(); const b = v.target.querySelector('button'); b.disabled = true; $('gerr').textContent = '';
  try { await S.signIn($('pw').value.trim()); name = $('nm').value.trim(); keep.set('familyName', name); $('pw').value = ''; open() }
  catch (e) { $('gerr').textContent = e?.status === 400 ? 'That password didn\'t work. Check it and try again.' : e?.status === 429 ? 'Too many tries. Wait a few minutes and try again.' : 'The page couldn\'t connect. Check your internet and try again.' }
  b.disabled = false;
};
$('out').onclick = async () => { try { await S.signOut() } catch {} location.reload() };
$('m').onclick = v => { const b = v.target.closest('button[data-i]'); if (b) { show(+b.dataset.i); $('d').showModal() } };
$('prev').onclick = () => show(at - 1); $('next').onclick = () => show(at + 1); $('shut').onclick = () => $('d').close();
$('d').onkeydown = v => { if (v.target.matches('textarea')) return; if (v.key === 'ArrowLeft') show(at - 1); if (v.key === 'ArrowRight') show(at + 1) };
$('f').onsubmit = v => v.preventDefault(); $('f').oninput = draw;
$('jump').onclick = v => { const a = v.target.closest('a'); if (a) { v.preventDefault(); $(a.hash.slice(1)).scrollIntoView() } };
$('save').onclick = async () => {
  const e = now[at], b = $('save'); b.disabled = true; b.textContent = 'Getting the photo'; $('serr').textContent = '';
  try {
    const { url, name: file } = await S.original(e.family ? 'family' : 'catalog', e.family ? e.id : pad(e.id)), r = await fetch(url); if (!r.ok) throw new Error('Download ' + r.status);
    const a = document.createElement('a'), u = URL.createObjectURL(await r.blob()); a.href = u; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  } catch (x) { console.error(x); $('serr').textContent = 'The download didn\'t work. Try again.' }
  b.disabled = false; b.textContent = 'Download full size';
};
$('ct').oninput = () => keep.set('draft' + now[at].key, $('ct').value);
const own = (id, key) => { mine[id] = key; keep.set('familyMine', mine) };

$('cf').onsubmit = async v => {
  v.preventDefault(); if (busy) return; const e = now[at], body = $('ct').value.trim(); if (!body) return; busy = true; $('cerr').textContent = '';
  const id = crypto.randomUUID(), edit_key = crypto.randomUUID(), row = { id, author: name, body, photo_id: e.family ? null : e.id, upload_id: e.family ? e.id : null };
  try { await S.addCaption({ ...row, edit_key }); own(id, edit_key); keep.set('draft' + e.key, ''); (caps[e.key] ??= []).push({ ...row, created_at: new Date() }); index(); if (now[at] === e) { $('ct').value = ''; drawCaps(e) } }
  catch (x) { console.error(x); $('cerr').textContent = 'Your caption was not saved. It is still in the box, so try again.' }
  busy = false;
};
$('d').onclick = async v => {
  if (v.target === $('d')) return $('d').close();
  const b = v.target.closest('button[data-r]'); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Click again to remove'; return }
  const { k, r } = b.dataset, e = now[at]; b.disabled = true;
  try { if (!await S.remove(k, r, mine[r])) throw 0; if (k === 'caption') { caps[e.key] = caps[e.key].filter(c => c.id !== r); index(); drawCaps(e) } else { $('d').close(); all = all.filter(x => x !== e); draw() } }
  catch { b.disabled = false; b.textContent = 'Not removed. Try again' }
};
$('d').onclose = () => { const y = scrollY; draw(); scrollTo(0, y) };

let picks = [];
const preview = async f => { // A smaller copy for the page, without the location or other hidden details.
  try {
    const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1500 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height); bm.close();
    return await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  } catch { return null }
};
const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff' };
$('addb').onclick = () => $('add').showModal(); $('ashut').onclick = () => $('add').close();
$('files').onchange = async () => {
  const fs = [...$('files').files]; $('files').value = ''; $('aerr').textContent = ''; const bad = [];
  for (const f of fs) {
    const ext = f.name.split('.').pop().toLowerCase();
    if (!types[ext] || f.size > 50e6) { bad.push(f.name); continue }
    const p = { f, ext, type: types[ext], small: await preview(f), el: document.createElement('div'), id: crypto.randomUUID() };
    p.el.className = 'pick'; p.el.innerHTML = `${p.small ? '<img alt="">' : '<div class="no">No preview here. It will still be added.</div>'}<div><label>What is happening?<input data-a="about" maxlength="2000"></label><label>Who is in it? Put commas between names<input data-a="people" maxlength="500"></label><label>When, even roughly?<input data-a="taken" maxlength="100"></label><button type="button" class="x">Leave this one out</button></div>`;
    if (p.small) p.el.querySelector('img').src = URL.createObjectURL(p.small);
    p.el.querySelector('.x').onclick = () => { if (busy) return; picks = picks.filter(x => x !== p); p.el.remove(); $('send').disabled = !picks.length };
    picks.push(p); $('picks').append(p.el);
  }
  $('send').disabled = !picks.length; if (bad.length) $('aerr').textContent = 'Not added: ' + bad.join(', ') + '. Photos must be picture files under 50 MB.';
};
$('af').onsubmit = async v => {
  v.preventDefault(); if (busy || !picks.length) return; busy = true; $('send').disabled = true; $('aerr').textContent = ''; const total = picks.length; let done = 0;
  try {
    for (const p of [...picks]) {
      $('send').textContent = `Adding ${done + 1} of ${total}`; const a = k => p.el.querySelector(`[data-a=${k}]`).value.trim(), original = `original/${p.id}.${p.ext}`, small = p.small ? `preview/${p.id}.jpg` : null;
      if (!p.sent) { await S.putFile(original, p.f, p.type); p.sent = 1 } if (small && !p.sent2) { await S.putFile(small, p.small, 'image/jpeg'); p.sent2 = 1 }
      const edit_key = crypto.randomUUID(); await S.addUpload({ id: p.id, author: name, original, preview: small, file_name: p.f.name.slice(0, 299), about: a('about'), people: a('people'), taken: a('taken'), edit_key });
      own(p.id, edit_key); done++; picks = picks.filter(x => x !== p); p.el.remove();
    }
    $('add').close();
  } catch (x) { console.error(x); $('aerr').textContent = `${done} of ${total} added. The rest are still listed here, so try again.` }
  busy = false; $('send').textContent = 'Add to the family photos'; $('send').disabled = !picks.length; if (done) await load().catch(() => {});
};
S.signedIn().then(y => y && name ? open() : gate(), gate);
}
