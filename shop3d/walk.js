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
const tris = []; const RAD = .2, STEP = .42, EYE = 1.63; // 身高 175 的眼睛高度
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
function goTo(s) { const g = level(s.x, s.z, s.y - .6, s.y + .5, false); me.p.set(s.x, g === null ? s.y : g, s.z); me.y = me.p.y; me.yaw = s.yaw; me.pitch = s.pitch || 0; face = me.yaw; camD = 0; }
let tip = 0; function hint(t, ms = 3500) { const h = $('hint'); if (h.textContent !== t) h.textContent = t; h.style.opacity = 1; clearTimeout(tip); tip = setTimeout(() => h.style.opacity = 0, ms); }
function mark() { const p = me.p, D = 6.45; const k = p.z > .1 && p.y < 1 ? 0 : p.z < -D - .1 ? 5 : p.y > 5.5 ? 4 : p.y > 2.7 ? (p.z < -3.1 ? 3 : 2) : 1; zone = k; [...$('top').children].forEach((b, i) => { const on = i === k; if ((b.getAttribute('aria-current') === 'true') !== on) { b.setAttribute('aria-current', on); if (on && started) b.scrollIntoView({ inline: 'center', block: 'nearest' }); } }); }

/* ---------- 載入 ---------- */
const lmT = new T.TextureLoader().load('light.jpg?v=5'); lmT.flipY = false; lmT.encoding = T.GammaEncoding;
new T.GLTFLoader().load('shop.glb?v=5', g => {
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
  makeDims(); goTo(SPOTS[0]); loaded = true; $('start').disabled = false; $('start').textContent = '走進去';
}, null, () => { $('start').textContent = '載入失敗，請重新整理'; });
$('start').onclick = () => { $('go').hidden = true; started = true; $('rp').hidden = !window.REPORT_ON; $('vw').hidden = $('dm').hidden = false; view3(false); setDims(false); $('cv').focus(); if (!touch) lock(); };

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

/* ---------- 人形：175 公分，第三人稱才看得到 ---------- */
const man = new T.Group(); man.visible = false; sc.add(man); let third = false, gait = 0, camD = 0, camS = 0, face = 0;
const J = (() => {
  const m = c => new T.MeshLambertMaterial({ color: lin(c) }), top = m('#6a6274'), low = m('#3d3a42'), skin = m('#c99b7c'), hair = m('#2a2320'), shoe = m('#26231f');
  const add = (g, G, mt, y, sx = 1, sy = 1, sz = 1, z = 0) => { const o = new T.Mesh(G, mt); o.position.set(0, y, z); o.scale.set(sx, sy, sz); o.raycast = () => { }; g.add(o); return o; };
  const ball = new T.SphereGeometry(1, 18, 14), limb = (p, x, y, r0, r1, l, mt) => { const g = new T.Group(); g.position.set(x, y, 0); p.add(g); add(g, new T.CylinderGeometry(r0, r1, l, 14), mt, -l / 2); add(g, ball, mt, 0, r0, r0, r0); add(g, ball, mt, -l, r1, r1, r1); return g; };
  const hip = new T.Group(); hip.position.y = .9; man.add(hip); const body = new T.Group(); hip.add(body);
  add(body, ball, low, .02, .165, .12, .115); add(body, new T.CylinderGeometry(.185, .172, .46, 24), top, .26, 1, 1, .7); add(body, ball, top, .49, .185, .085, .118);
  add(body, new T.CylinderGeometry(.05, .055, .12, 12), skin, .58); add(body, ball, skin, .722, .09, .125, .105); add(body, ball, hair, .742, .097, .112, .108, .014);
  const leg = s => { const t = limb(hip, s * .085, 0, .078, .058, .43, low), k = limb(t, 0, -.43, .057, .042, .4, low); add(k, ball, shoe, -.43, .048, .04, .125, -.045); return [t, k]; };
  const arm = s => { const t = limb(body, s * .205, .48, .05, .04, .28, top), k = limb(t, 0, -.28, .039, .03, .24, top); add(k, ball, skin, -.28, .034, .055, .042); t.rotation.z = s * .1; return [t, k]; };
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(20,16,12,.55)'); q.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const sh = new T.Mesh(new T.PlaneGeometry(.8, .8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .012; sh.raycast = () => { }; man.add(sh);
  return { hip, body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)] }; })();
