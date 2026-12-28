// 測試店的假伺服器：整個後台在瀏覽器裡跑，規則照店裡的收銀台，不會連到真的店。
// handle(方法, 'sync?day=…', 內容, 登入憑證) → {s:狀態碼, j:回覆, token?:新的登入憑證}
(() => {
const RULE = { res: 20, pe: 50000, pi: 45, pa: 40, fw: 40, fy: 200, n1: 'A', c1: 20, n2: 'B', c2: 20, n3: '', c3: 0 };
const WAYS = ['cash', 'line', 'card', 'other'], COSTS = ['cogs', 'rent', 'util', 'misc', 'help', 'tax'], DUTY = { book: '記帳', audit: '審核', cash: '管錢' };
const DAY = 86400e3, BACK = 12 * 3600e3;
const TABLES = {
  menu: ['id', 'n', 'c', 'p', 'off', 's'],
  orders: ['id', 'day', 'no', 'tmp', 't', 'items', 'disc', 'total', 'way', 'got', 'kind', 'note', 'void', 'by', 'vby', 'upd'],
  docs: ['k', 'v'],
  book: ['id', 'day', 'kind', 'cat', 'what', 'amt', 'who', 'st', 'why', 'by', 'pic', 'hist', 'upd', 'till'],
};
class Bad extends Error { constructor(s, m) { super(m); this.s = s; } }
const need = (ok, m, s = 400) => { if (!ok) throw new Bad(s, m); };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, most, what, least = 0) => { need(typeof v === 'string', what + '格式不對'); v = v.trim(); need([...v].length >= least && [...v].length <= most, what + '長度不對'); return v; };
const whole = (v, most, what, least = 0) => { need(Number.isInteger(v) && v >= least && v <= most, what + '要是整數，而且不能太大'); return v; };
const isId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v), isMonth = (v) => typeof v === 'string' && /^\d{4}-\d\d$/.test(v), isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const pad = (n) => String(n).padStart(2, '0'), dayOf = (t) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
const shift = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * DAY).toISOString().slice(0, 10);
const addMonth = (m, n) => { const k = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(k / 12)}-${pad(k % 12 + 1)}`; };
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0), md = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const jpg = (img, most) => { let r; try { r = atob(img || ''); } catch { throw new Bad(400, '照片格式不對'); } need(r.startsWith('\xff\xd8\xff'), '照片格式不對'); need(r.length < most, '照片太大'); return 'data:image/jpeg;base64,' + img; };

const empty = () => ({ users: [], sess: {}, tries: [], menu: [], orders: [], web: [], book: [], served: {}, paid: [], docs: {}, log: [], receipts: {}, newpw: {} });

function create(S, opt = {}) {
  let clock = null, me = null, tok = '', token = null, free = !!opt.free;
  const now = () => clock ?? Date.now(), today = () => dayOf(now());
  const doc = (k) => S.docs[k] || {};
  const patch = (k, p) => { const d = { ...doc(k), ...p }; for (const i in d) if (d[i] === null || d[i] === undefined) delete d[i]; S.docs[k] = d; };
  const log = (act, ref) => { S.log.push({ t: now(), user: me.name, act, ref }); if (S.log.length > 300) S.log.splice(0, S.log.length - 300); };
  const boss = () => me.role === 'owner', find = (l, id) => l.find((x) => x.id === id);
  const orderOut = (o) => ({ ...o, web: S.paid.filter((p) => p.ord === o.id).length });
  const password = (v) => { need(typeof v === 'string' && v.length >= 5 && v.length <= 100, '密碼至少 5 個字'); return v; };
  const limit = (...keys) => { if (free) return; const t = now(); S.tries = S.tries.filter((x) => x.t >= t - 600e3); for (const [k, most] of keys) need(S.tries.filter((x) => x.k === k).length < most, '試太多次了，請 10 分鐘後再試', 429); for (const [k] of keys) S.tries.push({ k, t }); };
  const clear = (k) => { S.tries = S.tries.filter((x) => x.k !== k); };
  const makeUser = (name, role, pw) => { const u = { id: uid(), name, role, pw: password(pw), off: 0 }; S.users.push(u); return u; };
  const signIn = (u) => { token = uid() + uid(); S.sess[token] = { user: u.id, boss: now() + BACK }; return { ok: 1 }; };
  const whoami = () => { const s = S.sess[tok], u = s && find(S.users, s.user); if (!u || u.off) return null; const m = { id: u.id, name: u.name, role: u.role }; return u.role === 'owner' && s.boss < now() ? { ...m, role: 'staff', locked: 1 } : m; };
  const theDay = (d) => { need(isDay(d), '日期格式不對'); need(boss() || d === today(), '店員只能看今天', 403); return d; };

  // ---- 客人點餐 ----
  const webSet = () => ({ on: doc('web').on ?? 0, tables: doc('web').tables ?? 8 });
  const webOut = ({ no, day, t, pick, total, items, note, state }) => ({ no, day, t, pick, total, items, note, state });
  const webNew = (id, pick, items, note, state) => { const day = today(); S.web.push({ id, day, no: Math.max(0, ...S.web.filter((w) => w.day === day).map((w) => w.no)) + 1, t: now(), name: '', tel: '', pick, items, total: sum(items, (i) => i.p * i.q), note, state }); };
  const cartItems = (l) => { need(Array.isArray(l) && l.length > 0 && l.length <= 100 && l.every(isObj), '訂單沒有品項'); return l.map((i) => ({ n: text(i.n, 30, '品名', 1), p: whole(i.p, 1e6, '價格'), q: whole(i.q, 999, '數量', 1) })); };
  function weborder(b, q, get, staff) {
    if (get) { const o = find(S.web, q.get('id')); need(o, '找不到這張訂單', 404); return { order: webOut(o) }; }
    need(isId(b.id) && b.id.length >= 32, '訂單編號格式不對');
    const old = find(S.web, b.id); if (old) return { order: webOut(old) };
    const st = webSet(); need(staff || st.on, '現在沒有開放手機點餐，請直接跟店員點');
    const table = whole(b.table, st.tables, '桌號', 1), note = text(b.note ?? '', 60, '備註'), want = b.items;
    need(Array.isArray(want) && want.length > 0 && want.length <= 30 && want.every((i) => isObj(i) && isId(i.id)), '還沒選品項');
    const gone = [...new Set(want.map((i) => i.id))].map((i) => find(S.menu, i)).filter((m) => !m || m.off).map((m) => m ? m.n : '有一樣');
    need(!gone.length, gone.join('、') + (staff ? '剛賣完，請從這張單拿掉，再按一次' : '剛賣完，已經幫你拿掉。看一下再按一次送出'), 409);
    need(staff || !want.some((i) => find(S.menu, i.id).c.includes('酒')), '酒類請直接跟店員點，已經幫你拿掉。看一下再按一次送出', 409);
    const items = want.map((i) => { const m = find(S.menu, i.id); return { i: m.id, n: m.n, p: m.p, q: whole(i.q, 20, '數量', 1) }; });
    need(sum(items, (i) => i.p * i.q) === b.total, '價格剛改過，已經換成新的價格。看一下再按一次', 409);
    if (!staff) limit(['webtable:' + table, 10], ['weball', 60]);
    webNew(b.id, String(table), items, note, staff ? 'ok' : 'new');
    return { order: webOut(find(S.web, b.id)) };
  }

  // ---- 帳務的計算 ----
  const duties = () => { const ok = new Set(S.users.filter((u) => u.role === 'owner' && !u.off).map((u) => u.id)); return Object.fromEntries(Object.entries(doc('duty')).filter(([, v]) => ok.has(v))); };
  const dutyOk = (k) => { const w = duties()[k]; return w ? w === me.id : true; };
  const duty = (k) => { if (!dutyOk(k)) throw new Bad(403, `「${DUTY[k]}」是 ${find(S.users, duties()[k])?.name || '別人'} 負責的`); };
  // 記帳和審核是同一個人：他記的帳直接算核可，月底結算換管錢的人拿銀行明細核對
  const both = () => { const d = duties(); return !!d.book && d.book === d.audit; };
  const crew = (r) => [1, 2, 3].filter((i) => r['n' + i]);
  const notMine = (by) => need(both() || !duties().audit || by !== me.name, '自己記的不能自己審核', 403);
  const openMonth = (m) => need(!S.docs['settle/' + m], `${+m.slice(5)} 月已經送出結算，不能再改。要改的話請審核的人先退回結算`, 409);
  const step = (h, a) => [...h, { t: now(), u: me.name, a }];
  const twin = (r) => { const k = r.who === '0' ? 0 : 3, a = shift(r.day, -k), z = shift(r.day, k); return S.book.find((x) => x.id !== r.id && x.kind === r.kind && x.amt === r.amt && x.day >= a && x.day <= z && !['del', 'no'].includes(x.st) && (x.kind !== 'in' || x.who === r.who)); };
  const bookOut = (r) => { const t = ['new', 'post'].includes(r.st) && twin(r); return { ...r, dup: t ? { day: t.day, what: t.what } : null }; };
  const bookCosts = (m) => { const o = {}; for (const r of S.book) if (r.kind === 'cost' && ['post', 'ok', 'paid'].includes(r.st) && r.day.startsWith(m)) o[r.cat] = (o[r.cat] || 0) + r.amt; return o; };
  const monthRev = (m) => sum(S.orders.filter((o) => !o.void && o.day.startsWith(m)), (o) => o.total);
  const splitRule = () => ({ ...RULE, ...doc('split') });
  // 每個合夥人這個月的時數 h，從上班月曆加總；l 是每週沒顧滿、一共少幾小時（週一到週日，週日在哪個月就算哪個月）
  const partnerIds = (r) => Object.fromEntries(crew(r).map((i) => [i, S.users.find((u) => u.name === r['n' + i])?.id]));
  const workLack = (m, r, ids) => {
    const out = { l1: 0, l2: 0 }; if (!ids[1] || !ids[2]) return out;
    const before = doc('work/' + shift(m + '-01', -1).slice(0, 7)), here = doc('work/' + m), hour = (i) => ({ ...before[ids[i]], ...here[ids[i]] }), H = { 1: hour(1), 2: hour(2) };
    for (let d = m + '-01'; d.slice(0, 7) === m && d < today(); d = shift(d, 1)) if (new Date(d + 'T00:00Z').getUTCDay() === 0) {
      const got = [1, 2].map((i) => sum([0, 1, 2, 3, 4, 5, 6], (k) => H[i][shift(d, -k)] || 0)); if (got[0] || got[1]) got.forEach((h, k) => out['l' + (k + 1)] += Math.max(0, r.fw - h));
    }
    return out;
  };
  const workHours = (m) => {
    const days = doc('work/' + m), r = splitRule(); if (!Object.keys(days).length && S.docs['hours/' + m]) return { h1: 0, h2: 0, h3: 0, ...doc('hours/' + m), l1: 0, l2: 0 };
    const ids = partnerIds(r); return { ...Object.fromEntries([1, 2, 3].map((i) => ['h' + i, sum(Object.values(days[ids[i]] || {}), (h) => h)])), ...workLack(m, r, ids) };
  };
  const workLost = () => crew(splitRule()).map((i) => splitRule()['n' + i]).filter((n) => !S.users.some((u) => u.name === n));
  function monthCalc(m) {
    const rev = monthRev(m), book = bookCosts(m), hand = doc('month/' + m), r = { ...splitRule(), ...workHours(m) }, T = crew(r);
    const cost = COSTS.map((k) => ({ k, v: book[k] ?? hand[k] ?? 0, src: k in book ? 'book' : k in hand ? 'hand' : '' })), net = rev - sum(cost, (c) => c.v);
    const keep = net > 0 ? Math.round(net * Math.min(100, r.res) / 100) : 0, pool = net - keep, cap = sum(T, (i) => r['c' + i]), part = (i) => cap ? r['c' + i] / cap : 1 / T.length;
    // 可分紅金額 pe 元以內第 1 人分 pi%，超過的部分第 1 人分 pa%；第三個人先照出資分
    const two = pool > 0 ? pool - sum(T.filter((i) => i > 2), (i) => pool * part(i)) : 0, half = Math.min(two, r.pe);
    const got = T.map((i) => Math.round(pool > 0 && i < 3 ? half * (i === 1 ? r.pi : 100 - r.pi) / 100 + (two - half) * (i === 1 ? r.pa : 100 - r.pa) / 100 : pool * part(i))); got[0] += pool - sum(got, (x) => x);
    const skip = doc('waive/' + m), fine = T.map((i, k) => i < 3 && !skip[i] ? Math.min(Math.max(0, got[k]), Math.round(r['l' + i] * r.fy)) : 0);
    const share = T.map((i, k) => ({ n: r['n' + i], h: r['h' + i], v: got[k], base: got[k], lack: r['l' + i] || 0, fine: fine[k], skip: !!skip[i] })); share[0].v += fine[1] - fine[0]; share[1].v += fine[0] - fine[1];
    return { rev, cost, net, keep, share, two: Math.round(two), half: Math.round(half), rule: Object.fromEntries(['res', 'pe', 'pi', 'pa', 'fw', 'fy'].map((k) => [k, r[k]])) };
  }
  const pettyMax = () => doc('bookset').petty ?? 2000;
  const pettyOut = (d) => sum(S.book.filter((r) => r.st !== 'del' && (r.who === '0' && r.day === d || r.till === d)), (r) => r.amt);
  const spent = (d) => S.book.filter((r) => r.st !== 'del' && (r.who === '0' && r.day === d || r.till === d)).sort((a, b) => a.upd - b.upd).map(({ id, what, amt, by, st, pic }) => ({ id, what, amt, by, st, pic }));
  // 補收據照片：自己記的，或負責記帳、審核的老闆
  const canSnap = (r) => r.by === me.name || boss() && (dutyOk('book') || dutyOk('audit') || r.who !== '0' && dutyOk('cash'));
  const oweReceipt = () => S.book.filter((r) => r.who === '0' && r.st === 'post' && !r.pic && canSnap(r)).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.upd - b.upd).map(({ id, day, what, amt, by }) => ({ id, day, what, amt, by }));
  const noReceipt = () => S.book.filter((r) => r.kind === 'cost' && ['post', 'paid'].includes(r.st) && !r.pic && !settles()[r.day.slice(0, 7)]).map((r) => r.id); // 付了還沒有收據照片的
  const drawer = (d) => ({ ...doc('closing/' + d), day: d, out: pettyOut(d), cash: sum(S.orders.filter((o) => o.day === d && !o.void && o.way === 'cash'), (o) => o.total) });
  const gapOf = (x) => x.count == null ? null : x.count - (x.float || 0) - x.cash + x.out;
  const drift = () => { const out = []; for (let b = 0; b < Math.max(8, +today().slice(8)); b++) { const x = drawer(shift(today(), -b)), gap = gapOf(x); if (gap || gap === null && b && x.cash) out.push({ day: x.day, gap }); } return out; };
  const cashGap = (m) => sum(Object.keys(S.docs).filter((k) => k.startsWith('closing/' + m)), (k) => gapOf(drawer(k.slice(8))) || 0);
  const settles = () => Object.fromEntries(Object.entries(S.docs).filter(([k]) => k.startsWith('settle/')).map(([k, v]) => [k.slice(7), v]));
  function fixedDue() {
    const out = [], lock = settles(), skip = doc('fixskip');
    for (let b = 0; b < 3; b++) {
      const m = addMonth(today().slice(0, 7), -b), end = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
      for (const [fid, x] of Object.entries(doc('fixed'))) { const day = `${m}-${pad(Math.min(x.day, end))}`, id = `fix-${fid}-${m}`; if (m >= x.from && day <= today() && !(m in lock) && !(id in skip) && !find(S.book, id)) out.push({ id, day, kind: 'cost', cat: x.cat, what: x.what, amt: x.amt, who: '' }); }
    }
    return out;
  }
  function toSettle() {
    const out = {}, have = settles(), logs = doc('settlelog');
    for (const n of [1, 2, 3]) { const m = addMonth(today().slice(0, 7), -n); if (!(m in have) && (monthRev(m) || Object.keys(bookCosts(m)).length)) { const a = logs[m]?.at(-1)?.a || ''; out[m] = a.startsWith('退回結算：') ? a.slice(5) : ''; } }
    return out;
  }
  // 月底拿銀行明細核對時要對的幾個合計。轉帳看按下「付了／收到」的日子
  function bankInOut(m) {
    const o = { out: 0, in: 0 }, way = (w) => sum(S.orders.filter((x) => !x.void && x.day.startsWith(m) && x.way === w), (x) => x.total);
    for (const r of S.book) { const h = r.hist.at(-1); if (r.st === 'paid' && ['已付（轉帳）', '已收到（轉帳）'].includes(h.a) && dayOf(h.t).startsWith(m)) o[r.kind === 'in' ? 'in' : 'out'] += r.amt; }
    return { ...o, line: way('line'), card: way('card'), take: sum(takes(m), (t) => t.v) };
  }
  function todoList() {
    const n = {}; for (const r of S.book) n[r.st] = (n[r.st] || 0) + 1;
    const bare = noReceipt().length, post = S.book.filter((r) => r.st === 'post' && r.pic).length, s = Object.values(settles()), ms = Object.values(toSettle()), due = sum(s.filter((x) => x.st === 'done'), (x) => x.share.filter((h) => h.v && !h.paid).length);
    return [['book', ms.filter((w) => w).length, '個月的結算被退回了'], ['book', ms.filter((w) => !w).length, '個月可以結算了'], ['book', fixedDue().length, '筆固定支出到日子了'], ['book', n.no || 0, '筆被退回，要修改'],
      ['audit', n.new || 0, '筆帳等你審核'], ['audit', post, '筆從抽屜先付的等你看過'], ['audit', bare, '筆支出還缺收據照片'], [both() ? 'cash' : 'audit', s.filter((x) => x.st === 'wait').length, both() ? '個月的帳等你拿銀行明細核對' : '個月的結算等你確認'],
      ['cash', n.ok || 0, '筆等你付款或收款'], ['cash', due, '個人的分潤還沒結清']].filter(([k, c]) => c && dutyOk(k)).map(([, c, t]) => [c, t]);
  }
  // 開店找零錢固定 fix 元。last 上次關店後抽屜剩多少；不到 fix 要補 short 元；open 今天開店時抽屜裡有多少
  const fixFloat = () => doc('bookset').fix ?? 2000;
  const lastClose = (d) => {
    const k = Object.keys(S.docs).filter((k) => k.startsWith('closing/') && k < 'closing/' + d && (S.docs[k].count != null || S.docs[k].fill != null)).sort().at(-1), c = S.docs[k] || {}, fix = fixFloat(), n = c.count;
    const last = n == null ? fix : c.take != null ? n - c.take : Math.min(n, fix), fill = doc('closing/' + d).fill || 0;
    return { fix, last, short: fill ? 0 : Math.max(0, fix - last), open: last + fill, names: S.users.filter((u) => !u.off).sort((a, b) => a.role < b.role ? -1 : a.role > b.role ? 1 : a.name < b.name ? -1 : 1).map((u) => u.name) };
  };
  const takes = (m) => Object.keys(S.docs).filter((k) => k.startsWith(`closing/${m}-`)).sort().reverse().flatMap((k) => { const c = S.docs[k], day = k.slice(8); return [...(c.take ? [{ day, v: c.take, n: c.taker ?? '' }] : []), ...(c.fill ? [{ day, v: -c.fill, n: (c.filler ?? '') + ' 補找零錢' }] : [])]; });
  const money = (b, ks) => Object.fromEntries(ks.filter((k) => k in b).map((k) => [k, b[k] === null ? null : whole(b[k], 1e9, '金額')]));
  const bossDay = (o, act) => need(boss() || o.day === today(), act, 403);

  // 誰可以用：open 不用登入、any 登入就行、own 只有老闆
  const MOVES = { ok: ['audit', ['new'], 'ok', '核可'], seen: ['audit', ['post'], 'paid', '看過了'], no: ['audit', ['new', 'post', 'ok'], 'no', '退回'], paid: ['cash', ['ok'], 'paid', '已付'], unpaid: ['cash', ['paid'], 'ok', '改回還沒付'], del: ['book', ['new', 'post', 'no'], 'del', '刪掉'] };
  function saveBook(b) {
    need(isId(b.id), '編號格式不對'); const old = find(S.book, b.id);
    if (old && !('upd' in b)) { need(old.amt === b.amt && old.day === b.day && old.who === (b.who ?? ''), `剛才那筆 ${old.amt} 元其實已經存進去了。要改的話，取消這張，到那一筆按「修改」`, 409); return; }
    if (old) { need(['new', 'post', 'no'].includes(old.st), '審核過的不能再改，請審核的人先退回', 409); need(b.upd === old.upd, '這筆剛剛被別人改過，請看過最新的再改', 409); }
    const day = b.day, { kind } = b, cat = b.cat ?? '', who = b.who ?? ''; need(isDay(day), '日期格式不對'); const real = new Date(day + 'T00:00Z'); need(!isNaN(real) && real.toISOString().slice(0, 10) === day, '沒有這一天'); need(day > '2020' && day <= today(), '日期不能填未來');
    need(['cost', 'cap', 'in'].includes(kind), '種類不對'); need(kind === 'cost' ? COSTS.includes(cat) : cat === '', '分類不對'); need(b.who !== null && (crew(splitRule()).includes(+who) && /^[1-3]$/.test(who) || old?.who === who) || b.who !== null && ['', '0'].includes(who) && kind !== 'in', '請選是誰');
    const what = text(b.what ?? '', 40, '項目', kind === 'in' ? 0 : 1), amt = whole(b.amt, 1e8, '金額', 1); need(who !== '0' || amt <= pettyMax(), `從抽屜先付的一筆最多 ${pettyMax()} 元，超過的請改選「店裡的錢」，審核後再付`);
    if (kind === 'cost' && !old) need(!S.docs['settle/' + day.slice(0, 7)], `${+day.slice(5, 7)} 月已經送出結算。收據比較晚拿到的話，把日期改成今天，算進這個月`, 410);
    if (kind === 'cost') openMonth(day.slice(0, 7)); if (old?.kind === 'cost') openMonth(old.day.slice(0, 7));
    if (!b.again) { const t = twin({ id: b.id, kind, amt, day, who }); need(!t, t && `跟 ${md(t.day)} 的「${t.what || '出資'}」金額一樣，是不是記過了？不是同一筆就再按一次送出`, 412); }
    let pic = old?.pic || 0; if (b.img) { S.receipts[b.id] = jpg(b.img, 15e5); pic = now(); }
    const st = who === '0' ? 'post' : both() ? 'ok' : 'new';
    const v = { id: b.id, day, kind, cat, what, amt, who, st, why: '', by: me.name, pic, hist: step(old?.hist || [], (old ? `改成 ${day} ${what} ${amt} 元` : '記帳') + (st === 'ok' ? '，記帳和審核同一人，直接核可' : '')), upd: Math.max(now(), old ? old.upd + 1 : 0), till: old?.till || '' };
    if (old) Object.assign(old, v); else S.book.push(v); log(old ? '修改帳目' : '記帳', `${day} ${what} ${amt} 元`);
    const fid = b.id.slice(4, -8), f = doc('fixed')[fid]; if (b.refix && !old && f) { patch('fixed', { [fid]: { ...f, amt } }); log('改固定支出', `${what} 以後每月 ${amt} 元`); }
    if (b.fixed && kind === 'cost' && !old) { patch('fixed', { [uid().slice(0, 8)]: { cat, what, amt, day: +day.slice(8), from: addMonth(day.slice(0, 7), 1) } }); log('新增固定支出', `每月 ${+day.slice(8)} 日 ${what} ${amt} 元`); }
  }

  const open = {
    'GET me': () => ({ me: me && { ...me, duty: Object.keys(DUTY).filter((k) => duties()[k] === me.id), rec: dutyOk('book'), newpw: S.newpw[me.id] ? 1 : 0 }, fresh: !me && !S.users.length }),
    'POST setup'(b) { limit(['setup', 10]); need(b.code === opt.code && opt.code, '開店碼不對', 403); need(!S.users.length, '已經有老闆帳號了', 409); return signIn(makeUser(text(b.name, 20, '帳號', 1), 'owner', b.pw)); },
    'POST login'(b) { const name = text(b.name, 20, '名字', 1), k = 'login:' + name; limit([k, 8]); const u = S.users.find((x) => x.name === name); need(u && !u.off && u.pw === b.pw, '帳號或密碼不對', 403); clear(k); return signIn(u); },
    'GET shopweb': () => ({ set: webSet(), menu: menu().filter((m) => !m.off).map(({ id, n, c, p }) => ({ id, n, c, p })), photos: doc('photos') }),
    'GET weborder': (b, q) => weborder(b, q, true), 'POST weborder': (b) => weborder(b),
    'GET partner': () => partner(), 'POST partner'(b) {
      limit(['partner', 200]); const d = doc('partner'), s = b.v; need(isObj(s) && Object.keys(s).length > 0 && Object.keys(s).length <= 300, '資料格式不對');
      for (const [k, v] of Object.entries(s)) { need(/^[A-Za-z]\w{0,9}$/.test(k), '資料格式不對'); need(typeof v === 'number' && v >= 0 && v < 1e9 || typeof v === 'string' && v.length <= 8, '數字太大或名字太長'); }
      need(b.base === (d.n || 0), '別人剛剛存過', 409); S.docs.partner = { n: (d.n || 0) + 1, t: now(), s }; return partner(); },
  };
  const partner = () => { const d = doc('partner'); return { n: d.n || 0, t: d.t || 0, v: d.s ?? null }; };
  const menu = () => [...S.menu].sort((a, b) => a.s - b.s || (a.id < b.id ? -1 : 1));
  const any = {
    'POST logout'() { delete S.sess[tok]; token = ''; },
    'POST password': (b) => password_(b),
    'POST lock'() { S.sess[tok].boss = 0; },
    'POST unlock'(b) { const k = 'unlock:' + me.id; limit([k, 8]); const u = find(S.users, me.id); need(u.role === 'owner' && u.pw === b.pw, '密碼不對', 403); clear(k); S.sess[tok].boss = now() + BACK; },
    'GET sync'(b, q) {
      const d = theDay(q.get('day')), since = (parseInt(q.get('since')) || 0) - 5000, from = shift(today(), -7);
      return { now: now(), orders: S.orders.filter((o) => o.day === d && o.upd > since).map(orderOut), menu: menu(), closing: { ...doc('closing/' + d), out: pettyOut(d), spent: spent(d), petty: pettyMax(), owe: oweReceipt(), ...lastClose(d) }, photos: doc('photos'),
        web: S.web.filter((w) => w.day === today() || ['new', 'ok'].includes(w.state) && w.day >= from).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.no - b.no).map((w) => ({ ...w, served: S.served[w.id] ?? null })), webset: webSet(), todos: boss() ? todoList() : [] };
    },
    'POST tableorder': (b) => weborder(b, null, false, true),
    'POST order'(b) {
      need(isId(b.id), '訂單編號格式不對');
      const items = cartItems(b.items), sub = sum(items, (i) => i.p * i.q), disc = whole(b.disc, sub, '折扣'), total = sub - disc;
      need(WAYS.includes(b.way), '付款方式不對'); need(['內用', '外帶'].includes(b.kind), '內用外帶不對');
      const got = b.way === 'cash' ? whole(b.got, 1e9, '收到的錢', total) : total, note = text(b.note ?? '', 60, '備註'), tmp = text(b.tmp ?? '', 8, '暫號');
      const age = Number.isFinite(b.age) ? Math.min(Math.max(Math.trunc(b.age), 0), 14 * DAY) : 0, t = now() - age, day = dayOf(t);
      if (!find(S.orders, b.id)) {
        const web = [...new Set([].concat(b.web ?? []).slice(0, 50).filter(isId))].map((w) => find(S.web, w)).filter(Boolean);
        const rest = web.length && b.rest?.length ? cartItems(b.rest).map((x, k) => ({ ...x, i: isId(b.rest[k].i) ? b.rest[k].i : '' })) : null;
        if (!b.again) for (const w of web) { const p = S.paid.filter((x) => x.web === w.id).map((x) => find(S.orders, x.ord)).find((o) => o && !o.void); need(w.state !== 'done', `${w.pick} 號桌已經結過了${p ? `（${p.no} 號）` : ''}`, 409); need(w.state !== 'no', `${w.pick} 號桌的這張單已經取消了`, 409); }
        S.orders.push({ id: b.id, day, no: Math.max(0, ...S.orders.filter((o) => o.day === day).map((o) => o.no)) + 1, tmp, t, items, disc, total, way: b.way, got, kind: b.kind, note, void: '', by: me.name, vby: '', upd: now() });
        for (const w of web) { w.state = 'done'; S.paid.push({ ord: b.id, web: w.id }); }
        if (rest && !find(S.web, b.id + '-r')) { webNew(b.id + '-r', web[0].pick, rest, '分開付，剩下的', 'ok'); S.served[b.id + '-r'] = now(); }
      }
      return { order: orderOut(find(S.orders, b.id)) };
    },
    'POST void'(b) {
      need(isId(b.id), '訂單編號格式不對'); const why = text(b.why, 20, '作廢原因'), o = find(S.orders, b.id); need(o, '找不到這張訂單', 404); bossDay(o, '店員只能作廢今天的訂單'); openMonth(o.day.slice(0, 7));
      const left = find(S.web, o.id + '-r'), mine = S.paid.filter((p) => p.ord === o.id).map((p) => p.web), turn = (a, z) => { for (const w of S.web) if (w.state === a && mine.includes(w.id)) w.state = z; };
      if (why && b.back) { need(!left || left.state !== 'done', '這桌剩下的已經另外結了，不能放回桌上。請直接作廢再重打', 409); turn('done', 'ok'); if (left) left.state = 'no'; }
      if (!why && o.void) { const again = S.paid.filter((p) => mine.includes(p.web) && p.ord !== o.id).map((p) => find(S.orders, p.ord)).find((x) => x && !x.void); need(!again, `這桌已經重新結過了（${again?.no} 號），不能再恢復`, 409); turn('ok', 'done'); if (left?.state === 'no') left.state = 'ok'; }
      Object.assign(o, { void: why, vby: why ? me.name : '', upd: now() }); log(why ? '作廢：' + why : '恢復', `${o.day} ${o.no} 號 ${o.total} 元`); return { order: orderOut(o) };
    },
    'POST way'(b) {
      need(isId(b.id), '訂單編號格式不對'); need(WAYS.includes(b.way), '付款方式不對'); const o = find(S.orders, b.id); need(o, '找不到這張訂單', 404); bossDay(o, '店員只能改今天的訂單'); need(!o.void, '這張已經作廢了', 409); openMonth(o.day.slice(0, 7));
      log(`付款方式 ${o.way} 改成 ${b.way}`, `${o.day} ${o.no} 號 ${o.total} 元`); Object.assign(o, { way: b.way, got: o.total, upd: now() }); return { order: orderOut(o) };
    },
    // 上班月曆：大家都看得到，自己填自己的，負責記帳的老闆可以幫別人補。送出結算的月份不能改
    'GET work'(b, q) {
      const m = q.get('m'); need(isMonth(m), '月份格式不對'); const days = doc('work/' + m);
      return { m, days, people: S.users.filter((u) => !u.off || u.id in days).sort((a, b) => a.role < b.role ? -1 : a.role > b.role ? 1 : a.name < b.name ? -1 : 1).map(({ id, name }) => ({ id, name })), fix: boss() && dutyOk('book'), done: !!S.docs['settle/' + m] };
    },
    'POST work'(b) {
      const { day, h } = b, who = 'who' in b ? b.who : me.id; need(isDay(day), '日期格式不對'); const real = new Date(day + 'T00:00Z'); need(!isNaN(real) && real.toISOString().slice(0, 10) === day, '沒有這一天');
      need(day > '2020' && day <= today(), '還沒到的日子不能先填'); need(typeof h === 'number' && h >= 0 && h <= 24 && Number.isInteger(h * 2), '時數要是 0 到 24，可以填半小時');
      const m = day.slice(0, 7); need(who === me.id || boss() && dutyOk('book'), '只能填自己的時數', 403); openMonth(m); const u = find(S.users, who); need(u, '找不到這個人', 404);
      const mine = { ...doc('work/' + m)[u.id] }, old = mine[day] || 0; delete mine[day]; if (h) mine[day] = h;
      patch('work/' + m, { [u.id]: Object.keys(mine).length ? mine : null }); if (old !== h) log('填上班時數', `${day} ${u.name} ${old} 改成 ${h} 小時`);
    },
    // 店裡的人從抽屜付錢，自己當場記。收據照片可以事後補，補了審核的人才能按看過
    'POST spend'(b) {
      if ('snap' in b) {
        const r = find(S.book, b.snap); need(r && r.kind !== 'in' && ['new', 'post', 'ok', 'paid'].includes(r.st) && !r.pic, '這筆不用補照片，可能已經有人補了', 409); need(canSnap(r), '只能補自己記的那幾筆', 403);
        S.receipts[r.id] = jpg(b.img, 15e5); Object.assign(r, { pic: now(), hist: step(r.hist, '補收據照片'), upd: Math.max(now(), r.upd + 1) }); log('補收據照片', `${r.day} ${r.what} ${r.amt} 元`); return;
      }
      if ('del' in b) {
        const r = find(S.book, b.del); need(r && r.who === '0' && r.st === 'post' && r.day === today() && r.by === me.name, '只能刪自己今天記的、審核的人還沒看過的', 409);
        Object.assign(r, { st: 'del', hist: step(r.hist, '刪掉'), upd: Math.max(now(), r.upd + 1) }); log('帳務刪掉', `${r.day} ${r.what} ${r.amt} 元`); return;
      }
      saveBook({ ...Object.fromEntries(['id', 'cat', 'what', 'amt', 'img', 'again'].filter((k) => k in b).map((k) => [k, b[k]])), kind: 'cost', who: '0', day: today() });
    },
    'POST closing'(b) {
      const k = 'closing/' + theDay(b.day), v = { ...money(b, ['float', 'count', 'take', 'keep']), by: me.name };
      if (b.fill) {
        const old = doc(k); if (old.fill) return; const { short } = lastClose(k.slice(8)); need(short && old.count == null, '找零錢已經夠了，不用補', 409);
        patch(k, { fill: short, filler: me.name }); log('補找零錢', `${k.slice(8)} 補 ${short} 元`); return;
      }
      if ('take' in v) v.taker = text(b.taker ?? '', 20, '誰收走的', v.take ? 1 : 0) || null;
      const c = { ...doc(k), ...v };
      if (c.take != null) { need(c.count != null, '先送出實際點到多少，再記收走多少'); need(c.take <= c.count, '收走的比抽屜裡的還多'); }
      patch(k, v);
      if ('take' in v) log('收走現金', `${k.slice(8)} ${v.taker || '沒收走'} ${v.take || 0} 元，抽屜留 ${(c.count || 0) - (v.take || 0)} 元`);
    },
    'POST soldout'(b) { need(isId(b.id), '品項不對'); const m = find(S.menu, b.id); if (m) m.off = b.off ? 1 : 0; },
    'POST webstate'(b) {
      const to = b.state; need(['ok', 'no', 'served', 'wait'].includes(to), '狀態不對'); const o = find(S.web, b.id); need(o, '找不到這張線上訂單', 404);
      if (to === 'served') { S.served[o.id] = now(); return; } if (to === 'wait') { delete S.served[o.id]; return; }
      need((b.from === 'no' ? ['new', 'ok', 'no'] : ['new', 'ok']).includes(o.state) && (b.from ?? o.state) === o.state, '這張剛剛有人處理過了', 409);
      const was = o.state, ref = `${o.day} ${o.pick} 號桌 線上 ${o.no} 號 ${o.total} 元`, why = to === 'no' && was === 'ok' && b.why ? text(b.why, 20, '原因', 1) : ''; o.state = to;
      if (to === 'no') log(why ? '取消桌上的單：' + why : '不接線上訂單', ref); else if (was === 'no') log('恢復桌上的單', ref);
    },
    'POST webmove'(b) { const z = whole(b.to, webSet().tables, '桌號', 1); need(typeof b.from === 'string' && b.from !== String(z), '桌號不對'); const l = S.web.filter((w) => w.day === today() && w.pick === b.from && ['new', 'ok'].includes(w.state)); need(l.length, '這桌現在沒有單', 409); for (const w of l) w.pick = String(z); log('換桌', `${b.from} 號桌換到 ${z} 號桌`); },
    'POST webset'(b) { const p = {}; if ('on' in b) p.on = b.on ? 1 : 0; if (Object.keys(b).some((k) => k !== 'on')) { need(boss(), '只有老闆可以改桌數', 403); p.tables = whole(b.tables, 60, '桌數', 1); } patch('web', p); log('線上點餐設定', Object.entries(p).map((x) => x.join('=')).join('、')); },
  };
  const password_ = (b) => { limit(['pw:' + me.id, 8]); const u = find(S.users, me.id); need(b.old === u.pw, '舊密碼不對', 403); u.pw = password(b.pw); delete S.newpw[u.id]; for (const k in S.sess) if (S.sess[k].user === u.id && k !== tok) delete S.sess[k]; };
  const own = {
    'POST photo'(b) { need(isId(b.id) && find(S.menu, b.id), '品項不對'); patch('photos', { [b.id]: jpg(b.img, 6e5) }); },
    'GET month'(b, q) { const m = q.get('m'); need(isMonth(m), '月份格式不對'); return { now: now(), orders: S.orders.filter((o) => o.day.startsWith(m)).map(orderOut), costs: doc('month/' + m), split: splitRule(), hours: workHours(m), book: bookCosts(m), settle: doc('settle/' + m), duty: !!duties().book }; },
    'POST menu'(b) {
      need(isId(b.id), '品項不對'); const m = find(S.menu, b.id); if (b.del) { S.menu = S.menu.filter((x) => x !== m); log('刪除品項', m ? m.n : b.id); return; }
      const v = { n: text(b.n, 30, '品名', 1), c: text(b.c, 12, '分類', 1), p: whole(b.p, 1e6, '價格') }; if (m) Object.assign(m, v); else S.menu.push({ id: b.id, ...v, off: 0, s: now() }); log('改菜單', `${v.n} ${v.p} 元`);
    },
    'POST costs'(b) { need(isMonth(b.m), '月份格式不對'); openMonth(b.m); const p = money(b, COSTS); need(!duties().book || Object.values(p).every((v) => v === null), '成本請到「帳務」記，這裡只能清掉以前填的', 409); patch('month/' + b.m, p); log('改每月成本', b.m); },
    'POST split'(b) { const p = {}; for (const [k, v] of Object.entries(b)) { need(/^(res|pe|pi|pa|fw|fy|[nc][123])$/.test(k), '分潤欄位不對'); if (k[0] === 'n') p[k] = text(v, 8, '名字', k === 'n3' ? 0 : 1); else { need(typeof v === 'number' && v >= 0 && v <= ({ res: 100, pi: 100, pa: 100, fw: 168 }[k] ?? 1e6), '分潤數字不對'); p[k] = v; } } patch('split', p); log('改分潤規則', Object.entries(p).map((x) => x.join('=')).join('、')); },
    'GET users': () => ({ users: S.users.map(({ id, name, role, off }) => ({ id, name, role, off })).sort((a, b) => a.role < b.role ? -1 : a.role > b.role ? 1 : a.name < b.name ? -1 : 1), duty: doc('duty'), petty: pettyMax(), fix: fixFloat(), log: S.log.slice(-50).reverse() }),
    'POST users'(b) {
      if (!b.id) { const name = text(b.name, 20, '名字', 1); need(['owner', 'staff'].includes(b.role), '身分不對'); need(!S.users.some((u) => u.name === name), '這個名字已經有人用', 409); S.newpw[makeUser(name, b.role, b.pw).id] = 1; log('新增帳號', name); return; }
      const u = find(S.users, b.id); need(u, '找不到帳號', 404); need(u.id !== me.id, '不能停用自己，密碼請用「改我的密碼」');
      if ('pw' in b) { u.pw = password(b.pw); S.newpw[u.id] = 1; log('重設密碼', u.name); }
      if ('off' in b) { u.off = b.off ? 1 : 0; log(b.off ? '停用帳號' : '啟用帳號', u.name); if (b.off) patch('duty', Object.fromEntries(Object.entries(doc('duty')).filter(([, v]) => v === u.id).map(([k]) => [k, null]))); }
      for (const k in S.sess) if (S.sess[k].user === u.id) delete S.sess[k];
    },
    'GET backup'() { const J = (r) => ({ ...r, ...(r.items ? { items: JSON.stringify(r.items) } : {}), ...(r.hist ? { hist: JSON.stringify(r.hist) } : {}) }); return { app: 'pos-shop', v: 1, at: new Date(now()).toISOString(), menu: menu(), orders: S.orders.map(J), docs: Object.entries(S.docs).filter(([k]) => k !== 'photos').map(([k, v]) => ({ k, v: JSON.stringify(v) })), book: S.book.map((r) => ({ ...J(r), pic: 0 })) }; },
    'POST restore'(b) {
      need(b.app === 'pos-shop' && b.v === 1, '這不是收銀台的備份檔'); const add = [];
      for (const [k, cols] of Object.entries(TABLES)) { if (k === 'book' && !(k in b)) continue; need(Array.isArray(b[k]), '備份檔不完整'); for (const r of b[k]) { need(isObj(r) && cols.every((c) => c === 'till' || typeof r[c] === 'string' || Number.isInteger(r[c])), '備份檔內容不對'); const x = Object.fromEntries(cols.map((c) => [c, r[c] ?? ''])); try { for (const j of ['items', 'hist', 'v']) if (j in x) x[j] = JSON.parse(x[j]); } catch { throw new Bad(400, '備份檔內容不對'); } add.push([k, x]); } }
      let n = 0; for (const [k, x] of add) { if (k === 'docs') { if (x.k in S.docs) continue; S.docs[x.k] = x.v; } else { if (find(S[k], x.id) || k === 'orders' && S.orders.some((o) => o.day === x.day && o.no === x.no)) continue; S[k].push(x); } n++; }
      log('還原備份', `補上 ${n} 筆`); return { added: n };
    },
    'POST fixed'(b) {
      duty('book'); if ('skip' in b) { const x = fixedDue().find((x) => x.id === b.skip); need(x, '找不到這筆固定支出', 404); patch('fixskip', { [x.id]: 1 }); log('固定支出這個月沒有', `${x.day.slice(0, 7)} ${x.what}`); return; }
      const f = doc('fixed')[b.id]; need(isId(b.id) && f, '找不到這筆固定支出', 404); patch('fixed', { [b.id]: null }); log('停用固定支出', f.what);
    },
    'GET book'(b, q) {
      const m = q.get('m'); need(isMonth(m), '月份格式不對'); const td = todoList(), rev = monthRev(m), bare = noReceipt();
      return { items: S.book.filter((r) => r.st !== 'del' && (r.day.startsWith(m) || r.kind !== 'cost' || r.st !== 'paid' || bare.includes(r.id))).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.upd - a.upd).map(bookOut), bare, duty: duties(), users: S.users.filter((u) => u.role === 'owner' && !u.off).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name < b.name ? -1 : 1),
        fixed: Object.entries(doc('fixed')).map(([id, x]) => ({ ...x, id })), due: fixedDue(), petty: pettyMax(), drawer: { float: lastClose(today()).open, ...drawer(today()) }, drift: drift(), gap: cashGap(m), takes: takes(m), ready: toSettle(), calc: monthCalc(m), both: both(), bank: bankInOut(m), settle: settles(), split: splitRule(), lost: workLost(), todo: sum(td, (x) => x[0]), todos: td, late: rev - (S.docs['settle/' + m]?.rev ?? rev) };
    },
    'POST book'(b) { duty('book'); saveBook(b); },
    'POST bookmove'(b) {
      need(typeof b.to === 'string' && Object.hasOwn(MOVES, b.to), '動作不對'); let [who, before, st, act] = MOVES[b.to]; duty(who); const r = find(S.book, b.id); need(r && r.st !== 'del', '找不到這筆帳', 404);
      const petty = r.who === '0'; if (b.to === 'no' && petty) before = ['post', 'paid']; need(!(b.to === 'unpaid' && petty), '這筆已經從抽屜付出去了，有問題請審核的人退回'); need(b.upd === r.upd && before.includes(r.st), '這筆剛剛有人處理過，請看過最新的再按', 409);
      need(b.to !== 'seen' || r.pic, '這筆還沒有收據照片，補了才能按看過', 409);
      if (who === 'audit' && !petty) notMine(r.by); if (r.kind === 'cost' && who !== 'cash') openMonth(r.day.slice(0, 7)); const why = b.to === 'no' ? text(b.why ?? '', 40, '退回原因', 1) : '';
      if (b.to === 'paid') { need(['現金', '轉帳'].includes(b.way) || b.way === '抽屜現金' && r.kind !== 'in', '請選怎麼付的'); act = `${r.kind === 'in' ? '已收到' : '已付'}（${b.way}）`; } if (b.to === 'unpaid' && r.kind === 'in') act = '改回還沒收到';
      Object.assign(r, { till: b.to === 'paid' && b.way === '抽屜現金' ? dayOf(now() - (b.ago ? DAY : 0)) : '', st, why, hist: step(r.hist, act + (why ? '：' + why : '')), upd: Math.max(now(), r.upd + 1) }); log('帳務' + act, `${r.day} ${r.what || '出資'} ${r.amt} 元${why ? '，' + why : ''}`);
    },
    'POST settle'(b) {
      const { m, to } = b; need(isMonth(m), '月份格式不對'); const k = 'settle/' + m; let s = S.docs[k], act;
      if (to === 'send') {
        duty('book'); need(!s, '這個月已經送出結算了', 409); need(m < today().slice(0, 7), '這個月還沒過完，下個月才能結算'); const n = S.book.filter((r) => r.kind === 'cost' && ['new', 'post', 'no'].includes(r.st) && r.day.startsWith(m)).length; const bare = S.book.filter((r) => r.kind === 'cost' && ['post', 'ok', 'paid'].includes(r.st) && !r.pic && r.day.startsWith(m)).length; need(!bare, `還有 ${bare} 筆支出缺收據照片，先補齊才能結算`, 409); need(!n, `還有 ${n} 筆支出沒審核完，先處理完才能結算`, 409);
        const w = fixedDue().filter((x) => x.day.startsWith(m)).map((x) => x.what); need(!w.length, `固定支出還沒處理：${w.join('、')}。先送出，或按「這個月沒有」`, 409); const c = monthCalc(m); need(c.rev || c.net, '這個月沒有營業額也沒有支出'); need(b.net === c.net, '數字剛剛變了，請看過最新的再送出', 409); s = { ...c, st: 'wait', by: me.name }; act = '送出結算';
      } else if (to === 'waive') {
        duty('book'); need(!s, '這個月已經送出結算了', 409); const i = whole(b.i, 1, '人') + 1; patch('waive/' + m, { [i]: b.on === true ? true : null }); log(b.on === true ? '少顧店不扣錢' : '少顧店照扣', `${m} ${splitRule()['n' + i]}`); return;
      } else {
        need(s, '這個月還沒送出結算', 404);
        if (to === 'ok') { const two = both(); duty(two ? 'cash' : 'audit'); need(!two || s.by !== me.name, '自己送出的不能自己核對，要管錢的人來對', 403); notMine(s.by); need(s.st === 'wait', '這個月已經確認過了', 409); need(!two || b.chk === true, '先拿銀行明細和收據對過，全部打勾再確認'); s.st = 'done'; act = two ? '拿銀行明細核對過，確認結算' : '確認結算'; }
        else if (to === 'back') { duty(both() && s.st === 'wait' && dutyOk('cash') ? 'cash' : 'audit'); need(!s.share.some((h) => h.paid), '已經有人拿到錢了，請管錢的人先改回還沒付', 409); act = '退回結算：' + text(b.why ?? '', 40, '退回原因', 1); }
        else if (to === 'paid' || to === 'unpaid') { duty('cash'); need(s.st === 'done', '審核的人還沒確認', 409); const h = s.share[whole(b.i, s.share.length - 1, '人')]; need(!!h.paid === (to === 'unpaid'), '剛剛有人處理過了', 409); if (to === 'paid') h.paid = now(); else delete h.paid; act = `${h.n} ${h.v} 元${to === 'paid' ? '結清' : '改回還沒結清'}`; }
        else throw new Bad(400, '動作不對');
      }
      log(act, m); patch('settlelog', { [m]: [...(doc('settlelog')[m] || []), { t: now(), u: me.name, a: act }] }); if (to === 'back') delete S.docs[k]; else S.docs[k] = { ...s, hist: doc('settlelog')[m] };
    },
    'POST duty'(b) {
      const want = Object.fromEntries(Object.keys(DUTY).map((k) => [k, b[k] ?? ''])), picked = Object.values(want).filter(Boolean); for (const v of picked) need(S.users.some((u) => u.id === v && u.role === 'owner' && !u.off), '只能指派有老闆權限、沒停用的帳號'); need(!want.cash || want.cash !== want.book && want.cash !== want.audit, '管錢的人不能同時記帳或審核，要給另一個人');
      if ('petty' in b) { patch('bookset', { petty: whole(b.petty, 1e5, '零用金上限') }); log('零用金一筆上限', b.petty + ' 元'); } if ('fix' in b) { patch('bookset', { fix: whole(b.fix, 1e5, '開店找零錢') }); log('開店固定找零錢', b.fix + ' 元'); } patch('duty', Object.fromEntries(Object.entries(want).map(([k, v]) => [k, v || null]))); log('指派帳務分工', Object.entries(want).map(([k, v]) => `${DUTY[k]}：${v ? find(S.users, v).name : '還沒指派'}`).join('、'));
    },
    'GET receipt'(b, q) { const r = S.receipts[q.get('id')]; need(r, '找不到收據', 404); return { img: r }; },
  };

  return {
    S, at: (t) => { clock = t; }, free: (v) => { free = v; },
    tokenFor(name) { const u = S.users.find((x) => x.name === name && !x.off); if (!u) return ''; token = null; signIn(u); return token; },
    handle(method, url, body, t) {
      const [name, qs] = url.split('?'), key = method + ' ' + name; tok = t || ''; token = null;
      try {
        if (method === 'POST') need(isObj(body), '資料格式不對'); me = whoami(); let fn = open[key];
        if (!fn) { need(me, '請先登入', 401); fn = any[key] || own[key]; need(fn, '測試店沒有這個功能', 404); need(any[key] || !me.locked, '請再輸入一次密碼', 423); need(any[key] || boss(), '只有老闆可以做這件事', 403); }
        const j = fn(body || {}, new URLSearchParams(qs)) || { ok: 1 }; return { s: 200, j: JSON.parse(JSON.stringify(j)), token };
      } catch (e) { if (e instanceof Bad) return { s: e.s, j: { error: e.message }, token: null }; console.error(e); return { s: 500, j: { error: '出錯了，請再試一次' }, token: null }; }
    },
  };
}
globalThis.DemoShop = { create, empty, dayOf, shift, addMonth };
})();
