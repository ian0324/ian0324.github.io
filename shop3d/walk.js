'use strict';
const T = THREE, $ = i => document.getElementById(i), V = (x, y, z) => new T.Vector3(x, y, z);
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
$('how').textContent = touch ? '左下角的圓盤用來走路，手指在畫面右邊滑動可以轉頭。直接走上樓梯就會上樓。想在哪裡放東西，看著那裡按「回報」。' : '按 W A S D 走路，移動滑鼠轉頭，直接走上樓梯就會上樓。按 Esc 放開滑鼠，才能點畫面上的按鈕。想在哪裡放東西，看著那裡按 R 回報。';
const R = new T.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' });
R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
const sc = new T.Scene(); sc.background = new T.Color('#b9d0e2'); sc.fog = new T.Fog('#b9d0e2', 18, 60); // 天空和霧在 mood() 依白天、晚上換
const cam = new T.PerspectiveCamera(70, 1, .04, 90); cam.rotation.order = 'YXZ';
const hemi = new T.HemisphereLight('#dfeaf5', '#8a8074', .55), sun = new T.DirectionalLight('#fff3dc', .7); sun.position.set(6, 12, 8); sc.add(hemi, sun);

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
const boards = (n, cs, line, jt = 1) => (g, s) => { const w = s / n; for (let i = 0; i < n; i++) { const o = (i * .382 % 1) * s; for (let j = 0; j < jt; j++) { g.fillStyle = cs[(i * 7 + j * 3) % cs.length]; const y = (o + j * s / jt) % s, l = s / jt; g.fillRect(i * w, y, w, l); g.fillRect(i * w, y - s, w, l); } for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(70,44,22,${.03 + rnd() * .07})`; g.fillRect(i * w + rnd() * w, 0, 1 + rnd() * 1.5, s); } g.fillStyle = line; g.fillRect(i * w, 0, 1.6, s); for (let j = 0; j < jt; j++) g.fillRect(i * w, (o + j * s / jt) % s, w, 1.6); } }; // 一片一片的木板，接縫錯開
const OAK = ['#c2a27a', '#c8a982', '#bd9c74', '#cbad87', '#b9986f'];
Object.assign(LOOK, { // 裝潢版的材質
  '地面 石磚': [tex(1024, 2.4, '#7f7a71', (g, s) => { const n = 4, w = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = ['#a29c91', '#9c968b', '#a7a196', '#98928a'][(i * 3 + j * 5 + (i ^ j)) % 4]; g.fillRect(i * w + 2, j * w + 2, w - 4, w - 4); } g.globalAlpha = .5; blob(60, 30, 120, ['130,124,114', '178,172,162'], .3)(g, s); speck(2500, .5, 1.5, ['#77726a', '#bdb7ab'])(g, s); g.globalAlpha = 1; })],
  '地板 木': [tex(1024, 2.4, '#c2a27a', boards(18, OAK, 'rgba(70,46,26,.5)'))], '樓梯踏面 木': [tex(512, 1.6, '#bd9c74', boards(2, OAK, 'rgba(70,42,20,.12)'))],
  '天花板 木': [tex(1024, 2.4, '#ccb08a', boards(20, ['#ccae88', '#d2b691', '#c7a881', '#d5ba97'], 'rgba(80,54,30,.45)'))], '棧板 木': [tex(1024, 2.4, '#8a6f55', boards(17, ['#8d7258', '#856a50', '#947960', '#7e644b'], '#2c2018'))],
  '榻榻米': [tex(512, .5, '#b9b57c', (g, s) => { for (let i = 0; i < s; i += 8) { g.fillStyle = i % 16 ? '#b2ae73' : '#c2be88'; g.fillRect(i, 0, 7, s); } for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '225,221,170' : '140,136,84'},.35)`; g.fillRect(rnd() * s, rnd() * s, 5, 1.5); } })],
  '榻榻米邊': [null, '#2f3a30'], '木格柵': [null, '#b5936a'], '屋頂 鋼板': [null, '#4a4e54'], '鋼材 深色': [null, '#35322f'],
  '青苔': [tex(512, .7, '#566b30', speck(7000, 1.5, 4, ['#6d843c', '#465a27', '#7c9347', '#526a2d']))],
  '白砂': [tex(512, .8, '#d9d4c7', (g, s) => { for (let i = 0; i < 12; i++) { const y = i * s / 12, q = g.createLinearGradient(0, y, 0, y + s / 12); q.addColorStop(0, '#c0baab'); q.addColorStop(.45, '#e8e4d9'); q.addColorStop(1, '#c9c3b5'); g.fillStyle = q; g.fillRect(0, y, s, s / 12 + 1); } speck(2500, .5, 1.3, ['#aaa494', '#f2efe7'])(g, s); })],
  '石頭': [null, '#77736b'], '石材': [null, '#918e85'], '竹竿': [null, '#87a04a'], '竹葉': [null, '#6f9a45'], '蕨葉': [null, '#547f38'], '楓葉': [null, '#b0532c'], '樹幹': [null, '#5b4838'], '門簾 布': [null, '#6d6480'], '冷氣 白': [null, '#eeece6'],
  '碎石': [tex(1024, 1, '#77736b', (g, s) => { const cs = ['#a7a196', '#bdb7ab', '#8e8980', '#cfc9bd', '#9a958b', '#b2aa9b', '#837e76']; for (let i = 0; i < 5200; i++) { const x = rnd() * s, y = rnd() * s, a = 6 + rnd() * 9, b = a * (.6 + rnd() * .35), q = rnd() * 3.1, c = cs[i % 7]; for (const [dx, dy] of [[0, 0], [x < 20 ? s : x > s - 20 ? -s : 0, 0], [0, y < 20 ? s : y > s - 20 ? -s : 0]]) { g.fillStyle = 'rgba(50,46,40,.45)'; g.beginPath(); g.ellipse(x + dx + 1.5, y + dy + 2, a, b, q, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, y + dy, a, b, q, 0, 7); g.fill(); } } })] });

