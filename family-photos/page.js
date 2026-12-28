{
const $ = i => document.getElementById(i), S = window.familyStore;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const keep = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
let all = [], now = [], at = 0, name = keep.get('familyName', ''), mine = keep.get('familyMine', {}), caps = {}, tags = {}, spot = null, rings = keep.get('familyRings', true), urls = {}, busy = false;
const pad = n => String(n).padStart(3, '0'), day = t => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const plain = /^(The dog|A dog|Other passengers|Other guests|A server|A dealer|Guests)$/;
const tests = { names: e => e.others && !plain.test(e.others), date: e => /^About|early/.test(e.date), said: e => caps[e.key]?.length || tags[e.key]?.length, fam: e => e.family, hand: e => e.has_hand, guess: e => e.guess };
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

const index = () => all.forEach(e => e.hay = [e.title, e.date, e.people.join(' '), e.others, e.front, e.back, e.grp, e.author, ...(caps[e.key] || []).map(c => c.body + ' ' + c.author), ...(tags[e.key] || []).map(t => t.name + ' ' + t.author)].join(' ').toLowerCase());
const card = (e, i) => {
  const [b, p] = small(e), n = (caps[e.key] || []).length, f = (tags[e.key] || []).length;
  return `<li><button data-i="${i}"><div class="pic">${p ? `<img data-b="${b}" data-p="${esc(p)}" alt="${esc(e.title)}">` : 'Preview coming soon'}</div><div class="when"><b>${esc(e.date || 'No date yet')}</b><i>${e.family ? '' : e.id}</i></div><span>${esc(e.title)}</span><span class="who">${esc([e.people.join(', '), e.others && 'Not named: ' + e.others, e.family && 'Added by ' + e.author].filter(Boolean).join('. '))}</span>${n || f ? `<span class="said">${[n && `${n} family caption${n > 1 ? 's' : ''}`, f && `${f} face${f > 1 ? 's' : ''} named by family`].filter(Boolean).join(', ')}</span>` : ''}</button></li>`;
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
// Faces: each has a place on the photo (fractions of its width and height), the name Sally gave if any, and names from family.
const faces = e => {
  const im = $('di'), r = im.naturalWidth / im.naturalHeight || 1, got = tags[e.key] || [], known = e.faces || [], w = [...known].sort((a, b) => a[3] - b[3])[known.length >> 1]?.[3] || .09;
  const out = known.map(([id, x, y, w, h, sure]) => ({ id, x: x + w / 2, y: y + h / 2, w, h, sure, names: got.filter(t => t.face === id) }));
  for (const t of got) if (!known.some(k => k[0] === t.face)) { const o = out.find(o => o.id === t.face); o ? o.names.push(t) : out.push({ id: t.face, x: t.x, y: t.y, w, h: w * r * 1.25, names: [t] }) }
  return { list: out, size: { w, h: w * r * 1.25 } };
};
const drawFaces = () => {
  const e = now[at], im = $('di'), fx = $('fx'); if (!e || !$('d').open) return;
  fx.hidden = im.hidden || !im.naturalWidth || !rings; if (fx.hidden) return;
  const b = im.getBoundingClientRect(), p = im.parentNode.getBoundingClientRect(), k = Math.min(b.width / im.naturalWidth, b.height / im.naturalHeight), W = im.naturalWidth * k, H = im.naturalHeight * k;
  Object.assign(fx.style, { left: b.left - p.left + (b.width - W) / 2 + 'px', top: b.top - p.top + (b.height - H) / 2 + 'px', width: W + 'px', height: H + 'px' });
  const l = faces(e).list; if (spot && !l.some(f => f.id === spot.id)) l.push(spot);
  fx.innerHTML = l.map(f => { const d = Math.max(f.w * W, f.h * H, 14) * 1.15, n = f.sure || f.names.map(t => t.name).join(' or '); return `<button type="button" data-f="${esc(f.id)}" class="${n ? 'ok' : ''}${d < 26 ? ' sm' : ''}${spot?.id === f.id ? ' on' : ''}" style="left:${f.x * W - d / 2}px;top:${f.y * H - d / 2}px;width:${d}px;height:${d}px" title="${esc(n || 'Who is this?')}" aria-label="${esc(n || 'Face without a name')}"></button>` }).join('');
};
const drawTag = () => {
  const e = now[at], t = $('tag'), im = $('di'), swap = `<button type="button" class="x" id="ring">${rings ? 'Hide' : 'Show'} the circles</button>`;
  t.hidden = im.hidden; if (t.hidden) return;
  if (!spot) { const some = (e.faces || []).length; t.innerHTML = `<p>${!rings ? 'Show the circles to name a face.' : some ? 'Tap a face to say who it is. A dashed circle still needs a name. If a face has no circle, tap it anyway.' : 'Tap a face in the photo to say who it is.'}</p>${swap}`; return }
  const f = faces(e).list.find(f => f.id === spot.id) || spot, box = matchMedia('(max-width:700px)').matches ? 72 : 104, w = f.w * im.naturalWidth, h = f.h * im.naturalHeight, k = box / (Math.max(w, h) * 1.5);
  const said = (f.sure ? `<div class="said1"><b>${esc(f.sure)}</b><br><small>Named by Sally</small></div>` : '') + f.names.map(n => `<div class="said1"><b>${esc(n.name)}</b><br><small>${esc(n.author)}, ${esc(day(n.created_at))}</small>${mine[n.id] ? ` <button type="button" class="x" data-k="name" data-r="${esc(n.id)}">Remove</button>` : ''}</div>`).join('');
  t.innerHTML = `<div class="face"><div class="crop" role="img" aria-label="The face you tapped"></div><div>${said}<form id="nf"><label>${said ? 'Someone else? Add another name' : 'Who is this?'}<input id="fn" list="known" maxlength="120" autocomplete="off" required></label><div class="row"><button class="b go">Save name</button><button type="button" class="b" id="nx">Cancel</button></div><p class="err" id="nerr" role="alert"></p></form></div></div>`;
  Object.assign(t.querySelector('.crop').style, { backgroundImage: `url("${im.src}")`, backgroundSize: `${im.naturalWidth * k}px ${im.naturalHeight * k}px`, backgroundPosition: `${box / 2 - f.x * im.naturalWidth * k}px ${box / 2 - f.y * im.naturalHeight * k}px` });
  if (!said) $('fn').focus();
};
const pick = f => { spot = f; drawFaces(); drawTag() };
const show = async i => {
  spot = null;
  at = (i + now.length) % now.length; const e = now[at], im = $('di');
  im.alt = e.title; im.removeAttribute('src'); im.hidden = false; $('dn').textContent = ''; $('dt').textContent = e.title; $('ct').value = keep.get('draft' + e.key, ''); $('cerr').textContent = $('serr').textContent = '';
  $('dl').innerHTML = [['Number', e.family ? '' : e.id], ['Date', e.date], ['People', e.people.join(', ')], ['Not named', e.others], ['Not confirmed', e.guess && 'Some details here, such as a name, place or occasion, are a best guess. If you know, please add it.'], ['On the front', e.front], ['On the back', e.back], ['Added by', e.author]].filter(r => r[1]).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('') + (e.has_hand ? '<dt>Handwriting on the back</dt><dd><img class="hw" id="hw" alt="The handwriting"></dd>' : '') + (e.family && mine[e.id] ? `<dd><button type="button" class="x" data-k="upload" data-r="${esc(e.id)}">Remove this photo</button></dd>` : '');
  drawCaps(e); $('fx').hidden = $('tag').hidden = true;
  const [b, s] = small(e), big = e.family ? e.preview : `l/${pad(e.id)}.jpg`, hw = e.has_hand ? `h/${pad(e.id)}.jpg` : '';
  if (!s) { im.hidden = true; $('dn').textContent = 'Preview coming soon' }
  else { if (url(b, s)) im.src = url(b, s); try { await need(b, [big, hw]) } catch { if (now[at] === e && !im.src) $('dn').textContent = 'The picture did not load. Close it and try again.'; return } if (now[at] === e) { if (url(b, big)) im.src = url(b, big); if (hw && $('hw')) $('hw').src = url(b, hw) } }
};
const load = async () => {
  $('m').innerHTML = '<p>Loading the photos…</p>'; $('me').textContent = name;
  const [ph, up, cs, ns] = await Promise.all([S.photos(), S.uploads(), S.captions(), S.names()]);
  caps = {}; cs.forEach(c => (caps[c.upload_id || c.photo_id] ??= []).push(c)); tags = {}; ns.forEach(t => (tags[t.upload_id || t.photo_id] ??= []).push(t));
  all = [...up.map(u => ({ ...u, key: u.id, family: true, title: u.about || 'Photo from ' + u.author, date: u.taken, people: u.people.split(',').map(x => x.trim()).filter(Boolean), others: '', front: '', back: '', sort: '' })), ...ph.map(p => ({ ...p, key: p.id }))];
  index(); const c = {}, had = $('who').value; all.forEach(e => e.people.forEach(p => c[p] = (c[p] || 0) + 1));
  $('who').innerHTML = '<option value="">Everyone</option>' + Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b)).map(p => `<option value="${esc(p)}">${esc(p)} (${c[p]})</option>`).join(''); $('who').value = c[had] ? had : ''; $('known').innerHTML = Object.keys(c).sort((a, b) => c[b] - c[a]).map(p => `<option value="${esc(p)}">`).join('');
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
$('m').onclick = v => { const b = v.target.closest('button[data-i]'); if (b) { $('d').showModal(); show(+b.dataset.i) } };
$('prev').onclick = () => show(at - 1); $('next').onclick = () => show(at + 1); $('shut').onclick = () => $('d').close();
$('d').onkeydown = v => { if (v.target.matches('textarea,input')) return; if (v.key === 'ArrowLeft') show(at - 1); if (v.key === 'ArrowRight') show(at + 1) };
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
$('di').onload = () => { drawFaces(); if (!spot) drawTag() };
addEventListener('resize', drawFaces);
$('fx').onclick = v => {
  const e = now[at], b = $('fx').getBoundingClientRect(), { list, size } = faces(e), at2 = v.target.closest('button');
  if (!v.detail && at2) return pick(list.find(f => f.id === at2.dataset.f) || spot); // chosen with the keyboard
  const x = v.clientX - b.left, y = v.clientY - b.top; // the nearest circle within reach of the tap, or a new one
  const near = list.map(f => [Math.hypot(f.x * b.width - x, f.y * b.height - y), f]).filter(([d, f]) => d <= Math.max(f.w * b.width, f.h * b.height, 14) * .575 + 8).sort((a, b) => a[0] - b[0])[0];
  if (near) return pick(near[1]);
  const fx = x / b.width, fy = y / b.height; pick({ id: `new-${Math.round(fx * 1000)}-${Math.round(fy * 1000)}`, x: fx, y: fy, ...size, names: [] });
};
$('tag').onclick = v => { if (v.target.id === 'nx') pick(null); if (v.target.id === 'ring') { rings = !rings; keep.set('familyRings', rings); pick(null) } };
$('tag').onsubmit = async v => {
  v.preventDefault(); const e = now[at], f = spot, body = $('fn').value.trim(); if (busy || !body || !f) return; busy = true; $('nerr').textContent = '';
  const id = crypto.randomUUID(), edit_key = crypto.randomUUID(), row = { id, author: name, name: body, face: f.id, x: Math.min(1, Math.max(0, f.x)), y: Math.min(1, Math.max(0, f.y)), photo_id: e.family ? null : e.id, upload_id: e.family ? e.id : null };
  try { await S.addName({ ...row, edit_key }); own(id, edit_key); (tags[e.key] ??= []).push({ ...row, created_at: new Date() }); index(); if (now[at] === e && spot === f) pick(null) }
  catch (x) { console.error(x); if ($('nerr') && now[at] === e) $('nerr').textContent = 'The name was not saved. It is still in the box, so try again.' }
  busy = false;
};
$('d').onclick = async v => {
  if (v.target === $('d')) return $('d').close();
  const b = v.target.closest('button[data-r]'); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Click again to remove'; return }
  const { k, r } = b.dataset, e = now[at]; b.disabled = true;
  try { if (!await S.remove(k, r, mine[r])) throw 0; if (k === 'caption') { caps[e.key] = caps[e.key].filter(c => c.id !== r); index(); drawCaps(e) } else if (k === 'name') { tags[e.key] = tags[e.key].filter(t => t.id !== r); index(); pick(null) } else { $('d').close(); all = all.filter(x => x !== e); draw() } }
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
