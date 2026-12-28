// 測試店一打開是空白的；按「載入範例資料」才有假營業：從上個月 1 號補到今天，每天打開都是最新的。全部亂數產生，沒有真的帳
(() => {
const PW = '12345', { create, empty, dayOf, shift, addMonth } = DemoShop;
const MENU = [['一人茶席套餐', '套餐', 300], ['紅烏龍（一壺）', '茶', 220], ['蜜香紅茶（一壺）', '茶', 220], ['高山烏龍（一壺）', '茶', 240], ['冷泡茶', '冷飲', 130], ['洛神花茶', '冷飲', 130], ['紅烏龍鮮奶茶', '冷飲', 150], ['手沖咖啡', '咖啡', 160], ['紅烏龍茶凍', '甜點', 90], ['羊羹（兩片）', '甜點', 90], ['洛神磅蛋糕', '甜點', 120], ['池上米戚風', '甜點', 140], ['池上米茶泡飯', '鹹點', 160], ['梅酒蘇打', '酒', 150], ['梅酒（一杯）', '酒', 150], ['梅酒（小壺）', '酒', 350]]; // 照片是 photo/m0.jpg…，順序一樣，見 photos.py
const WEIGHT = [7, 4, 3, 2, 5, 4, 6, 6, 4, 3, 5, 5, 3, 2, 2, 1], NOTES = ['少冰', '去冰', '對花生過敏', '蛋糕要叉子兩支', '晚點上甜點', '不要堅果'];
const GOODS = [['鮮奶和鮮奶油', 1480], ['茶葉', 4200], ['麵粉、糖、奶油', 2650], ['洛神花乾和水果', 1720], ['雞蛋', 960], ['咖啡豆', 2400], ['池上米', 1850], ['梅酒', 1130]];
const SMALL = [['冰塊', 120], ['垃圾袋', 159], ['便利貼和筆', 85], ['洗碗精', 99], ['擦手紙', 240], ['檸檬', 180]];
const RECEIPT = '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'; // 寫著「測試用，不是真的收據」的小圖
const rnd = (seed) => { let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const o = { r, int: (a, b) => a + Math.floor(r() * (b - a)), pick: (l, w) => { if (!w) return l[Math.floor(r() * l.length)]; let x = r() * w.reduce((p, q) => p + q, 0); return l[w.findIndex((v) => (x -= v) < 0)] ?? l.at(-1); }, id: () => Array.from({ length: 36 }, (_, i) => i % 9 === 8 ? '-' : '0123456789abcdef'[Math.floor(r() * 16)]).join('') }; return o; };
const wd = (d) => new Date(d + 'T00:00Z').getUTCDay(), MIN = 60e3;

function fill(S, real, blank, more) {
  const D = create(S, { free: true }), toks = {}; let T = 0;
  const at = (d, hm) => D.at(T = Date.parse(`${d}T${hm}:00+08:00`)), when = (t) => D.at(T = t);
  const as = (who, path, body) => { const go = () => D.handle(body ? 'POST' : 'GET', path, body, toks[who]); let a = go(); if (who && (a.s === 401 || a.s === 423)) { toks[who] = D.tokenFor(who); a = go(); } if (a.s !== 200) throw Error(`${who} ${path} ${a.s} ${a.j.error}`); return a.j; };
  const put = (R, table, pick, staff, note = '') => { if (!pick) { pick = {}; for (let k = R.pick([1, 2, 2, 3, 3, 4]); k--;) { const i = R.pick(MENU.map((_, i) => i), WEIGHT); pick[i] = (pick[i] || 0) + 1; } } const id = R.id(), l = Object.entries(pick); staff ||= l.some(([k]) => MENU[k][1] === '酒'); // 酒只能由店員點
     as(staff ? '店員' : '', staff ? 'tableorder' : 'weborder', { id, table, note, total: l.reduce((a, [k, q]) => a + MENU[k][2] * q, 0), items: l.map(([k, q]) => ({ id: 'm' + k, q })) }); return [id, pick]; };
  const pay = (R, webs, picks, kind, note = '') => { const m = {}; for (const p of picks) for (const [k, q] of Object.entries(p)) m[k] = (m[k] || 0) + q; const items = Object.entries(m).map(([k, q]) => ({ n: MENU[k][0], p: MENU[k][2], q })), total = items.reduce((a, x) => a + x.p * x.q, 0); return as('店員', 'order', { id: R.id(), items, disc: 0, way: R.pick(['cash', 'line', 'card', 'other'], [55, 30, 12, 3]), got: Math.ceil(total / 100) * 100, kind, note, tmp: String(R.int(1, 99)), ...(webs ? { web: webs } : {}) }).order; };
  const note = (R, d, cat, what, amt, who = '', kind = 'cost', x = {}) => as('A', 'book', { id: R.id().replaceAll('-', '').slice(0, 16), day: d, kind, cat, what, amt, who, again: 1, ...(kind === 'cost' ? { img: RECEIPT } : {}), ...x });
  const spend = (R, cat, what, amt, bare) => as('店員', 'spend', { id: R.id().replaceAll('-', '').slice(0, 16), cat, what, amt, ...(bare ? {} : { img: RECEIPT }), again: 1 }); // 店裡的人從抽屜付
  const seen = (m) => { for (const i of as('A', 'book?m=' + m).items) if (i.st === 'post' && i.day.startsWith(m)) as('A', 'bookmove', { id: i.id, upd: i.upd, to: 'seen' }); };
  const clean = (m, d) => { at(d, '22:00'); seen(m); };
  const START = addMonth((more ? real : dayOf(real)).slice(0, 7), -1) + '-01';

  function setup() {
    at(START, '09:00'); D.S.users.push({ id: 'u1', name: 'A', role: 'owner', pw: PW, off: 0 });
    for (const [name, role] of [['B', 'owner'], ['店員', 'staff']]) as('A', 'users', { name, pw: PW, role });
    const u = Object.fromEntries(D.S.users.map((x) => [x.name, x.id])); as('A', 'duty', { book: u.A, audit: u.A, cash: u.B, petty: 2000 });
    MENU.forEach(([n, c, p], k) => { D.at(T += 1000); as('A', 'menu', { id: 'm' + k, n, c, p }); }); as('A', 'webset', { on: 1, tables: 8 });
    D.S.docs.photos = Object.fromEntries(MENU.map((_, k) => ['m' + k, `../photo/m${k}.jpg`]));
  }
  function books(R, d, now) {
    const day = +d.slice(8), m = d.slice(0, 7), k = Math.round(Date.parse(d) / 864e5); now ? when(Math.max(now - 5 * MIN, Date.parse(d + 'T00:00:01+08:00'))) : at(d, '20:40');
    if (d === START) {
      for (const i of '12') note(R, d, '', '第一期', 200000, i, 'in');
      for (const [w, a] of [['二手冰箱', 25000], ['桌椅', 20000], ['烤箱', 15000], ['冷氣安裝', 55000], ['押金兩個月', 20000], ['茶具杯盤', 30000], ['招牌和開幕', 20000], ['磨豆機和平板', 15000]]) note(R, d, '', w, a, '', 'cap');
      note(R, d, 'rent', '房租', 10000, '', 'cost', { fixed: 1 }); note(R, d, 'util', '網路費', 899, '', 'cost', { fixed: 1 });
    }
    if (d === more && !S.book.some((x) => x.what === '房租')) { note(R, d, 'rent', '房租', 10000, '', 'cost', { fixed: 1 }); note(R, d, 'util', '網路費', 899, '', 'cost', { fixed: 1 }); }
    if (!now) for (const f of as('A', 'book?m=' + m).due) as('A', 'book', { ...f, img: RECEIPT, again: 1 });
    if (k % 2 === 0) { const [w, a] = R.pick(GOODS); note(R, d, 'cogs', w, a + R.int(-300, 1200)); }
    if ([3, 6].includes(wd(d))) { const [w, a] = R.pick(SMALL); spend(R, 'misc', w, a); }
    if (day === 10) { note(R, d, 'util', '電費', 6280 + R.int(0, 900)); note(R, d, 'util', '水費', 640); }
    if (day === 26) note(R, d, 'help', '小幫手薪水', 13800 + R.int(0, 9) * 100);
    if (day === 15) note(R, d, 'tax', '營業稅', 4500);
    if (day === 18) note(R, d, 'misc', '清潔用品和耗材', 1860, '2');
    if (now) { note(R, d, 'cogs', '茶葉兩斤', 2480); spend(R, 'misc', '燈泡', 260, 1); return; }
    // A 記了就算核可，三天看一次店員從抽屜付的；B 隔一下付款
    const last = shift(d, 1).slice(0, 7) !== m;
    if (k % 3 === 0 || last) {
      at(d, '21:30');
      seen(m);
      at(d, '21:50'); for (const i of as('B', 'book?m=' + m).items) if (i.st === 'ok') as('B', 'bookmove', { id: i.id, upd: i.upd, to: 'paid', way: i.amt > 1500 || i.kind === 'in' ? '轉帳' : '抽屜現金' });
    }
    if (last) clean(m, d);
    const pm = addMonth(m, -1);
    if (day >= 2 && day < 6 && pm >= START.slice(0, 7) && pm in as('A', 'book?m=' + pm).ready) {
      for (const f of as('A', 'book?m=' + pm).due) if (f.day.startsWith(pm)) as('A', 'book', { ...f, img: RECEIPT, again: 1 });
      clean(pm, d); at(d, '22:10'); as('A', 'settle', { m: pm, to: 'send', net: as('A', 'book?m=' + pm).calc.net });
    }
    if (day >= 4 && as('A', 'book?m=' + m).settle[pm]?.st === 'wait') { at(d, '22:20'); as('B', 'settle', { m: pm, to: 'ok', chk: true }); for (const i of [0, 1]) as('B', 'settle', { m: pm, to: 'paid', i }); }
  }
  function oneDay(d, now) {
    const R = rnd(d), w = wd(d); if (w === 1 && !now) return books(R, d, now); // 週一公休
    const n = ([0, 6].includes(w) ? 24 : 13) + R.int(-3, 4), zero = Date.parse(d + 'T00:00:00+08:00'); let ts;
    if (now) { const a = Math.max(now - 360 * MIN, zero + MIN), z = now - 50 * MIN; ts = z > a ? Array.from({ length: 9 }, () => R.int(a, z)) : []; } else ts = Array.from({ length: n }, () => zero + 660 * MIN + Math.floor((R.r() + R.r()) * 230) * MIN);
    ts.sort((a, b) => a - b).forEach((t, i) => {
      when(t); const table = i % 8 + 1; if (R.r() < .15) return pay(R, null, [put0(R)], '外帶'); const staff = R.r() < .4, l = [put(R, table, null, staff, R.r() < .1 ? R.pick(NOTES) : '')]; if (R.r() < .25) l.push(put(R, table, null, staff));
      for (const [id] of l) { if (!staff) as('店員', 'webstate', { id, state: 'ok' }); as('店員', 'webstate', { id, state: 'served' }); }
      when(Math.min(t + R.int(30, 75) * MIN, now || Infinity)); const o = pay(R, l.map((x) => x[0]), l.map((x) => x[1]), '內用', table + ' 號桌'); if (R.r() < .02) as('店員', 'void', { id: o.id, why: '打錯單' });
    });
    if (now) {
      // 現在店裡的樣子：四桌在用餐，兩張剛送來還沒接，一張寫過敏
      const ago = (n) => when(Math.max(now - n * MIN, zero + 1000));
      for (const [table, n, pick, staff, served, note] of [[3, 52, { 0: 1, 9: 1 }, 0, 1, ''], [7, 34, { 5: 2, 10: 1 }, 1, 1, ''], [3, 18, { 4: 1 }, 0, 0, ''], [5, 11, { 6: 1, 8: 1 }, 1, 0, '少冰'], [1, 6, { 3: 2, 6: 1 }, 0, 0, '']]) { ago(n); const [id] = put(R, table, pick, staff, note); if (!staff) as('店員', 'webstate', { id, state: 'ok' }); if (served) as('店員', 'webstate', { id, state: 'served' }); }
      ago(1); put(R, 6, { 10: 1, 5: 1 }, 0, '對花生過敏'); ago(.3); put(R, 2, { 1: 2 }, 0);
    }
    if (!now) { // 上班月曆：A、B 輪班，店員假日幫忙，今天的留給人自己填
      at(d, '20:20'); const W = rnd('班' + d), on = [['A', [0, 2, 3, 5, 6], 8], ['B', [0, 2, 4, 5, 6], 8], ['店員', [0, 3, 6], 5]];
      for (const [who, days, h] of on) if (days.includes(w) && W.r() > .06) as(who, 'work', { day: d, h: h + W.pick([0, 0, 0, .5, -.5, 1]) });
    }
    books(R, d, now);
    if (!now) { at(d, '20:30'); const s = as('B', 'sync?day=' + d), cash = s.orders.filter((o) => o.way === 'cash' && !o.void).reduce((a, o) => a + o.total, 0); const count = 2000 + cash - s.closing.out + (R.r() < .12 ? R.pick([-100, -50, 100, -10]) : 0), take = Math.max(0, count - 2000); as('B', 'closing', { day: d, float: 2000, count }); as('B', 'closing', { day: d, take, keep: 2000, taker: take ? (w % 3 ? '先放保險箱' : 'B') : '' }); }
  }
  const put0 = (R) => { const p = {}; for (let k = R.pick([1, 1, 2, 3]); k--;) { const i = R.pick(MENU.map((_, i) => i), WEIGHT); p[i] = (p[i] || 0) + 1; } return p; };

  if (more) { for (let d = more; d <= real; d = shift(d, 1)) oneDay(d, 0); S.sess = {}; S.tries = []; return S; } // 示範一整個月：接著補到 real 那天
  const until = dayOf(real); setup();
  if (blank) S.log = []; // 空白店：只有菜單、照片、桌號和三個帳號
  else for (let d = START; d <= until; d = shift(d, 1)) oneDay(d, d === until ? real : 0);
  S.sess = {}; S.tries = []; S.newpw = {}; S.demo = until; S.ver = DemoShop.VER; return S;
}
DemoShop.VER = 12; // 假資料的內容有改就加一，大家的瀏覽器會重新產生
DemoShop.more = (S, from, to) => fill(S, to, 0, from);
DemoShop.fill = (real, blank) => fill(empty(), real, blank);
})();