Object.assign(LOOK, { // 合夥人概念圖版的材質
  '外牆 水泥抹面': [tex(1024, 1.6, '#aaa497', (g, s) => { blob(120, 30, 130, ['150,144,132', '190,184,172'], .3)(g, s); for (let i = 0; i < 1500; i++) { const x = rnd() * s, y = rnd() * s, r = 8 + rnd() * 26, a = rnd() * 6.3, l = 1 + rnd() * 2.4; g.lineWidth = 2 + rnd() * 2; g.strokeStyle = 'rgba(96,90,80,.22)'; g.beginPath(); g.arc(x, y, r, a, a + l); g.stroke(); g.strokeStyle = 'rgba(226,220,208,.28)'; g.beginPath(); g.arc(x - 1.5, y - 2, r, a, a + l); g.stroke(); } })],
  '家具 木': [tex(1024, 1.2, '#94663f', boards(6, ['#94663f', '#9c6d45', '#8b5f3a', '#a0734a'], 'rgba(60,34,16,.28)'))],
  '地毯 麻': [tex(512, .4, '#b79a6b', (g, s) => { for (let j = 0; j < 20; j++) for (let i = 0; i < 40; i++) { g.fillStyle = ['#c2a677', '#b19364', '#ba9d6d', '#a88a5c'][(i * 3 + j * 7) % 4]; g.beginPath(); g.ellipse((i + (j % 2) / 2) * s / 40 + 6, (j + .5) * s / 20, 7.4, 11, .5, 0, 7); g.fill(); } })],
  '碎石 深': [tex(1024, .9, '#33363a', (g, s) => { const cs = ['#5d6166', '#6e7276', '#4c5055', '#7f8386', '#565a5c', '#8c8a84', '#666a70']; for (let i = 0; i < 3000; i++) { const x = rnd() * s, y = rnd() * s, a = 9 + rnd() * 12, b = a * (.6 + rnd() * .35), q = rnd() * 3.1; for (const [dx, dy] of [[0, 0], [x < 24 ? s : x > s - 24 ? -s : 0, 0], [0, y < 24 ? s : y > s - 24 ? -s : 0]]) { g.fillStyle = 'rgba(18,19,21,.55)'; g.beginPath(); g.ellipse(x + dx + 2, y + dy + 2.5, a, b, q, 0, 7); g.fill(); g.fillStyle = cs[i % 7]; g.beginPath(); g.ellipse(x + dx, y + dy, a, b, q, 0, 7); g.fill(); } } })],
  '擺設 陶': [null, '#8d7b68'], '擺設 白瓷': [null, '#e9e2d3'], '擺設 書': [null, '#cdbf9f'], '擺設 書 深': [null, '#5d6b58'], '擺設 布': [null, '#efe7d6'], '擺設 繡球花': [null, '#8f86d2'], '擺設 九重葛': [null, '#cf3d9c'], '擺設 黑板': [null, '#343736'], '擺設 葉': [null, '#79a745'], '擺設 木': [null, '#ab7d52'], '擺設 鐵': [null, '#35322f'], '擺設 不鏽鋼': [null, '#b9bdbf'], '擺設 滅火器': [null, '#b3261e'], '擺設 漆': [null, '#3a251c'], '擺設 甜點': [null, '#c98f5a'] });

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
function mark() { const p = me.p, D = 6.45; const k = p.z > .1 && p.y < 1 ? 0 : p.z < -D - .1 ? (p.y > 1.6 ? 6 : 5) : p.y > 5.5 ? 4 : p.y > 2.7 ? (p.z < -3.1 ? 3 : 2) : 1; if (k !== zone && home && started && seats(k)) hint(`${SPOTS[k].n}：可以坐 ${seats(k)} 個人`); zone = k; [...$('top').children].forEach((b, i) => { const on = i === k; if ((b.getAttribute('aria-current') === 'true') !== on) { b.setAttribute('aria-current', on); if (on && started) b.scrollIntoView({ inline: 'center', block: 'nearest' }); } }); }