function pose(dt) { // 走多快擺多快；頭頂太矮就彎膝蓋
  const v = Math.hypot(vx, vz), am = Math.min(1, v / 1.5); gait += v * dt * 4.4; if (v > .15) { let d = Math.atan2(-vx, -vz) - face; d = Math.atan2(Math.sin(d), Math.cos(d)); face += d * (1 - Math.exp(-10 * dt)); }
  const dn = Math.max(0, EYE - me.eye), a = Math.acos(Math.max(.35, 1 - dn / .86)); J.hip.position.y = .9 - dn - .02 * am * Math.abs(Math.sin(gait)); J.body.rotation.x = -.05 * am;
  J.legs.forEach(([t, k], i) => { const s = Math.sin(gait + i * Math.PI); t.rotation.x = a + s * .5 * am; k.rotation.x = -2 * a - Math.max(0, Math.cos(gait + i * Math.PI)) * .75 * am; }); J.arms.forEach(([t, k], i) => { t.rotation.x = -Math.sin(gait + i * Math.PI) * .42 * am; k.rotation.x = .18 + .25 * am; });
  man.position.set(me.p.x, me.y, me.p.z); man.rotation.y = face; }
/* 鏡頭從頭旁邊往後退，碰到牆就停在牆前面 */
const cr = .16, cq = V();
function reach(o, d, max) { bx.min.set(Math.min(o.x, o.x + d.x * max) - cr, Math.min(o.y, o.y + d.y * max) - cr, Math.min(o.z, o.z + d.z * max) - cr); bx.max.set(Math.max(o.x, o.x + d.x * max) + cr, Math.max(o.y, o.y + d.y * max) + cr, Math.max(o.z, o.z + d.z * max) + cr); const near = tris.filter(q => bx.intersectsBox(q.b));
  for (let s = 0; s <= max; s += .04) { cq.copy(o).addScaledVector(d, s); for (const q of near) { q.t.closestPointToPoint(cq, cp); if (cp.distanceToSquared(cq) < cr * cr) return Math.max(0, s - .04); } } return max; }
const fo = V(), fd = V(), fh = V(), fr = V(); let side = .38;
function follow(dt) { // 鏡頭平常在右肩後面，右邊太擠就換到左肩
  cam.rotation.set(me.pitch, me.yaw, 0); fh.set(me.p.x, me.y + me.eye + .06, me.p.z); fr.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw)); fd.set(0, 0, 1).applyEuler(cam.rotation);
  const tryS = s => { const k = Math.sign(s), l = reach(fh, fo.copy(fr).multiplyScalar(k), Math.abs(s)); return { s, l: l * k, d: reach(fo.copy(fh).addScaledVector(fr, l * k), fd, 2.5) }; };
  let b = tryS(side); if (b.d < 1.6) for (const s of [.38, -.38, .7, -.7]) { const c = tryS(s); if (c.d > b.d + .4) b = c; } side = b.s;
  camS += (b.l - camS) * (1 - Math.exp(-8 * dt)); { const k = Math.sign(camS) || 1; camS = k * Math.min(Math.abs(camS), reach(fh, fo.copy(fr).multiplyScalar(k), Math.abs(camS))); } const d = reach(fo.copy(fh).addScaledVector(fr, camS), fd, 2.5); camD = d < camD ? d : camD + (d - camD) * (1 - Math.exp(-5 * dt)); cam.position.copy(fo).addScaledVector(fd, camD); man.visible = cam.position.distanceTo(fh) > .55; }
function view3(on) { third = on; camD = camS = 0; side = .38; if (on) face = me.yaw; else man.visible = false; $('vw').textContent = (on ? '第一人稱' : '第三人稱') + (touch ? '' : '（按 V）'); }
$('vw').onclick = () => { view3(!third); $('cv').focus(); }; addEventListener('keydown', e => { if (e.code === 'KeyV' && started && !paused && !e.ctrlKey && !e.metaKey && !e.repeat) view3(!third); });

/* ---------- 尺寸：只標人所在的那一區。紅底是實量，白底是照片推算 ---------- */
const dims = [0, 1, 2, 3, 4, 5].map(() => { const g = new T.Group(); g.visible = false; sc.add(g); return g; }), tags = []; let dimOn = false, zone = 1;
const dLine = new T.MeshBasicMaterial({ color: lin('#c8201a') }), dGeo = new T.CylinderGeometry(.007, .007, 1, 6), noRay = () => { };
function tag(g, p, text, real) { const c = document.createElement('canvas'), k = c.getContext('2d'), f = '600 44px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif'; k.font = f; c.width = Math.ceil(k.measureText(text).width) + 36; c.height = 68; k.font = f; k.fillStyle = real ? '#b3261e' : '#fffdf8'; k.fillRect(0, 0, c.width, 68); k.strokeStyle = '#b3261e'; k.lineWidth = 6; k.strokeRect(0, 0, c.width, 68); k.fillStyle = real ? '#fff' : '#8f1d17'; k.textBaseline = 'middle'; k.fillText(text, 18, 36);
  const t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.encoding = T.sRGBEncoding; const s = new T.Sprite(new T.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, depthWrite: false, toneMapped: false })); s.position.copy(p); s.raycast = noRay; s.renderOrder = 9; s.userData.r = c.width / 68; g.add(s); tags.push(s); return s; }
