'use strict';
const T = THREE, $ = i => document.getElementById(i), V = (x, y, z) => new T.Vector3(x, y, z);
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
$('how').textContent = touch ? '左下角的圓盤用來走路，手指在畫面右邊滑動可以轉頭。直接走上樓梯就會上樓。想在哪裡放東西，看著那裡按「回報」。' : '按 W A S D 或方向鍵走路，移動滑鼠轉頭，按住 Shift 走快一點。直接走上樓梯就會上樓，按 Esc 放開滑鼠。想在哪裡放東西，看著那裡按 R 回報。';
const R = new T.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' });
R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
const sc = new T.Scene(); sc.background = new T.Color('#b9d0e2'); sc.fog = new T.Fog('#b9d0e2', 18, 60);
const cam = new T.PerspectiveCamera(70, 1, .04, 90); cam.rotation.order = 'YXZ';
sc.add(new T.HemisphereLight('#dfeaf5', '#8a8074', .55));

const lin = c => new T.Color(c).convertSRGBToLinear();
/* ---------- 材質：1 個貼圖單位 = 1 公尺 ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(size, meters, base, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size); paint(g, size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / meters, 1 / meters); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t; }
const blob = (n, r0, r1, cs, al) => (g, s) => { for (let i = 0; i < n; i++) { const r = r0 + rnd() * (r1 - r0), x = rnd() * s, y = rnd() * s; for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { if (x + dx < -r || x + dx > s + r || y + dy < -r || y + dy > s + r) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r), c = cs[i % cs.length]; q.addColorStop(0, `rgba(${c},${al})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } } };
const speck = (n, r0, r1, cs) => (g, s) => { for (let i = 0; i < n; i++) { g.fillStyle = cs[i % cs.length]; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, r0 + rnd() * (r1 - r0), r0 + rnd() * (r1 - r0), rnd() * 3, 0, 7); g.fill(); } };
const LOOK = {
  '內牆 米白': [tex(512, 3, '#e9e2cf', blob(60, 40, 150, ['214,204,180', '246,241,228'], .35))],
  '外牆 洗石子': [tex(512, .8, '#8d877c', speck(9000, 1, 3.2, ['#3f3c38', '#c9c3b6', '#6f6a61', '#a9a294', '#57534d']))],
  '外牆 灰水泥': [tex(512, 3, '#aeb1b6', blob(70, 30, 140, ['140,144,152', '190,193,198'], .4))],
  '地面 水泥': [tex(1024, 4, '#a39b8f', (g, s) => { blob(130, 40, 190, ['126,117,106', '181,172,160'], .4)(g, s); speck(500, .5, 1.6, ['#6d655c', '#c9c1b4'])(g, s); })],
  '水泥': [tex(512, 2.5, '#b9b3a7', blob(80, 25, 120, ['150,144,134', '205,200,190'], .35))],
  '樓梯踏面 水泥': [tex(512, 1.5, '#8f877d', (g, s) => { blob(80, 20, 100, ['102,95,87', '165,157,146'], .45)(g, s); speck(300, .6, 2, ['#5f5850', '#bdb5a8'])(g, s); })],
  '窗框 黑鋁': [null, '#26282c'], '鋼材 鍍鋅': [tex(512, 1.5, '#aab2b9', blob(90, 15, 70, ['136,145,153', '199,206,211'], .4))], '鋼材 紅丹漆': [null, '#74352d'], '鄰房白牆': [null, '#dfe0e0'],
  '紅磚': [tex(512, 1, '#b9a694', (g, s) => { const h = s / 14, w = s / 4; for (let j = 0; j < 14; j++) for (let i = -1; i < 5; i++) { g.fillStyle = ['#9c4a33', '#a9553b', '#8f4230'][(i + 7 * j + 9) % 3]; g.fillRect(i * w + (j % 2) * w / 2 + 2, j * h + 2, w - 5, h - 5); } })],
  '花磚': [null, '#cfcabd'], '巷子路面': [tex(512, 2, '#76777a', speck(6000, .5, 1.6, ['#5b5c60', '#8d8e90', '#6a6b6e']))],
};
const LM = 1.6 * 1.15; // 光影貼圖的最亮值 × 整體亮度

/* ---------- 碰撞：全部三角形，身體用兩顆球，腳用往下找地面 ---------- */
const tris = []; const RAD = .2, STEP = .42, EYE = 1.56;
function addTris(o) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, g = i => V().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld);
  for (let i = 0; i < n; i += 3) { const t = new T.Triangle(g(i), g(i + 1), g(i + 2)); if (t.getArea() < 1e-7) continue; tris.push({ t, n: t.getNormal(V()), b: new T.Box3().setFromPoints([t.a, t.b, t.c]) }); } }