/* ---------- 載入：空屋／裝潢 × 白天／晚上，要看哪一組才下載哪一組 ---------- */
const VER = 9, SPOT = [['大門外', 1.42, -.3, 5.5, 0, .06], ['一樓', 1.75, 0, .1, 0], ['二樓前間', 1.35, 3.67, -2.3, Math.PI], ['二樓後間', 2.1, 3.67, -3.9, -.35], ['三樓', 1.2, 6.84, -5.6, Math.PI], ['中庭', 2.5, 0, -7.0, .1], ['後棟樓上', 1.9, 2.6, -14.6, 0]].map(([n, x, y, z, yaw, pitch]) => ({ n, x, y, z, yaw, pitch }));
let home = true, night = false, shown = null, want = 0; const NOHIT = ['青苔', '石頭', '白砂', '屋頂 鋼板'];
const stars = (() => { const p = []; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, e = .12 + rnd() * 1.4; p.push(Math.cos(a) * Math.cos(e) * 70, Math.sin(e) * 70, Math.sin(a) * Math.cos(e) * 70); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const s = new T.Points(g, new T.PointsMaterial({ color: '#cfd9ee', size: 1.6, sizeAttenuation: false, fog: false })); s.raycast = () => { }; s.frustumCulled = false; s.visible = false; sc.add(s); return s; })();
function mood() { const c = night ? '#101a2e' : '#b9d0e2'; sc.background.set(c); sc.fog.color.set(c); stars.visible = night; hemi.color.set(night ? '#ffdcb0' : '#dfeaf5'); hemi.groundColor.set(night ? '#4a3a2c' : '#8a8074'); hemi.intensity = night ? .42 : .55; sun.intensity = night ? .06 : .7; deco.visible = home; deco.children.forEach(o => { if (o.userData.lit) o.material.color.set(night ? o.userData.lit : '#ffffff'); }); }
function dress(scene, lmT) { // 換上網頁用的材質，順便建立碰撞
  const LM = night ? .5 * 2.4 : 1.6 * 1.15; scene.updateMatrixWorld(true); tris.length = 0; const add = [];
  scene.traverse(o => { if (!o.isMesh) return; const k = o.material.name, [map, color] = LOOK[k] || [null, '#cccccc'], root = (() => { let q = o; while (q.parent && q.parent !== scene) q = q.parent; return q.name; })();
    if (root === 'glass') { o.material = new T.MeshBasicMaterial({ color: night ? '#16202f' : '#dcebea', transparent: true, opacity: night ? .22 : .16, depthWrite: false, side: T.DoubleSide }); addTris(o); }
    else if (root === 'far') { o.material = new T.MeshBasicMaterial({ color: lin(night ? '#1c222d' : '#8f9295') }); }
    else if (root === 'lamp') { const e = { '燈 燈罩': ['#fff1d6', 2.2, 2.6], '燈 光牆': ['#ffdca8', 1.15, 1.25], '燈 石燈籠': ['#ffc47a', 1.2, 2.2] }[k];
      o.material = e ? new T.MeshBasicMaterial({ color: lin(e[0]).multiplyScalar(e[night ? 2 : 1]), side: T.DoubleSide }) : k === '燈 竹篾' ? new T.MeshLambertMaterial({ color: lin('#c68a41'), emissive: lin('#b8742c'), emissiveIntensity: night ? .75 : .55, side: T.DoubleSide }) : new T.MeshLambertMaterial({ color: lin('#26211d') }); }
    else if (root === 'breeze') { o.material = k === '花磚' ? new T.MeshLambertMaterial({ color: lin(color).multiplyScalar(night ? .75 : 1), side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60 }) : new T.MeshBasicMaterial({ color: lin(color).multiplyScalar(LM), vertexColors: true, side: T.DoubleSide }); if (k === '花磚') { add.push(o); if (home) glowUp(o); } else if (k === '石材') addTris(o); }
    else { o.material = new T.MeshBasicMaterial({ map, color: lin(color || '#ffffff'), lightMap: lmT, lightMapIntensity: LM, side: T.DoubleSide }); if (!NOHIT.includes(k)) addTris(o); } });
  add.forEach(o => { const b = new T.Box3().setFromObject(o), mid = (b.min.y + b.max.y) / 2, p = o.geometry.attributes.position, L = new T.Box3(), H = new T.Box3(), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); (v.y < mid ? L : H).expandByPoint(v); } [L, H].forEach(q => !q.isEmpty() && solidBox(q)); });
  if (home) keeps().forEach(([x, y, z, w, h, d]) => solidBox(new T.Box3(V(x, y, z), V(x + w, y + h, z + d)))); }
