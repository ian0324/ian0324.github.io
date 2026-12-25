'use strict';
/* 回報：截圖 → 紅筆圈 → 打字、附參考圖 → 送到伺服器 */
const API = new URLSearchParams(location.search).get('api') && location.hostname === 'localhost' ? new URLSearchParams(location.search).get('api') : 'https://ian777.pythonanywhere.com/pos/api/report';
const MAXPIC = 6, pad = $('pad'), pg = pad.getContext('2d'); let shot = null, lines = [], pics = [], cur = null, at = null, busy = false;
const say = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : ''; };
function paint() { pg.drawImage(shot, 0, 0); pg.strokeStyle = '#e3140c'; pg.lineCap = pg.lineJoin = 'round'; pg.lineWidth = Math.max(5, pad.width / 130); for (const l of lines) { pg.beginPath(); l.forEach(([x, y], i) => pg[i ? 'lineTo' : 'moveTo'](x * pad.width, y * pad.height)); if (l.length === 1) pg.lineTo(l[0][0] * pad.width + .1, l[0][1] * pad.height); pg.stroke(); } }
/* 縮小後存 jpg，太大就再降品質 */
function jpg(src, w, h, most) { const k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); let q = .82, u; do { u = c.toDataURL('image/jpeg', q); q -= .12; } while (u.length > 800000 && q > .3); return u; }
const open_ = () => {
  if (document.pointerLockElement) document.exitPointerLock(); for (const k in key) key[k] = 0; joy.x = joy.y = 0; vx = vz = 0; paused = true;
  R.render(sc, cam); const c = $('cv'), k = Math.min(1, 1280 / Math.max(c.width, c.height)); shot = document.createElement('canvas'); shot.width = pad.width = Math.round(c.width * k); shot.height = pad.height = Math.round(c.height * k); shot.getContext('2d').drawImage(c, 0, 0, shot.width, shot.height);
  pad.style.maxHeight = '62vh'; pad.style.width = 'auto'; pad.style.maxWidth = '100%'; pad.style.justifySelf = 'center';
  at = { p: cam.position.toArray().map(v => +v.toFixed(2)), yaw: +me.yaw.toFixed(3), pitch: +me.pitch.toFixed(3), third, fov: cam.fov, aspect: +cam.aspect.toFixed(3), home, night, spot: [...$('top').children].find(b => b.getAttribute('aria-current') === 'true')?.textContent || '' };
  lines = []; say(''); $('send').hidden = false; paint(); $('sheet').hidden = false; $('sheet').scrollTop = 0; $('close').focus();
};
const shut = () => { if (busy) return; $('sheet').hidden = true; paused = false; last = performance.now(); $('cv').focus(); };
$('rp').onclick = open_; if (!touch) { $('rp').textContent = '回報（按 R）'; addEventListener('keydown', e => { if (e.code === 'KeyR' && started && window.REPORT_ON && !paused && !e.ctrlKey && !e.metaKey) { e.preventDefault(); open_(); } }); } $('close').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) shut(); });
const pos = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(v => +Math.max(0, Math.min(1, v)).toFixed(3)); };
pad.addEventListener('pointerdown', e => { cur = [pos(e)]; lines.push(cur); pad.setPointerCapture(e.pointerId); paint(); e.preventDefault(); });
pad.addEventListener('pointermove', e => { if (cur) { cur.push(pos(e)); paint(); } }); ['pointerup', 'pointercancel'].forEach(n => pad.addEventListener(n, () => { cur = null; }));
$('undo').onclick = () => { lines.pop(); paint(); }; $('clear').onclick = () => { lines = []; paint(); };
function thumbs() { $('pics').replaceChildren(...pics.map((u, i) => { const d = document.createElement('div'), m = new Image(), b = document.createElement('button'); m.src = u; m.alt = `參考圖 ${i + 1}`; b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', `拿掉參考圖 ${i + 1}`); b.onclick = () => { pics.splice(i, 1); thumbs(); }; d.append(m, b); return d; })); $('cnt').textContent = pics.length ? `${pics.length} 張，最多 ${MAXPIC} 張` : `最多 ${MAXPIC} 張`; $('file').disabled = pics.length >= MAXPIC; }
$('file').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; let bad = 0; const over = pics.length + fs.length > MAXPIC;
  for (const f of fs) { if (pics.length >= MAXPIC) break; const u = URL.createObjectURL(f), m = new Image(); try { m.src = u; await m.decode(); pics.push(jpg(m, m.naturalWidth, m.naturalHeight, 1280)); } catch (_) { bad++; } URL.revokeObjectURL(u); }
  thumbs(); say(bad ? `有 ${bad} 張圖打不開，請換成 JPG 或 PNG。` : over ? `一次最多 ${MAXPIC} 張，多的沒有放進來。` : '', true); };
/* 圈的中心打到哪個位置，回報時一起送，之後知道東西要放在哪 */
function aim() { const rc = new T.Raycaster(), out = []; for (const l of lines.slice(0, 12)) { const x = l.map(p => p[0]), y = l.map(p => p[1]), box = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2; rc.setFromCamera({ x: cx * 2 - 1, y: 1 - cy * 2 }, cam); const h = rc.intersectObjects(sc.children, true).find(q => !(q.object.material.transparent)); out.push({ box, hit: h ? h.point.toArray().map(v => +v.toFixed(2)) : null }); } return out; }
$('sheet').querySelector('form').onsubmit = async e => { e.preventDefault(); if (busy) return; const note = $('note').value.trim();
  if (!note && !lines.length && !pics.length) return say('先在圖上圈一下，或寫要放什麼。', true);
  busy = true; $('send').disabled = $('close').disabled = true; say('送出中');
  let ok = false, why = '送不出去，請檢查網路，再按一次送出。'; const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 60000);
  try { const body = { note, who: $('who').value.trim(), at: { ...at, marks: aim() }, pics: [jpg(pad, pad.width, pad.height, 1280), ...pics].map(u => u.split(',')[1]) };
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pos': '1' }, body: JSON.stringify(body), signal: ac.signal, credentials: 'omit' }), d = await r.json().catch(() => ({})); ok = r.ok && d.ok; if (!ok && d.error) why = d.error; } catch (_) { }
  clearTimeout(tm); busy = false; $('send').disabled = $('close').disabled = false;
  if (!ok) return say(why, true); pics = []; $('note').value = ''; thumbs(); shut(); hint('回報送出了，謝謝', 5000); };