function solidBox(b) { const g = new T.BoxGeometry(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), m = new T.Mesh(g); b.getCenter(m.position); m.updateMatrixWorld(); addTris(m); }
function level(x, z, lo, hi, up) { // 在 lo～hi 之間找地面（up=false 取最高）或頭頂（取最低）
  let r = null; for (const q of tris) { const b = q.b; if (Math.abs(q.n.y) < .3 || x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z || b.max.y < lo || b.min.y > hi) continue; const { a, b: B, c } = q.t, d = (B.z - c.z) * (a.x - c.x) + (c.x - B.x) * (a.z - c.z), u = ((B.z - c.z) * (x - c.x) + (c.x - B.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = u * a.y + v * B.y + (1 - u - v) * c.y; if (y < lo || y > hi) continue; if (r === null || (up ? y < r : y > r)) r = y; } return r; }
const cp = V(), ce = V(), bx = new T.Box3();
function push(p) { for (let it = 0; it < 3; it++) { let hit = false; for (const h of [.64, 1.12]) { ce.set(p.x, p.y + h, p.z); bx.min.set(ce.x - RAD, ce.y - RAD, ce.z - RAD); bx.max.set(ce.x + RAD, ce.y + RAD, ce.z + RAD);
  for (const q of tris) { if (!bx.intersectsBox(q.b)) continue; q.t.closestPointToPoint(ce, cp); const dx = ce.x - cp.x, dy = ce.y - cp.y, dz = ce.z - cp.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= RAD * RAD) continue; const hd = Math.hypot(dx, dz); if (hd < 1e-6) continue; const need = Math.sqrt(Math.max(0, RAD * RAD - dy * dy)) - hd + 1e-4; p.x += dx / hd * need; p.z += dz / hd * need; ce.x = p.x; ce.z = p.z; hit = true; } } if (!hit) break; } return p; }
const me = { p: V(0, 0, 0), y: 0, yaw: 0, pitch: 0, eye: EYE };
function tryMove(dx, dz) { const q = push(V(me.p.x + dx, me.p.y, me.p.z + dz)); if (Math.hypot(q.x - me.p.x, q.z - me.p.z) > .4) return false; const g = level(q.x, q.z, me.p.y - .62, me.p.y + STEP, false); if (g === null) return false;
  const c = level(q.x, q.z, g + .7, g + 2.2, true); if (c !== null && c - g < 1.3) return false; q.y = g; me.p.copy(q); return true; }
function walk(dx, dz) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .08)); for (let i = 0; i < n; i++) if (!tryMove(dx / n, dz / n)) { if (!tryMove(dx / n, 0)) tryMove(0, dz / n); } }

/* ---------- 站點 ---------- */
let SPOTS = [], loaded = false, started = false;
function goTo(s) { const g = level(s.x, s.z, s.y - .6, s.y + .5, false); me.p.set(s.x, g === null ? s.y : g, s.z); me.y = me.p.y; me.yaw = s.yaw; me.pitch = s.pitch || 0; }
let tip = 0; function hint(t, ms = 3500) { const h = $('hint'); if (h.textContent !== t) h.textContent = t; h.style.opacity = 1; clearTimeout(tip); tip = setTimeout(() => h.style.opacity = 0, ms); }
function mark() { const p = me.p, D = 6.45; const k = p.z > .1 && p.y < 1 ? 0 : p.z < -D - .1 ? 5 : p.y > 5.5 ? 4 : p.y > 2.7 ? (p.z < -3.1 ? 3 : 2) : 1; [...$('top').children].forEach((b, i) => { const on = i === k; if ((b.getAttribute('aria-current') === 'true') !== on) { b.setAttribute('aria-current', on); if (on && started) b.scrollIntoView({ inline: 'center', block: 'nearest' }); } }); }