const keeps = () => window.KEEP || [];
function glowUp(o) { // 花磚底下藏燈條：越靠下面越亮，兩排各算各的
  const p = o.geometry.attributes.position, N = o.geometry.attributes.normal, v = V(), ys = []; let a = 1e9, b = -1e9; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); ys.push(v.y); a = Math.min(a, v.y); b = Math.max(b, v.y); } const m = (a + b) / 2, lo = [1e9, 1e9]; ys.forEach(y => { const k = y > m ? 1 : 0; lo[k] = Math.min(lo[k], y); });
  const c = new Float32Array(p.count * 3); ys.forEach((y, i) => { const t = Math.exp(-(y - lo[y > m ? 1 : 0]) / .3), k = Math.abs(N.getZ(i)) > .7 ? 1 : .42, q = (night ? [.13 + 1.9 * t, .1 + 1.12 * t, .08 + .38 * t] : [.74 + .42 * t, .72 + .28 * t, .68 + .06 * t]).map(e => e * k); c.set(q, i * 3); }); o.geometry.setAttribute('color', new T.BufferAttribute(c, 3)); o.material = new T.MeshBasicMaterial({ color: lin('#cfcabd'), vertexColors: true, side: T.DoubleSide }); }
/* 照合夥人的概念圖：矮木格柵門（一直開著，走進去不用推）、門簾和牆上的標誌、服務項目、黑板、掛軸、畫 */
const deco = (() => { const G = new T.Group(), W = SZ.W / 100, D = SZ.D / 100, H = SZ.H / 100, po = SZ.po / 100, gx = Math.max(.27, Math.min(W - .27 - po, .7)), fz = SZ.fd / 100 + .12, bm = new T.MeshLambertMaterial({ color: lin('#a5703f') }), dk = new T.MeshLambertMaterial({ color: lin('#3a3431') }), SF = '"Noto Serif TC","Songti TC","PMingLiU","Noto Serif CJK TC",serif', INK = '#33261b';
  for (const s of [1, -1]) { const L = new T.Group(), w = po / 2 - .03, h = 1.0; L.position.set(s > 0 ? gx + .015 : gx + po - .015, -.26, fz - .06); const bar = (x, y, a, b, d, m = bm) => { const o = new T.Mesh(new T.BoxGeometry(a, b, d), m); o.position.set(s * (x + a / 2), y + b / 2, 0); o.raycast = () => { }; L.add(o); }; bar(0, 0, .05, h, .045); bar(w - .05, 0, .05, h, .045); for (const y of [.03, h - .07]) bar(.05, y, w - .1, .06, .035); const n = 9; for (let i = 0; i < n; i++) bar(.065 + i * (w - .13 - .032) / (n - 1), .09, .032, h - .16, .024); for (const y of [.12, h - .16]) bar(-.012, y, .05, .05, .055, dk); L.rotation.y = s * 1.42; G.add(L); }
  const board = (w, h, px, paint, lit = '#e6c69c') => { const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d'); g.scale(px / 1000, px / 1000); paint(g, w * 1000, h * 1000); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.userData.lit = lit; G.add(m); return m; };
  const logo = (g, cx, y, s, ink = INK) => { // 山和小鳥，下面店名
    g.save(); g.translate(cx, y); g.scale(s, s); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-150, 112); g.quadraticCurveTo(-95, 62, -72, 60); g.quadraticCurveTo(-52, 60, -22, 88); g.moveTo(-30, 96); g.quadraticCurveTo(20, 56, 46, 56); g.quadraticCurveTo(74, 58, 150, 112); g.stroke();
    g.beginPath(); g.moveTo(-6, 22); g.quadraticCurveTo(22, 14, 34, -8); g.quadraticCurveTo(46, -32, 70, -28); g.quadraticCurveTo(82, -26, 85, -16); g.lineTo(98, -12); g.lineTo(85, -6); g.quadraticCurveTo(84, 34, 42, 36); g.quadraticCurveTo(20, 36, -6, 22); g.moveTo(46, 36); g.lineTo(46, 54); g.stroke(); g.beginPath(); g.arc(70, -14, 3.4, 0, 7); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 74px ${SF}`; [...'微光造物所'].forEach((t, i) => g.fillText(t, (i - 2) * 88, 172)); g.font = `600 31px ${SF}`; g.fillText("MAKER'S TEA HOUSE", 0, 234); g.font = `500 21px ${SF}`; g.fillText('TEA · CAFÉ · CRAFT', 0, 272); g.restore(); };
  board(.9, .5, 900, (g, w) => logo(g, w / 2, 98, 1.32)).position.set(W / 2, 2.385, .224); // 門簾
  board(.84, .74, 900, (g, w) => logo(g, w / 2, 130, 1.62)).position.set((gx + po + .39 + W + .12) / 2, .55, fz - .126); // 右牆
  { const it = [['茶飲・輕食', g => { g.strokeRect(-13, -9, 22, 18); g.beginPath(); g.arc(12, -1, 6, -1.4, 1.4); g.stroke(); }], ['課程・體驗', g => { g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 11); g.moveTo(0, -8); g.lineTo(-16, -11); g.lineTo(-16, 8); g.lineTo(0, 11); g.lineTo(16, 8); g.lineTo(16, -11); g.closePath(); g.stroke(); }], ['展覽・藝文', g => { g.strokeRect(-16, -12, 32, 24); g.beginPath(); g.moveTo(-12, 8); g.lineTo(-3, -3); g.lineTo(4, 5); g.lineTo(8, 0); g.lineTo(13, 8); g.stroke(); }], ['選物・小物', g => { g.strokeRect(-12, -6, 24, 19); g.beginPath(); g.arc(0, -6, 7, 3.14, 6.28); g.stroke(); }], ['手作・工藝', g => { g.beginPath(); g.moveTo(-12, -12); g.lineTo(12, 12); g.moveTo(12, -12); g.lineTo(-12, 12); g.stroke(); for (const [x, y] of [[-12, -12], [12, -12]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.stroke(); } }]];
    board(.36, .52, 1200, g => { g.strokeStyle = g.fillStyle = INK; g.lineWidth = 3.4; g.lineJoin = g.lineCap = 'round'; g.font = `600 40px ${SF}`; g.textBaseline = 'middle'; it.forEach(([t, f], i) => { g.save(); g.translate(46, 56 + i * 102); g.scale(1.25, 1.25); f(g); g.restore(); g.fillText(t, 88, 58 + i * 102); }); }).position.set(gx - .195, .78, fz + .004); } // 左柱
  { const m = board(.36, .62, 1000, (g, w) => { g.save(); g.lineWidth = 3; logo(g, w / 2, 70, .62, '#f1ece0'); g.restore(); g.fillStyle = '#f1ece0'; g.textAlign = 'center'; g.font = `600 40px ${SF}`; g.fillText('本週活動', w / 2, 330); g.font = `500 36px ${SF}`; ['手作課程', '藝文展覽', '茶飲輕食'].forEach((t, i) => g.fillText('✓ ' + t, w / 2, 405 + i * 68)); }), x = gx + po + .25, t = .14, yc = .455, dz = .006; m.position.set(x, -.305 + yc * Math.cos(t) + dz * Math.sin(t), fz + .1 + .25 - yc * Math.sin(t) + dz); m.rotation.x = -t; } // 黑板
  const ink = (g, w, h) => { g.fillStyle = '#e9dfc9'; g.fillRect(0, 0, w, h); let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let L = 0; L < 5; L++) { const b = h * (.5 + L * .09), a = .10 + L * .09; const f = g.createLinearGradient(0, b - h * .22, 0, b + h * .12); f.addColorStop(0, `rgba(45,42,38,${a + .12})`); f.addColorStop(1, 'rgba(45,42,38,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, b + h * .12); let y = b - h * .06; const pk = w * (.25 + r() * .5); for (let x = 0; x <= w; x += w / 40) { const d = Math.abs(x - pk) / w; y = b - h * (.24 - L * .025) * Math.exp(-d * d * 14) + (r() - .5) * h * .022; g.lineTo(x, y); } g.lineTo(w, b + h * .12); g.fill(); } };
  { const m = board(.5, 1.2, 700, ink, '#d9b88c'); m.position.set(.0205, 1.9, -2.05); m.rotation.y = Math.PI / 2; const n = board(.45, .695, 700, (g, w, h) => { ink(g, w, h); g.strokeStyle = '#b9a988'; g.lineWidth = 14; g.strokeRect(40, 40, w - 80, h - 80); }, '#d9b88c'); n.position.set(1.97, 2.1525, -D + .008); }
  G.visible = false; sc.add(G); return G; })();
function label() { const t = (k, s) => s + (touch ? '' : `（按 ${k}）`); $('em').textContent = t('B', home ? '看空屋' : '看裝潢'); $('nt').textContent = t('N', night ? '看白天' : '看晚上'); }
function use(h, n) { // 下載完才換，換的時候人留在原地
  const id = ++want, f = `m/${h ? 'reno' : 'empty'}-${n ? 'night' : 'day'}`; if (loaded) hint('換場景中，請等一下', 60000);
  const fail = () => { if (id !== want) return; if (loaded) hint('沒有下載成功，請再按一次'); else $('start').textContent = '載入失敗，請重新整理'; };
  Promise.all([new Promise((ok, no) => new T.GLTFLoader().load(`${f}.glb?v=${VER}`, ok, null, no)), new Promise((ok, no) => new T.TextureLoader().load(`${f}.jpg?v=${VER}`, ok, null, no))]).then(([g, lmT]) => {
    if (id !== want) { lmT.dispose(); return; } lmT.flipY = false; lmT.encoding = T.GammaEncoding;
    if (shown) { sc.remove(shown.s); shown.s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); shown.t.dispose(); }
    home = h; night = n; shown = { s: g.scene, t: lmT }; mood(); dress(g.scene, lmT); sc.add(g.scene); clearDims(); makeDims(); if (home) makeOuts(); label();
    if (!loaded) { SPOTS = SPOT; $('top').replaceChildren(...SPOTS.map(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.n; b.onclick = () => { goTo(s); $('cv').focus(); }; return b; })); goTo(SPOTS[0]); loaded = true; $('start').disabled = false; $('start').textContent = '走進去'; }
    else { const p = me.p.clone(), q = push(p.clone()), y = level(q.x, q.z, p.y - .4, p.y + STEP, false); const inBed = home && keeps().some(([x, y0, z, w, h, d]) => w > .2 && d > .2 && p.y > y0 - .5 && p.y < y0 + h && p.x > x - RAD && p.x < x + w + RAD && p.z > z - RAD && p.z < z + d + RAD); if (y === null || inBed || q.distanceTo(p) > .8) goTo(SPOTS[zone]); else { q.y = y; me.p.copy(q); } hint(`${home ? '裝潢' : '空屋'}，${night ? '晚上' : '白天'}`, 2500); }
  }).catch(fail); }
$('em').onclick = () => { use(!home, night); $('cv').focus(); }; $('nt').onclick = () => { use(home, !night); $('cv').focus(); };
addEventListener('keydown', e => { if (!started || paused || e.ctrlKey || e.metaKey || e.repeat) return; if (e.code === 'KeyB') use(!home, night); if (e.code === 'KeyN') use(home, !night); });
$('start').onclick = () => { $('go').hidden = true; started = true; $('rp').hidden = !window.REPORT_ON; ['vw', 'opt', 'keys', 't1', 't2'].forEach(k => $(k).hidden = false); view3(false); setDims(false); setOuts(false); $('cv').focus(); if (!touch) lock(); };

/* ---------- 操作 ---------- */
const key = {}, joy = { x: 0, y: 0 }; const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => { if (K[e.code] && started && !paused) { key[K[e.code]] = 1; if (e.code.startsWith('Arrow')) e.preventDefault(); } }); addEventListener('keyup', e => { if (K[e.code]) key[K[e.code]] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
addEventListener('keydown', e => { if (e.code === 'KeyH' && started && !paused && !e.ctrlKey && !e.metaKey && !e.repeat) $('kt').textContent = $('keys').classList.toggle('min') ? '操作說明' : '收起說明'; });
const cv = $('cv'); function lock() { try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch (e) { } }
function look(dx, dy, s) { me.yaw -= dx * s; me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch - dy * s)); }
document.addEventListener('mousemove', e => { if (document.pointerLockElement === cv) look(e.movementX, e.movementY, .0023); });
let lk = null, turned = 0; cv.addEventListener('pointerdown', e => { if (!started) return; if (e.pointerType === 'mouse' && document.pointerLockElement !== cv) lock(); if (lk === null) { lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } } });
cv.addEventListener('pointermove', e => { if (!lk || e.pointerId !== lk.id || document.pointerLockElement === cv) return; look(e.clientX - lk.x, e.clientY - lk.y, .0052); if ((turned += Math.abs(e.clientX - lk.x)) > 120) $('t2').hidden = true; // 手機提示：做過一次就收掉
  lk.x = e.clientX; lk.y = e.clientY; });
['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => { if (lk && e.pointerId === lk.id) lk = null; }));
{ const j = $('joy'), kn = j.firstChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(), m = r.width / 2; let x = (e.clientX - r.left - m) / 46, y = (e.clientY - r.top - m) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; $('t1').hidden = true; kn.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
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
const dims = [0, 1, 2, 3, 4, 5, 6].map(() => { const g = new T.Group(); g.visible = false; sc.add(g); return g; }), tags = []; let dimOn = false, zone = 1;
const dLine = new T.MeshBasicMaterial({ color: lin('#c8201a') }), dGeo = new T.CylinderGeometry(.007, .007, 1, 6), noRay = () => { };
function tag(g, p, text, real) { const c = document.createElement('canvas'), k = c.getContext('2d'), f = '600 44px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif'; k.font = f; c.width = Math.ceil(k.measureText(text).width) + 36; c.height = 68; k.font = f; k.fillStyle = real ? '#b3261e' : '#fffdf8'; k.fillRect(0, 0, c.width, 68); k.strokeStyle = '#b3261e'; k.lineWidth = 6; k.strokeRect(0, 0, c.width, 68); k.fillStyle = real ? '#fff' : '#8f1d17'; k.textBaseline = 'middle'; k.fillText(text, 18, 36);
  const t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.encoding = T.sRGBEncoding; const s = new T.Sprite(new T.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, depthWrite: false, toneMapped: false })); s.position.copy(p); s.raycast = noRay; s.renderOrder = 9; s.userData.r = c.width / 68; g.add(s); tags.push(s); return s; }
function span(z, a, b, text, real, at = .5) { const g = z.isGroup ? z : dims[z], A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(), n = d.clone().normalize(), bar = (p, u, l) => { const m = new T.Mesh(dGeo, dLine); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), u); m.scale.y = l; m.raycast = noRay; g.add(m); };
  bar(A.clone().lerp(B, .5), n, L); const e = Math.abs(n.y) > .7 ? V(1, 0, 0) : Math.abs(n.x) > .7 ? V(0, 0, 1) : V(1, 0, 0); bar(A, e, .09); bar(B, e, .09); const s = tag(g, A.clone().lerp(B, at), text + ' ' + (real || text === '人' ? '' : '約 ') + Math.round(L * 100), real); Object.assign(s.userData, { A, B, at }); }
function clearDims() { [...dims, ...outs, manDim].forEach(g => { g.children.slice().forEach(o => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } g.remove(o); }); }); tags.length = 0; }
function makeDims() { const m = {}; for (const k in SZ) m[k] = SZ[k] / 100; const { W, D, H, H2 } = m, t = .12, ov = m.f2 - (D - t - m.b2), Y2 = H + .13, Y3 = Y2 + H2 + .13, f = .03, d1 = m.dl + m.dw, bx = W - m.bw - .02, dr = q => -.3 * Math.max(0, q - .12) / m.fd + f;
  const lampB = h => h - Math.max(.1, Math.min(1.2, h - 2.15 - .23)) - .23;
  // 大門外
  span(0, [m.dl, .05, t + .06], [d1, .05, t + .06], '大門寬'); span(0, [d1 + .08, 0, t + .06], [d1 + .08, m.dh, t + .06], '大門高'); span(0, [.12, dr(.12), .14], [.12, dr(m.fd), t + m.fd], '前院深');
  const pw = .39, px = Math.max(pw - t, Math.min(W + t - pw - m.po, .7)); span(0, [px, -.24, t + m.fd], [px + m.po, -.24, t + m.fd], '入口寬'); span(0, [-.06, Y2 - .34, t], [-.06, Y2 - .34, ov + t], '二樓凸出');
  // 一樓
  span(1, [0, f, -2.6], [W, f, -2.6], '寬', 0, .3); span(1, [W - .06, f, 0], [W - .06, f, -D], '深', 0, .42); span(1, [W - .06, 0, -2.2], [W - .06, H, -2.2], '高', 0, .62); span(1, [m.dl, f, -.2], [d1, f, -.2], '大門寬'); span(1, [d1 + .08, 0, -.06], [d1 + .08, m.dh, -.06], '大門高', 0, .6);
  { span(1, [bx, f, -D + .1], [bx + m.bw, f, -D + .1], '後門寬'); span(1, [bx - .05, 0, -D + .05], [bx - .05, m.bh, -D + .05], '後門高', 0, .9); }
  span(1, [W - m.sf, f, -D + m.sw + .12], [W, f, -D + m.sw + .12], '樓梯到牆'); span(1, [W - m.sf + .05, f, -D], [W - m.sf + .05, f, -D + m.sw], '樓梯寬'); span(1, [.25, 0, -D + m.sw + .05], [.25, m.sl, -D + m.sw + .05], '平台下高');
  if (home) span(1, [1.45, 0, -2.35], [1.45, 1.81, -2.35], '紙燈離地', 0, .8); else { const x = W / 2, z = -1.6; span(1, [x, 0, z], [x, lampB(H), z], '吊燈離地', 0, .8); }
  // 二樓前間、後間
  span(2, [0, Y2 + f, -.75], [W, Y2 + f, -.75], '寬', 1, .4); span(2, [.06, Y2 + f, ov], [.06, Y2 + f, ov - m.f2], '前間深', 1); span(2, [.06, Y2, ov - .06], [.06, Y2 + H2, ov - .06], '高', 0, .55); span(2, [W - .62, Y2 + f, ov - 1.2], [W, Y2 + f, ov - 1.2], '樓梯寬'); const lx = (W - .845) / 2; span(2, [lx, Y2, ov - 2], [lx, Y2 + lampB(H2), ov - 2], '吊燈離地', 0, .8);
  span(3, [W - .06, Y2 + f, -D], [W - .06, Y2 + f, -D + m.b2], '後間深'); span(3, [0, Y2 + f, -D + 2.75], [W, Y2 + f, -D + 2.75], '寬', 1, .6); span(3, [W - .06, Y2, -D + .06], [W - .06, Y2 + H2, -D + .06], '高', 0, .6);
  // 三樓
  span(4, [0, Y3 + f, -2.2], [W, Y3 + f, -2.2], '寬', 0, .35); span(4, [.25, Y3 + f, ov], [.25, Y3 + f, -D], '深', 0, .6); span(4, [.2, Y3, ov - .2], [.2, Y3 + m.H3, ov - .2], '前柱高', 0, .6); span(4, [W / 2, Y3, ov - .06], [W / 2, Y3 + .9, ov - .06], '矮牆高');
  { const z = -3.32, x = W - .31, c = level(x, z, Y3 + .7, Y3 + 2.5, true); if (c !== null) span(4, [x, Y3, z], [x, c, z], '樓梯出口高'); }
  // 中庭
  const z0 = -D - t; span(5, [.25, f, z0], [.25, f, z0 - m.yd], '到鋼柱'); span(5, [0, f, z0 - 2.4], [W, f, z0 - 2.4], '寬', 0, .6); span(5, [W - .3, 0, z0 - m.yd + .08], [W - .3, m.ph, z0 - m.yd + .08], '平台高', 0, .6); { span(5, [bx, f, z0 - .06], [bx + m.bw, f, z0 - .06], '後門寬'); span(5, [bx - .06, 0, z0 - .06], [bx - .06, m.bh, z0 - .06], '後門高', 0, .7); }
  // 後棟樓上：鋼平台，裝潢版有屋頂和落地玻璃
  const zp = z0 - m.yd - .05, P0 = m.ph, xr = W - .01; span(6, [.05, P0 + f + .03, zp - 4], [xr - .05, P0 + f + .03, zp - 4], '寬', 0, .4); span(6, [xr - .35, P0 + f + .03, zp], [xr - .35, P0 + f + .03, zp - (home ? 7.9 : 8.58)], home ? '室內深' : '深', 0, .4); if (home) span(6, [.3, P0 + .03, zp - 6.4], [.3, P0 + 3.35, zp - 6.4], '最高', 0, .5); else span(6, [.1, P0, zp - 6.4], [.1, P0 + 3.35, zp - 6.4], '鋼柱高', 0, .5);
  manDim.position.x = 0; span(manDim, [.42, 0, 0], [.42, 1.75, 0], '人'); }
/* 建議插座：位置由 blender/export.js 寫在 keep.js 的 OUTS，現場水電還沒確認 */
const outs = [0, 1, 2, 3, 4, 5, 6].map(() => { const g = new T.Group(); g.visible = false; sc.add(g); return g; }), seats = z => ((window.SEATS || {})[z] || 0); let outOn = false;
function makeOuts() { const m = new T.MeshBasicMaterial({ color: lin('#f0a020'), depthTest: false, transparent: true, toneMapped: false }), G = new T.SphereGeometry(.035, 12, 8); (window.OUTS || []).forEach(([z, x, y, zz, t]) => { const o = new T.Mesh(G, m); o.position.set(x, y, zz); o.raycast = noRay; o.renderOrder = 8; outs[z].add(o); const s = tag(outs[z], V(x, y, zz), '建議插座：' + t); Object.assign(s.userData, { A: V(x, y + .14, zz), B: V(x, y + .14, zz), at: .5 }); }); }
function setOuts(on) { outOn = on; $('ol').textContent = `插座：${on ? '開' : '關'}${touch ? '' : '（按 P）'}`; $('ol').setAttribute('aria-pressed', on); if (on) hint(home ? '橘點是建議的插座位置，現場水電還沒確認' : '建議插座在裝潢版才看得到', 6000); }
$('ol').onclick = () => { setOuts(!outOn); $('cv').focus(); }; addEventListener('keydown', e => { if (e.code === 'KeyP' && started && !paused && !e.ctrlKey && !e.metaKey && !e.repeat) setOuts(!outOn); });
const manDim = new T.Group(); manDim.visible = false; sc.add(manDim); // 人形旁邊的身高，跟著鏡頭轉，永遠在人的右邊
const tp = V();
function showDims() { dims.forEach((g, i) => { g.visible = dimOn && i === zone; }); outs.forEach((g, i) => { g.visible = outOn && home && i === zone; }); manDim.visible = dimOn && man.visible; if (!dimOn && !outOn) return; manDim.position.copy(man.position); manDim.rotation.y = me.yaw;
  // 字固定大小，沿著線找一個畫面裡看得到、沒被按鈕和別的字擋住的位置
  const px = touch ? 25 : 28, vh = innerHeight, vw = innerWidth, s = px * 2 * Math.tan(cam.fov * Math.PI / 360) / vh; cam.updateMatrixWorld(); manDim.updateMatrixWorld();
  const put = ['top', 'dm', 'ol', 'em', 'nt', 'vw', 'rp', 'joy', 'keys'].map(k => $(k).getBoundingClientRect()).filter(b => b.width).map(b => ({ x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }));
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
use(true, false);
