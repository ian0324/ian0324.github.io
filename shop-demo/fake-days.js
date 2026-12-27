// 測試店的假營業：從上個月 1 號補到今天，每天打開都是最新的。全部亂數產生，沒有真的帳
(() => {
const PW = '12345', { create, empty, dayOf, shift, addMonth } = DemoShop;
const MENU = [['雙人茶席', '茶席', 420], ['單人茶點', '茶席', 240], ['紅烏龍', '熱茶', 120], ['蜜香紅茶', '熱茶', 120], ['冷泡青茶', '冷飲', 90], ['拿鐵咖啡', '咖啡', 100], ['抹茶生乳捲', '甜點', 120], ['焙茶蛋糕', '甜點', 110], ['檸檬塔', '甜點', 100], ['焦糖布丁', '甜點', 70], ['草莓蛋糕', '甜點', 130], ['火腿三明治', '鹹點', 90]];
const WEIGHT = [2, 3, 6, 5, 6, 7, 6, 5, 4, 7, 5, 3], NOTES = ['少冰', '去冰', '對花生過敏', '蛋糕要叉子兩支', '晚點上甜點', '不要堅果'];
const GOODS = [['鮮奶和鮮奶油', 1480], ['茶葉', 4200], ['麵粉、糖、奶油', 2650], ['水果', 1720], ['雞蛋', 960], ['咖啡豆', 2400], ['抹茶粉', 1850], ['吐司和火腿', 1130]];
const SMALL = [['冰塊', 120], ['垃圾袋', 159], ['便利貼和筆', 85], ['洗碗精', 99], ['擦手紙', 240], ['檸檬', 180]];
const rnd = (seed) => { let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const o = { r, int: (a, b) => a + Math.floor(r() * (b - a)), pick: (l, w) => { if (!w) return l[Math.floor(r() * l.length)]; let x = r() * w.reduce((p, q) => p + q, 0); return l[w.findIndex((v) => (x -= v) < 0)] ?? l.at(-1); }, id: () => Array.from({ length: 36 }, (_, i) => i % 9 === 8 ? '-' : '0123456789abcdef'[Math.floor(r() * 16)]).join('') }; return o; };
const wd = (d) => new Date(d + 'T00:00Z').getUTCDay(), MIN = 60e3;

function fill(S, real) {
  const D = create(S, { free: true }), toks = {}; let T = 0;
  const at = (d, hm) => D.at(T = Date.parse(`${d}T${hm}:00+08:00`)), when = (t) => D.at(T = t);
  const as = (who, path, body) => { const go = () => D.handle(body ? 'POST' : 'GET', path, body, toks[who]); let a = go(); if (who && (a.s === 401 || a.s === 423)) { toks[who] = D.tokenFor(who); a = go(); } if (a.s !== 200) throw Error(`${who} ${path} ${a.s} ${a.j.error}`); return a.j; };
  const put = (R, table, pick, staff, note = '') => { if (!pick) { pick = {}; for (let k = R.pick([1, 2, 2, 3, 3, 4]); k--;) { const i = R.pick(MENU.map((_, i) => i), WEIGHT); pick[i] = (pick[i] || 0) + 1; } } const id = R.id(), l = Object.entries(pick); as(staff ? '店員' : '', staff ? 'tableorder' : 'weborder', { id, table, note, total: l.reduce((a, [k, q]) => a + MENU[k][2] * q, 0), items: l.map(([k, q]) => ({ id: 'm' + k, q })) }); return [id, pick]; };
  const pay = (R, webs, picks, kind, note = '') => { const m = {}; for (const p of picks) for (const [k, q] of Object.entries(p)) m[k] = (m[k] || 0) + q; const items = Object.entries(m).map(([k, q]) => ({ n: MENU[k][0], p: MENU[k][2], q })), total = items.reduce((a, x) => a + x.p * x.q, 0); return as('店員', 'order', { id: R.id(), items, disc: 0, way: R.pick(['cash', 'line', 'card', 'other'], [55, 30, 12, 3]), got: Math.ceil(total / 100) * 100, kind, note, tmp: String(R.int(1, 99)), ...(webs ? { web: webs } : {}) }).order; };
  const note = (R, d, cat, what, amt, who = '', kind = 'cost', x = {}) => as('A', 'book', { id: R.id().replaceAll('-', '').slice(0, 16), day: d, kind, cat, what, amt, who, again: 1, ...x });
  const audit = (m) => { for (const i of as('C', 'book?m=' + m).items) if (['new', 'post'].includes(i.st) && i.day.startsWith(m)) as('C', 'bookmove', { id: i.id, upd: i.upd, to: i.st === 'new' ? 'ok' : 'seen' }); };
  const clean = (m, d) => { at(d, '22:00'); for (const i of as('A', 'book?m=' + m).items) if (i.st === 'no' && i.day.startsWith(m)) as('A', 'book', { id: i.id, kind: i.kind, cat: i.cat, day: i.day, amt: i.amt, who: i.who, upd: i.upd, what: i.what + '（補收據）', again: 1 }); audit(m); };
  const START = addMonth(dayOf(real).slice(0, 7), -1) + '-01';

  function setup() {
    at(START, '09:00'); D.S.users.push({ id: 'u1', name: 'A', role: 'owner', pw: PW, off: 0 });
    for (const [name, role] of [['B', 'owner'], ['C', 'owner'], ['店員', 'staff']]) as('A', 'users', { name, pw: PW, role });
    const u = Object.fromEntries(D.S.users.map((x) => [x.name, x.id])); as('A', 'duty', { book: u.A, audit: u.C, cash: u.B, petty: 1000 });
    MENU.forEach(([n, c, p], k) => { D.at(T += 1000); as('A', 'menu', { id: 'm' + k, n, c, p }); }); as('A', 'webset', { on: 1, tables: 8 });
  }
  function books(R, d, now) {
    const day = +d.slice(8), m = d.slice(0, 7), k = Math.round(Date.parse(d) / 864e5); now ? when(Math.max(now - 5 * MIN, Date.parse(d + 'T00:00:01+08:00'))) : at(d, '20:40');
    if (d === START) {
      for (const i of '123') note(R, d, '', '第一期', 350000, i, 'in');
      for (const [w, a] of [['二手冰箱', 28000], ['桌椅八組', 96000], ['烤箱', 42000], ['冷氣安裝', 68000], ['油漆和木作', 185000], ['茶具杯盤', 36500], ['招牌', 24000], ['廚房水電', 88000]]) note(R, d, '', w, a, '', 'cap');
      note(R, d, 'rent', '房租', 20000, '', 'cost', { fixed: 1 }); note(R, d, 'util', '網路費', 899, '', 'cost', { fixed: 1 });
    }
    if (!now) for (const f of as('A', 'book?m=' + m).due) as('A', 'book', { ...f, again: 1 });
    if (k % 2 === 0) { const [w, a] = R.pick(GOODS); note(R, d, 'cogs', w, a + R.int(-300, 1200)); }
    if ([3, 6].includes(wd(d))) { const [w, a] = R.pick(SMALL); note(R, d, 'misc', w, a, '0'); }
    if (day === 10) { note(R, d, 'util', '電費', 6280 + R.int(0, 900)); note(R, d, 'util', '水費', 640); }
    if (day === 26) note(R, d, 'help', '小幫手薪水', 13800 + R.int(0, 9) * 100);
    if (day === 15) note(R, d, 'tax', '營業稅', 4500);
    if (day === 18) note(R, d, 'misc', '清潔用品和耗材', 1860, '2');
    if (now) { note(R, d, 'cogs', '草莓兩箱', 2480); note(R, d, 'misc', '燈泡', 260, '0'); return; }
    // C 三天看一次，B 隔一下付款；最近幾天的留一兩筆沒附收據被退回的
    const last = shift(d, 1).slice(0, 7) !== m, late = shift(d, 5) >= dayOf(real);
    if (k % 3 === 0 || last) {
      at(d, '21:30');
      for (const i of as('C', 'book?m=' + m).items) if (['new', 'post'].includes(i.st)) { const no = i.st === 'new' && late && i.cat === 'cogs'; as('C', 'bookmove', { id: i.id, upd: i.upd, to: no ? 'no' : i.st === 'new' ? 'ok' : 'seen', ...(no ? { why: '沒有附收據' } : {}) }); }
      at(d, '21:50'); for (const i of as('B', 'book?m=' + m).items) if (i.st === 'ok') as('B', 'bookmove', { id: i.id, upd: i.upd, to: 'paid', way: i.amt > 1500 || i.kind === 'in' ? '轉帳' : '抽屜現金' });
    }
    if (last) clean(m, d);
    const pm = addMonth(m, -1);
    if (day >= 2 && day < 6 && pm >= START.slice(0, 7) && pm in as('A', 'book?m=' + pm).ready) {
      for (const f of as('A', 'book?m=' + pm).due) if (f.day.startsWith(pm)) as('A', 'book', { ...f, again: 1 });
      clean(pm, d); at(d, '22:10'); as('A', 'hours', { m: pm, h1: 168, h2: 176, h3: 0 }); as('A', 'settle', { m: pm, to: 'send', net: as('A', 'book?m=' + pm).calc.net });
    }
    if (day >= 4 && as('A', 'book?m=' + m).settle[pm]?.st === 'wait') { at(d, '22:20'); as('C', 'settle', { m: pm, to: 'ok' }); for (const i of [0, 1]) as('B', 'settle', { m: pm, to: 'paid', i }); }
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
      for (const [table, n, pick, staff, served, note] of [[3, 52, { 0: 1, 9: 1 }, 0, 1, ''], [7, 34, { 5: 2, 10: 1 }, 1, 1, ''], [3, 18, { 4: 1 }, 0, 0, ''], [5, 11, { 2: 1, 8: 1 }, 1, 0, '少冰'], [1, 6, { 3: 2, 6: 1 }, 0, 0, '']]) { ago(n); const [id] = put(R, table, pick, staff, note); if (!staff) as('店員', 'webstate', { id, state: 'ok' }); if (served) as('店員', 'webstate', { id, state: 'served' }); }
      ago(1); put(R, 6, { 11: 1, 5: 1 }, 0, '對花生過敏'); ago(.3); put(R, 2, { 1: 2 }, 0);
    }
    books(R, d, now);
    if (!now) { at(d, '20:30'); const s = as('B', 'sync?day=' + d), cash = s.orders.filter((o) => o.way === 'cash' && !o.void).reduce((a, o) => a + o.total, 0); const count = 2000 + cash - s.closing.out + (R.r() < .12 ? R.pick([-100, -50, 100, -10]) : 0), take = Math.max(0, count - 2000); as('B', 'closing', { day: d, float: 2000, count }); as('B', 'closing', { day: d, take, keep: 2000, taker: take ? (w % 3 ? '先放保險箱' : 'B') : '' }); }
  }
  const put0 = (R) => { const p = {}; for (let k = R.pick([1, 1, 2, 3]); k--;) { const i = R.pick(MENU.map((_, i) => i), WEIGHT); p[i] = (p[i] || 0) + 1; } return p; };

  const until = dayOf(real); setup(); for (let d = START; d <= until; d = shift(d, 1)) oneDay(d, d === until ? real : 0);
  S.sess = {}; S.tries = []; S.newpw = {}; S.demo = until; S.ver = DemoShop.VER; return S;
}
DemoShop.VER = 2; // 假資料的內容有改就加一，大家的瀏覽器會重新產生
DemoShop.fill = (real) => fill(empty(), real);
})();
