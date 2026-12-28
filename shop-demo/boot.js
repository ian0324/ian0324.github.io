// 把網頁要連後台的動作接到假伺服器。資料存在這個瀏覽器，別人看不到，也不會送出去
(() => {
const KEY = 'try-db', SAMPLE = 'try-sample', ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { localStorage.setItem(k, v); }, del(k) { try { localStorage.removeItem(k); } catch {} } };
let raw = null, D = null, full = false;
const save = () => { const r = JSON.stringify(D.S); try { ls.set(KEY, r); raw = r; full = false; return true; } catch { return false; } };
const wipe = () => { for (const k of ['me', 'cart', 'menu', 'box', 'webs', 'seen', 'tmp', 'token', 'order-id', 'mine', 'try']) ls.del('try-' + k); };
const fresh = () => D.S.demo === DemoShop.dayOf(Date.now()) && D.S.ver === DemoShop.VER;
function load() {
  const r = ls.get(KEY); if (D && (r === raw || full)) { if (fresh()) return; }
  else if (r) try { D = DemoShop.create(JSON.parse(r)); raw = r; } catch { D = null; }
  if (!D || !fresh()) { D = DemoShop.create(DemoShop.fill(Date.now(), !ls.get(SAMPLE))); full = !save(); return true; } // 第一次來，或過了一天：重新開始。平常空白，選了範例才補假資料到今天
}
const enter = (name) => { load(); wipe(); const t = D.tokenFor(name); ls.set('try-tok', t); if (!full) full = !save(); };
window.DEMO = { sample: () => !!ls.get(SAMPLE), reset(sample) { sample ? ls.set(SAMPLE, '1') : ls.del(SAMPLE); ls.del(KEY); ls.del('try-tok'); ls.del('try-partner'); wipe(); D = raw = null; full = false; load(); }, pic: (id) => { load(); return D.S.receipts[id] || ''; } };
if (load()) wipe(); // 資料重新開始時，舊訂單、購物車也一起清掉
let mem = '';
function api(method, url, body) {
  load(); const a = D.handle(method, url, body, ls.get('try-tok') ?? mem);
  if (a.token != null) { mem = a.token; try { a.token ? ls.set('try-tok', a.token) : ls.del('try-tok'); } catch {} }
  if (method === 'POST' && a.s !== 500 && !full && !save()) { D = null; raw = null; load(); return { s: 507, j: { error: '這個瀏覽器放不下了，請到「換身分」那頁按「全部清空」' } }; }
  return a;
}
const real = window.fetch.bind(window);
window.fetch = async (u, o = {}) => { const m = /(?:^|\/)api\/([^/]+)$/.exec(String(u)); if (!m) return real(u, o); await new Promise((r) => setTimeout(r, 60)); const a = api(o.method || 'GET', m[1], o.body ? JSON.parse(o.body) : null); return new Response(JSON.stringify(a.j), { status: a.s, headers: { 'Content-Type': 'application/json' } }); };
const q = new URLSearchParams(location.search), as = q.get('as'); if (as) { enter(as); history.replaceState(null, '', './' + location.hash); }
// 另一個分頁或旁邊那一格有動作，馬上更新，不用等下一次詢問
let wait = 0; addEventListener('storage', (e) => { if (e.key === KEY) { clearTimeout(wait); wait = setTimeout(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('demo')); }, 150); } });
addEventListener('click', (e) => { const a = e.target.closest?.('a[href="api/backup"]'); if (!a) return; e.preventDefault(); const r = api('GET', 'backup'); if (r.s !== 200) return alert(r.j.error); const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([JSON.stringify(r.j)], { type: 'application/json' })); x.download = '測試店備份.json'; x.click(); }, true);
if (window.top !== window) document.documentElement.classList.add('inbox');
})();