function span(z, a, b, text, real, at = .5) { const g = z.isGroup ? z : dims[z], A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(), n = d.clone().normalize(), bar = (p, u, l) => { const m = new T.Mesh(dGeo, dLine); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), u); m.scale.y = l; m.raycast = noRay; g.add(m); };
  bar(A.clone().lerp(B, .5), n, L); const e = Math.abs(n.y) > .7 ? V(1, 0, 0) : Math.abs(n.x) > .7 ? V(0, 0, 1) : V(1, 0, 0); bar(A, e, .09); bar(B, e, .09); const s = tag(g, A.clone().lerp(B, at), text + ' ' + (real || text === '人' ? '' : '約 ') + Math.round(L * 100), real); Object.assign(s.userData, { A, B, at }); }
function makeDims() { const m = {}; for (const k in SZ) m[k] = SZ[k] / 100; const { W, D, H, H2 } = m, t = .12, ov = m.f2 - (D - t - m.b2), Y2 = H + .13, Y3 = Y2 + H2 + .13, f = .03, d1 = m.dl + m.dw, bx = W - m.bw - .02, dr = q => -.3 * Math.max(0, q - .12) / m.fd + f;
  const lampB = h => h - Math.max(.1, Math.min(1.2, h - 2.15 - .23)) - .23;
  // 大門外
  span(0, [m.dl, .05, t + .06], [d1, .05, t + .06], '大門寬'); span(0, [d1 + .08, 0, t + .06], [d1 + .08, m.dh, t + .06], '大門高'); span(0, [.12, dr(.12), .14], [.12, dr(m.fd), t + m.fd], '前院深');
  const pw = .39, px = Math.max(pw - t, Math.min(W + t - pw - m.po, .7)); span(0, [px, -.24, t + m.fd], [px + m.po, -.24, t + m.fd], '入口寬'); span(0, [-.06, Y2 - .34, t], [-.06, Y2 - .34, ov + t], '二樓凸出');
  // 一樓
  span(1, [0, f, -2.6], [W, f, -2.6], '寬', 0, .3); span(1, [W - .06, f, 0], [W - .06, f, -D], '深', 0, .42); span(1, [W - .06, 0, -2.2], [W - .06, H, -2.2], '高', 0, .62); span(1, [m.dl, f, -.2], [d1, f, -.2], '大門寬'); span(1, [d1 + .08, 0, -.06], [d1 + .08, m.dh, -.06], '大門高', 0, .6);
  span(1, [bx, f, -D + .1], [bx + m.bw, f, -D + .1], '後門寬'); span(1, [bx - .05, 0, -D + .05], [bx - .05, m.bh, -D + .05], '後門高', 0, .9); span(1, [W - m.sf, f, -D + m.sw + .12], [W, f, -D + m.sw + .12], '樓梯到牆'); span(1, [W - m.sf + .05, f, -D], [W - m.sf + .05, f, -D + m.sw], '樓梯寬'); span(1, [.25, 0, -D + m.sw + .05], [.25, m.sl, -D + m.sw + .05], '平台下高');
  span(1, [W / 2, 0, -1.6], [W / 2, lampB(H), -1.6], '吊燈離地', 0, .8);
  // 二樓前間、後間
  span(2, [0, Y2 + f, -.75], [W, Y2 + f, -.75], '寬', 1, .4); span(2, [.06, Y2 + f, ov], [.06, Y2 + f, ov - m.f2], '前間深', 1); span(2, [.06, Y2, ov - .06], [.06, Y2 + H2, ov - .06], '高', 0, .55); span(2, [W - .62, Y2 + f, ov - 1.2], [W, Y2 + f, ov - 1.2], '樓梯寬'); const lx = (W - .845) / 2; span(2, [lx, Y2, ov - 2], [lx, Y2 + lampB(H2), ov - 2], '吊燈離地', 0, .8);
  span(3, [W - .06, Y2 + f, -D], [W - .06, Y2 + f, -D + m.b2], '後間深'); span(3, [0, Y2 + f, -D + 2.75], [W, Y2 + f, -D + 2.75], '寬', 1, .6); span(3, [W - .06, Y2, -D + .06], [W - .06, Y2 + H2, -D + .06], '高', 0, .6);
  // 三樓
  span(4, [0, Y3 + f, -2.2], [W, Y3 + f, -2.2], '寬', 0, .35); span(4, [.25, Y3 + f, ov], [.25, Y3 + f, -D], '深', 0, .6); span(4, [.2, Y3, ov - .2], [.2, Y3 + m.H3, ov - .2], '前柱高', 0, .6); span(4, [W / 2, Y3, ov - .06], [W / 2, Y3 + .9, ov - .06], '矮牆高');
  { const z = -3.32, x = W - .31, c = level(x, z, Y3 + .7, Y3 + 2.5, true); if (c !== null) span(4, [x, Y3, z], [x, c, z], '樓梯出口高'); }
  // 中庭
  const z0 = -D - t; span(5, [.25, f, z0], [.25, f, z0 - m.yd], '到鋼柱'); span(5, [0, f, z0 - 2.4], [W, f, z0 - 2.4], '寬', 0, .6); span(5, [W - .3, 0, z0 - m.yd + .08], [W - .3, m.ph, z0 - m.yd + .08], '平台高', 0, .6); span(5, [bx, f, z0 - .06], [bx + m.bw, f, z0 - .06], '後門寬'); span(5, [bx - .06, 0, z0 - .06], [bx - .06, m.bh, z0 - .06], '後門高', 0, .7);
  manDim.position.x = 0; span(manDim, [.42, 0, 0], [.42, 1.75, 0], '人'); }