/* ---------- 載入 ---------- */
const lmT = new T.TextureLoader().load('light.jpg'); lmT.flipY = false; lmT.encoding = T.GammaEncoding;
new T.GLTFLoader().load('shop.glb', g => {
  g.scene.updateMatrixWorld(true); const add = [];
  g.scene.traverse(o => { if (!o.isMesh) return; const k = o.material.name, [map, color] = LOOK[k] || [null, '#cccccc'], root = (() => { let q = o; while (q.parent && q.parent !== g.scene) q = q.parent; return q.name; })();
    if (root === 'glass') { o.material = new T.MeshBasicMaterial({ color: '#dcebea', transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide }); addTris(o); }
    else if (root === 'far') { o.material = new T.MeshBasicMaterial({ color: lin('#8f9295') }); }
    else if (root === 'lamp') { o.material = k === '燈 燈罩' ? new T.MeshBasicMaterial({ color: lin('#fff1d6').multiplyScalar(2.2) }) : k === '燈 竹篾' ? new T.MeshLambertMaterial({ color: lin('#c68a41'), emissive: lin('#b8742c'), emissiveIntensity: .55, side: T.DoubleSide }) : new T.MeshLambertMaterial({ color: lin('#26211d') }); }
    else if (root === 'breeze') { o.material = new T.MeshLambertMaterial({ color: lin(color), side: T.DoubleSide }); o.updateMatrixWorld(); add.push(o); }
    else { o.material = new T.MeshBasicMaterial({ map, color: lin(color || '#ffffff'), lightMap: lmT, lightMapIntensity: LM, side: T.DoubleSide }); addTris(o); } });
  add.forEach(o => { const b = new T.Box3().setFromObject(o), mid = (b.min.y + b.max.y) / 2, p = o.geometry.attributes.position, L = new T.Box3(), H = new T.Box3(), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); (v.y < mid ? L : H).expandByPoint(v); } [L, H].forEach(q => !q.isEmpty() && solidBox(q)); });
  sc.add(g.scene); const sun = new T.DirectionalLight('#fff3dc', .7); sun.position.set(6, 12, 8); sc.add(sun);
  SPOTS = [['大門外', 1.75, -.3, 3.0, 0, .06], ['一樓', 1.75, 0, .1, 0], ['二樓前間', 1.35, 3.67, -2.3, Math.PI], ['二樓後間', 2.1, 3.67, -3.9, -.35], ['三樓', 1.2, 6.84, -5.6, Math.PI], ['中庭', 2.9, 0, -7.2, .25]].map(([n, x, y, z, yaw, pitch]) => ({ n, x, y, z, yaw, pitch }));
  $('top').replaceChildren(...SPOTS.map(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.n; b.onclick = () => { goTo(s); $('cv').focus(); }; return b; }));
  goTo(SPOTS[0]); loaded = true; $('start').disabled = false; $('start').textContent = '走進去';
}, null, () => { $('start').textContent = '載入失敗，請重新整理'; });
$('start').onclick = () => { $('go').hidden = true; started = true; $('rp').hidden = !window.REPORT_ON; $('cv').focus(); if (!touch) lock(); };

/* ---------- 操作 ---------- */
const key = {}, joy = { x: 0, y: 0 }; const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => { if (K[e.code] && started && !paused) { key[K[e.code]] = 1; if (e.code.startsWith('Arrow')) e.preventDefault(); } }); addEventListener('keyup', e => { if (K[e.code]) key[K[e.code]] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
const cv = $('cv'); function lock() { try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch (e) { } }
function look(dx, dy, s) { me.yaw -= dx * s; me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch - dy * s)); }
document.addEventListener('mousemove', e => { if (document.pointerLockElement === cv) look(e.movementX, e.movementY, .0023); });
let lk = null; cv.addEventListener('pointerdown', e => { if (!started) return; if (e.pointerType === 'mouse' && document.pointerLockElement !== cv) lock(); if (lk === null) { lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } } });
cv.addEventListener('pointermove', e => { if (!lk || e.pointerId !== lk.id || document.pointerLockElement === cv) return; look(e.clientX - lk.x, e.clientY - lk.y, .0052); lk.x = e.clientX; lk.y = e.clientY; });
['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => { if (lk && e.pointerId === lk.id) lk = null; }));
{ const j = $('joy'), kn = j.firstChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(), m = r.width / 2; let x = (e.clientX - r.left - m) / 46, y = (e.clientY - r.top - m) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; kn.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); e.preventDefault(); }); j.addEventListener('pointermove', e => e.pointerId === id && mv(e)); ['pointerup', 'pointercancel'].forEach(n => j.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; kn.style.transform = ''; })); }
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- 每一格 ---------- */
let paused = false; // 回報視窗開著的時候不走也不畫
let vx = 0, vz = 0, last = 0, low = false;
function step(dt) {
  if (key.tl) me.yaw += 1.8 * dt; if (key.tr) me.yaw -= 1.8 * dt;
  let f = (key.f ? 1 : 0) - (key.b ? 1 : 0) - joy.y, s = (key.r ? 1 : 0) - (key.l ? 1 : 0) + joy.x; const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
  const sp = key.run ? 3.2 : 1.7, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), tx = (-sn * f + cs * s) * sp, tz = (-cs * f - sn * s) * sp, k = 1 - Math.exp(-12 * dt); vx += (tx - vx) * k; vz += (tz - vz) * k;
  if (loaded && Math.hypot(vx, vz) > .01) walk(vx * dt, vz * dt);
  me.y += (me.p.y - me.y) * (1 - Math.exp(-14 * dt)); const c = level(me.p.x, me.p.z, me.p.y + 1, me.p.y + 2.1, true), e = c === null ? EYE : Math.min(EYE, c - me.p.y - .12); me.eye += (e - me.eye) * (1 - Math.exp(-10 * dt));
  const lw = e < EYE - .04; if (lw && !low && started) hint('這裡很矮，要低頭過'); low = lw;
}
function draw(t) { requestAnimationFrame(draw); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!loaded || paused) return; step(dt); mark(); cam.position.set(me.p.x, me.y + me.eye, me.p.z); cam.rotation.set(me.pitch, me.yaw, 0); R.render(sc, cam); }
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size(); requestAnimationFrame(draw);