const manDim = new T.Group(); manDim.visible = false; sc.add(manDim); // 人形旁邊的身高，跟著鏡頭轉，永遠在人的右邊
const tp = V();
function showDims() { dims.forEach((g, i) => { g.visible = dimOn && i === zone; }); manDim.visible = dimOn && man.visible; if (!dimOn) return; manDim.position.copy(man.position); manDim.rotation.y = me.yaw;
  // 字固定大小，沿著線找一個畫面裡看得到、沒被按鈕和別的字擋住的位置
  const px = touch ? 25 : 28, vh = innerHeight, vw = innerWidth, s = px * 2 * Math.tan(cam.fov * Math.PI / 360) / vh; cam.updateMatrixWorld(); manDim.updateMatrixWorld();
  const put = ['top', 'dm', 'vw', 'rp', 'joy'].map(k => $(k).getBoundingClientRect()).filter(b => b.width).map(b => ({ x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }));
  const list = tags.filter(q => q.parent.visible).map(q => { const u = q.userData, c = []; for (const k of [0, .1, -.1, .2, -.2, .3, -.3, .4, -.4, .5, -.5, .6, -.6]) { const t = u.at + k; if (t < .04 || t > .96) continue; const p = u.A.clone().lerp(u.B, t); tp.copy(p).applyMatrix4(q.parent.matrixWorld); const d = tp.distanceTo(cam.position), n = tp.clone().project(cam); if (n.z >= 1 || d < .5) continue; c.push({ p, d, x: (n.x + 1) * vw / 2, y: (1 - n.y) * vh / 2 }); } return { q, c, w: px * u.r, d: c.length ? c[0].d : 99 }; }).sort((a, b) => a.d - b.d);
  for (const { q, c, w } of list) { q.visible = false; let b = null, dy = 0;
    const hit = (x, y) => put.find(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.y - y) < (o.h + px) / 2 + 3), inn = (x, y) => x > w / 2 + 4 && x < vw - w / 2 - 4 && y > px && y < vh - px;
    for (const e of c) if (inn(e.x, e.y) && !hit(e.x, e.y)) { b = e; break; }
    if (!b) for (const e of c) for (const k of [-1, 1, -2, 2]) if (!b && inn(e.x, e.y) && inn(e.x, e.y + k * (px + 5)) && !hit(e.x, e.y + k * (px + 5))) { b = e; dy = k * (px + 5); }
    if (!b) continue; q.visible = true; q.position.copy(b.p); q.scale.set(s * q.userData.r, s, 1); q.center.set(.5, .5 + dy / px); put.push({ x: b.x, y: b.y + dy, w, h: px }); } }
function setDims(on) { dimOn = on; $('dm').textContent = `尺寸：${on ? '開' : '關'}${touch ? '' : '（按 M）'}`; $('dm').setAttribute('aria-pressed', on); if (on) hint('單位是公分。紅底是實際量的，白底是照片推算的', 6000); }
$('dm').onclick = () => { setDims(!dimOn); $('cv').focus(); }; addEventListener('keydown', e => { if (e.code === 'KeyM' && started && !paused && !e.ctrlKey && !e.metaKey && !e.repeat) setDims(!dimOn); });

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
function draw(t) { requestAnimationFrame(draw); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!loaded || paused) return; step(dt); mark(); if (third) { pose(dt); follow(dt); } else { cam.position.set(me.p.x, me.y + me.eye, me.p.z); cam.rotation.set(me.pitch, me.yaw, 0); } showDims(); R.render(sc, cam); }
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size(); requestAnimationFrame(draw);
