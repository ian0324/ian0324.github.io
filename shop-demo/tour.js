// 示範「一週接月底」：照順序按真的按鈕，紅框標出現在按哪裡。資料一樣是假的，只在這個瀏覽器
(() => {
const T = $('#tour'), ring = $('#ring'), card = $('#card'), seg = $('#seg'), H8 = 288e5, nf = (n) => Math.round(n).toLocaleString('en-US');
let run = 0, paused = false, skip = false, target = null, date = '', base = null; const log = [];
const raw = (ms) => new Promise((r) => setTimeout(r, ms)), ID = () => crypto.randomUUID();
async function hold(ms, id) { skip = false; for (let t = 0; t < ms || paused; t += 100) { if (id !== run) throw 'stop'; if (skip) break; await raw(100); if (paused) t -= 100; } } // 停一下讓人看字
const doc = (s) => $('#' + s + ' iframe').contentDocument;
async function find(s, q, text, n = 100) {
  for (let i = 0; i < n; i++) {
    let l = []; try { l = [...doc(s).querySelectorAll(q)]; } catch {}
    const e = l.find((x) => x.getClientRects().length && !x.disabled && (!text || x.textContent.includes(text))); if (e) return e; await raw(100);
  }
  throw Error(`找不到 ${q} ${text || ''}`);
}
setInterval(() => {
  const f = target?.isConnected && target.ownerDocument.defaultView?.frameElement; if (!f) return void (ring.hidden = true);
  const a = f.getBoundingClientRect(), b = target.getBoundingClientRect(), x = Math.max(a.left, a.left + b.left - 6), y = Math.max(a.top, a.top + b.top - 6), r = Math.min(a.right, a.left + b.right + 6), z = Math.min(a.bottom, a.top + b.bottom + 6);
  ring.hidden = r - x < 14 || z - y < 14; ring.style.cssText = `left:${x}px;top:${y}px;width:${r - x}px;height:${z - y}px`;
}, 80);
function write(e, v) { const w = e.ownerDocument.defaultView; Object.getOwnPropertyDescriptor((e.tagName === 'SELECT' ? w.HTMLSelectElement : w.HTMLInputElement).prototype, 'value').set.call(e, v); e.dispatchEvent(new w.Event('input', { bubbles: true })); e.dispatchEvent(new w.Event('change', { bubbles: true })); }
const paper = (l) => { const c = Object.assign(document.createElement('canvas'), { width: 480, height: 640 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 480, 640); g.fillStyle = '#222'; g.font = '34px sans-serif'; ['收據（示意）', ...l].forEach((t, i) => g.fillText(t, 60, 120 + i * 90)); return c; };
const img = (...l) => paper(l).toDataURL('image/jpeg', .8).split(',')[1];

/* ---- 日期：這個月 1 號到 7 號，再到下個月 2 號 ---- */
const now = new Date(window.DEMO_REAL() + H8), Y = now.getUTCFullYear(), M = now.getUTCMonth(), when = (m, d, h) => Date.UTC(Y, M + m, d, h) - H8, day = (m, d) => new Date(Date.UTC(Y, M + m, d)).toISOString().slice(0, 10);
const m1 = M + 1, m2 = M === 11 ? 1 : M + 2, last = new Date(Date.UTC(Y, M + 1, 0)).getUTCDate(), MON = day(0, 1).slice(0, 7), WHAT = { 0: ['一人茶席套餐', 300], 4: ['冷泡茶', 130], 6: ['紅烏龍鮮奶茶', 150], 8: ['紅烏龍茶凍', 90], 10: ['洛神磅蛋糕', 120], 1: ['紅烏龍（一壺）', 220] };
let D = 1;
const total = (p) => Object.entries(p).reduce((a, [k, q]) => a + WHAT[k][1] * q, 0);
const put = (table, p, ok = 1, note = '', t) => { const id = ID(); DEMO.api('店員', 'tableorder', { id, table, note, total: total(p), items: Object.entries(p).map(([k, q]) => ({ id: 'm' + k, q })) }, t); if (ok) DEMO.api('店員', 'webstate', { id, state: 'served' }, t); return id; };
const paid = (p, way, t, web) => DEMO.api('店員', 'order', { id: ID(), items: Object.entries(p).map(([k, q]) => ({ n: WHAT[k][0], p: WHAT[k][1], q })), disc: 0, way, got: total(p), kind: '內用', note: '', tmp: '1', ...(web ? { web } : {}) }, t);
const till = (d) => { const s = DEMO.api('B', 'sync?day=' + day(0, d), null, when(0, d, 20)), c = s.closing; return 2000 + s.orders.filter((o) => o.way === 'cash' && !o.void).reduce((a, o) => a + o.total, 0) - c.out; };
const shut = (d, count) => { const t = when(0, d, 20) + 18e5; count ??= till(d); DEMO.api('B', 'closing', { day: day(0, d), float: 2000, count }, t); if (count > 2000) DEMO.api('B', 'closing', { day: day(0, d), take: count - 2000, keep: 2000, taker: 'B' }, t); };
const six = () => { const t = when(0, 6, 15); paid({ 0: 2, 6: 1 }, 'line', t); DEMO.api('店員', 'spend', { id: ID().replaceAll('-', '').slice(0, 16), cat: 'cogs', what: '麵包店貨款', amt: 500, img: img('麵包店貨款', '合計 500 元') }, t); put(5, { 4: 1, 8: 1 }, 1, '', t); };

async function play(from) {
  const id = ++run; paused = false; T.hidden = false; $('[data-t=pause]').textContent = '暫停';
  const ok = () => { if (id !== run) throw 'stop'; };
  const say = (t, who = '') => { const p = $('p', T); p.innerHTML = '<small></small><span></span>'; $('small', p).textContent = [date, who].filter(Boolean).join('　｜　'); $('span', p).textContent = t; };
  const read = (t) => 1900 + t.length * 130;
  const tell = async (t, who, more = 0) => { say(t, who); await hold(read(t) + more, id); };
  const aim = async (s, q, text) => { const e = await find(s, q, text); ok(); e.scrollIntoView({ block: 'center' }); target = e; return e; };
  const look = async (s, q, text, t, who, more) => { await aim(s, q, text); await tell(t, who, more); };
  const press = async (s, q, text, t, who) => { await look(s, q, text, t, who); (await find(s, q, text)).click(); await raw(900); ok(); };
  const quick = async (s, q, text) => { await aim(s, q, text); await hold(1100, id); (await find(s, q, text)).click(); await raw(700); ok(); };
  const fill = async (s, q, v) => { await aim(s, q); await hold(500, id); write(await find(s, q), v); await hold(800, id); };
  const cart = async (s) => { const b = doc(s).querySelector('#open'); if (b?.getClientRects().length) { b.click(); await raw(500); } }; // 窄畫面要先打開帳單
  const sides = async (l, r, lh, rh) => { target = null; show('L', l, lh); show('R', r, rh); await raw(2000); ok(); };
  const go = async (s, h) => { target = null; $('#' + s + ' iframe').contentWindow.location.hash = h; await raw(1000); ok(); };
  const snap = async (s, btn, input, ...lines) => { const b = btn && await find(s, btn), i = doc(s).querySelector(input), w = doc(s).defaultView; if (b) { i.click = () => {}; b.click(); delete i.click; } const t = new w.DataTransfer(), f = await new Promise((r) => paper(lines).toBlob(r, 'image/jpeg', .8)); t.items.add(new w.File([f], 'r.jpg', { type: 'image/jpeg' })); i.files = t.files; i.dispatchEvent(new w.Event('change', { bubbles: true })); await raw(1300); };
  const stage = (n) => { target = null; date = n; $('#say').textContent = `測試店，現在假裝是 ${n}`; };
  // 到第 d 天早上：接著演就留著前面的，跳著看就先補好前面幾天
  const morning = (d, keep) => { D = d; if (keep) DEMO.goto(when(0, d, 11)); else { DEMO.goto(when(0, 1, 11), true); if (d > 1) { DEMO.goto(when(0, d, 11), false, [day(0, 1), day(0, d - 1)]); if (d === 7) { DEMO.put((S) => { delete S.docs['closing/' + day(0, 6)]; S.book = S.book.filter((x) => x.day !== day(0, 6) && x.till !== day(0, 6)); S.orders = S.orders.filter((x) => x.day !== day(0, 6)); S.web = S.web.filter((x) => x.day !== day(0, 6)); }); six(); shut(6, 1400); } } } stage(`${m1}/${d}　第 ${d} 天`); };
  const pop = () => press('R', '#pop [data-ok]', '', '收銀台馬上跳出來，會響一聲。店員按「接單」。', '店員');

  /* ---- 月底共用 ---- */
  const month = () => { // 整個月的資料；兩個人都顧滿 40 小時
    if (!base) {
      if (D < 7 || DEMO.S().docs['settle/' + MON]) DEMO.goto(when(0, 1, 11), true);
      const f = DEMO.S().docs['closing/' + day(0, 7)] ? 8 : 1;
      DEMO.goto(when(1, 2, 10), false, [day(0, f), day(1, 1)]);
      DEMO.put((S) => {
        const u = Object.fromEntries(S.users.map((x) => [x.name, x.id])); for (const k of Object.keys(S.docs)) if (k.startsWith('work/')) for (const n of 'AB') delete S.docs[k][u[n]];
        for (let i = -6; i <= last; i++) { const d = day(0, i), w = new Date(d + 'T00:00Z').getUTCDay(); for (const n of 'AB') if ((n === 'A' ? [0, 2, 3, 5, 6] : [0, 2, 4, 5, 6]).includes(w)) ((S.docs['work/' + d.slice(0, 7)] ??= {})[u[n]] ??= {})[d] = 8; }
      });
      base = JSON.stringify(DEMO.S());
    } else DEMO.goto(when(1, 2, 10), JSON.parse(base));
    D = 99; return DEMO.api('A', 'book?m=' + MON).calc;
  };
  const cost = (what, amt, bare) => { const r = { id: ID().replaceAll('-', '').slice(0, 16), kind: 'cost', cat: 'misc', day: day(0, last), what, amt, who: '', again: 1, ...(bare ? {} : { img: img(what, `合計 ${nf(amt)} 元`) }) }; DEMO.api('A', 'book', r); const x = DEMO.api('B', 'book?m=' + MON).items.find((y) => y.id === r.id); DEMO.api('B', 'bookmove', { id: x.id, upd: x.upd, to: 'paid', way: '轉帳' }); };
  const settled = () => DEMO.S().docs['settle/' + MON];
  const send = async (t) => { for (let i = 0; i < 2 && !settled(); i++) await press('L', '[data-send]', '', i ? '有一類沒有支出，會再問一次是不是漏記。' : t, '老闆 A'); };
  const check = async (full) => {
    await press('R', `[data-month="${MON}"]`, '', full ? '換 B 核對。結算是 A 送的，A 不能自己確認。' : 'B 打開來核對。', '合夥人 B');
    for (let i = 0; i < 3; i++) { await find('R', '.bchk'); const e = [...doc('R').querySelectorAll('[data-chk]')][i]; e.scrollIntoView({ block: 'center' }); target = e.closest('label'); if (full) await tell(['拿銀行明細，對轉出去的每一筆錢。', '再對存進來的錢：收走的現金、LINE Pay、刷卡。', '抽幾張大筆的收據，看金額一不一樣。'][i], '合夥人 B'); else await hold(700, id); if (!e.checked) e.click(); }
    await press('R', '#bchk', '', '三項都打勾，才能按「對過了」。', '合夥人 B');
  };
  const pool = async (s, q) => { const e = [...doc(s).querySelectorAll('#bbody section')].find((x) => x.textContent.includes(q)); if (e) { e.scrollIntoView({ block: 'start' }); doc(s).defaultView.scrollBy(0, -140); target = e; } };
  const share = async (name) => {
    const s = settled(), [a, b] = s.share, p = s.net - s.keep; log.push({ name, net: s.net, keep: s.keep, pool: p, a: a.v, b: b.v, fine: [a.fine, b.fine], lack: [a.lack, b.lack] });
    await raw(500); await pool('R', s.net > 0 ? '淨利' : '要補多少');
    if (s.net > 0) {
      await tell(`淨利 ${nf(s.net)}。先留 20% 在店裡，是 ${nf(s.keep)}。剩下 ${nf(p)} 可以分。`, '怎麼分', 1500);
      await pool('R', '每個人拿多少');
      if (p > 50000) await tell(`5 萬以內，A 拿 45%、B 拿 55%。超過的 ${nf(p - 50000)}，A 拿 40%、B 拿 60%。`, '怎麼分', 2000); else await tell('沒有超過 5 萬，A 拿 45%、B 拿 55%。', '怎麼分');
      for (const [x, y] of [[a, 'B'], [b, 'A']]) if (x.fine) await tell(`${x.n} 這個月少顧 ${x.lack} 小時，一小時 200 元，扣 ${nf(x.fine)} 給 ${y}。`, '怎麼分', 1500);
      await tell(`A 拿 ${nf(a.v)} 元，B 拿 ${nf(b.v)} 元。`, '結果', 2000);
    } else await tell(`賠了 ${nf(-s.net)} 元，兩個人各負擔一半：A ${nf(-a.v)}、B ${nf(-b.v)}。`, '結果', 2500);
  };
  const end = async (name, intro, make, sendText) => { const c = month(); make?.(c); stage(`${m2}/2　月底結算`); await sides('A', 'B', 'book', 'book'); await tell(intro, name); await press('L', `[data-month="${MON}"]`, '', `A 打開 ${m1} 月的結算。`, '老闆 A'); await send(sendText || 'A 按「送出結算」。'); await check(false); await share(name); };

  const RUN = {
    '第 1 天　平常的一天': async (keep) => {
      morning(1, false); await sides('客人', '店員', '', 'close');
      await look('R', '#cfloat', '', '早上開店。找零錢固定 2,000 元，系統自動帶好，不用填。', '店員');
      await go('R', 'order');
      await press('L', '.it .add', '', '客人坐 4 號桌，用自己的手機點一人茶席套餐。', '客人');
      await press('L', '#bar', '', '看一下購物車。', '客人'); await press('L', '#send', '', '按「送出訂單」。', '客人'); await pop();
      await go('R', 'web'); await press('R', '.make [data-sv]', '', '餐點送到桌上，按「送好了」。', '店員');
      await press('R', '[data-tb="4"]', '', '吃完要結帳，點 4 號桌。', '店員'); await quick('R', '[data-w=pay]'); await cart('R');
      await press('R', '[data-got="500"]', '', '客人付現 500 元，按一下，找多少它會算。', '店員');
      await look('R', '#chg', '', `要找 ${doc('R').querySelector('#chg').textContent}。`, '店員'); await quick('R', '#pay');
      await look('R', '#cart .done', '', '結帳完成，算進今天的營業額。', '店員');
      DEMO.goto(when(0, 1, 20)); await sides('A', 'B', 'work', 'close');
      await press('R', '#cok', '', '晚上關店點鈔。數起來跟系統算的一樣，按「剛好」就好。', '合夥人 B');
      await press('R', '#tok', '', '抽屜留 2,000 元，多的 B 收走，記下來。', '合夥人 B'); await go('R', 'work');
      await press('L', '[data-wh="8"]', '', '兩個人各自填今天顧店幾小時，互相看得到。', '老闆 A'); await quick('R', '[data-wh="8"]');
      await look('R', '#wks', '', '月底會照這個算時數。', '兩個人');
    },
    '第 2 天　同桌分開付': async (keep) => {
      morning(2, keep); put(2, { 0: 1, 6: 1 }); await sides('客人', '店員', '', 'web');
      await press('R', '[data-tb="2"]', '', '2 號桌兩個人，要分開付。', '店員'); await quick('R', '[data-w=pay]'); await cart('R');
      await press('R', '[data-m="m6"]', '', '第一個人只付茶席套餐，先把鮮奶茶按 − 拿掉。', '店員'); await cart('R');
      await press('R', '#cart [data-way=line]', '', '他用 LINE Pay。先用業者的 QR code 收好，再選 LINE Pay。', '店員');
      await press('R', '#pay', '', '按「結帳」。', '店員'); await cart('R');
      await press('R', '[data-rest="1"]', '', '系統問少收的怎麼辦，選「留在桌上，等等再收」。', '店員'); await raw(800); await go('R', 'web');
      await press('R', '[data-tb="2"]', '', '桌上還剩 150 元。第二個人來付。', '店員'); await quick('R', '[data-w=pay]'); await cart('R');
      await press('R', '#pay', '', '付現剛好，直接按「結帳」。這桌就清空了。', '店員'); await raw(800);
      shut(2);
    },
    '第 3 天　換桌、併桌、點錯': async (keep) => {
      morning(3, keep); put(3, { 1: 1 }); put(3, { 10: 1 }, 0); put(6, { 4: 2 }); await sides('客人', '店員', '', 'web');
      await press('R', '[data-tb="3"]', '', '3 號桌有一張點錯了，要取消。', '店員');
      await press('R', '.bill h4:last-of-type [data-ask]', '', '在點錯的那張按「取消這張」。', '店員'); await press('R', '[data-kill="記錯了"]', '', '選原因「記錯了」。這張就不算錢，紀錄還會留著。', '店員');
      await press('R', '[data-move]', '', '客人想換位子，按「換桌」。', '店員'); await press('R', '[data-to="5"]', '', '換到 5 號空桌，點過的東西一起過去。', '店員');
      await press('R', '[data-move]', '', '他們又想跟 6 號桌的朋友一起坐。', '店員'); await press('R', '[data-to="6"]', '', '選有人的 6 號桌，兩桌就併在一起。', '店員');
      await look('R', '.wt', '', '6 號桌現在一起算 480 元。', '店員'); await quick('R', '[data-w=pay]'); await cart('R'); await quick('R', '#pay'); await raw(800);
      await go('R', 'today'); await press('R', '[data-chg]', '', '剛才其實是刷卡，按成現金了。到「今天的單」按「改付款方式」。', '店員'); await press('R', '#olist [data-way=card]', '', '改成刷卡就好，不用重打。', '店員');
      await press('R', '#olist [data-void]', '', '如果整桌都結錯，按「作廢」。', '店員'); await press('R', '#olist [data-put]', '', '選「放回桌上重結」，那桌就回到還沒結帳。', '店員');
      await go('R', 'web'); await press('R', '[data-tb="6"]', '', '6 號桌回來了，重新結一次。', '店員'); await quick('R', '[data-w=pay]'); await cart('R'); await quick('R', '#cart [data-way=card]'); await quick('R', '#pay'); await raw(800);
      shut(3);
    },
    '第 4 天　點酒、過敏、不接單': async (keep) => {
      morning(4, keep); await sides('客人', '店員', '', 'order');
      await look('L', '.ask', '', '酒類客人手機看得到，但不能自己點，要跟店員說。', '客人');
      await press('R', '.tile', '梅酒蘇打', '店員先確認客人滿 18 歲，再幫他點梅酒蘇打。', '店員'); await cart('R');
      await look('R', '#cart .bwhy', '', '系統也會用紅字提醒要確認年齡。', '店員'); await quick('R', '[data-table="4"]');
      await press('R', '#pay', '', '記到 4 號桌，吃完一起結。', '店員'); await go('R', 'web');
      { const d = ID(); DEMO.api('', 'weborder', { id: d, table: 7, note: '對花生過敏', total: 120, items: [{ id: 'm10', q: 1 }] }); }
      await quick('R', '[data-tb=""]').catch((e) => { if (e === 'stop') throw e; });
      await look('R', '.w.new .nt', '', '7 號桌用手機點，備註寫「對花生過敏」，會用紅字顯示。', '店員');
      await press('R', '.w.new [data-w=no]', '', '今天的蛋糕有花生，不能給他吃。按「不接」，再去跟客人說。', '店員');
      await press('R', '[data-tb="4"]', '', '4 號桌喝完了，一樣整桌結帳。', '店員'); await quick('R', '[data-w=pay]'); await cart('R'); await quick('R', '#pay'); await raw(800);
      shut(4);
    },
    '第 5 天　付錢、收據、退回': async (keep) => {
      morning(5, keep); paid({ 0: 2 }, 'cash', when(0, 5, 10)); await sides('A', '店員', 'book', 'spend');
      await look('R', '#pf', '', '冰塊用完了，店員拿抽屜的 120 元去買。2,000 元以下自己決定就好。', '店員');
      await fill('R', '#pa', '120'); await fill('R', '#pt', '冰塊 2 包'); await press('R', '#ps', '', '來不及拍收據，先記下來。', '店員');
      await look('R', '#powe', '', '沒照片的會一直列在這裡，月底前一定要補。', '店員'); await aim('R', '[data-psnap]'); await tell('回來後按「補照片」，拍收據。', '店員'); await snap('R', '[data-psnap]', '#psnap', '冰塊 2 包', '合計 120 元');
      await look('R', '#pm', '收據補好了', '收據補好了。', '店員'); await go('L', 'book');
      await press('L', '[data-go=seen]', '', 'A 看收據和金額一樣，按「看過了」。', '老闆 A');
      DEMO.api('店員', 'spend', { id: ID().replaceAll('-', '').slice(0, 16), cat: 'misc', what: '垃圾袋', amt: 1590, img: img('垃圾袋', '合計 159 元') }); await go('L', 'home'); await go('L', 'book');
      await press('L', '[data-ask=no]', '', '這筆垃圾袋記成 1,590，收據是 159。A 按「退回」。', '老闆 A'); await fill('L', '.brej input', '金額多打一個 0'); await press('L', '.brej button', '確定退回', '寫原因，按「確定退回」。', '老闆 A');
      await press('L', '[data-edit]', '', '被退回的，看得到原因。按「修改」。', '老闆 A'); await fill('L', '#ba', '159'); await press('L', '#bs', '', '改成 159，存起來。', '老闆 A');
      { const e = [...doc('L').querySelectorAll('[data-go=seen]')][0]; if (e) await quick('L', '[data-go=seen]'); }
      await sides('A', 'B', 'book', 'book'); await press('L', '#badd', '', '茶葉和鮮奶要 3,200 元，超過 2,000，由 A 來記。', '老闆 A');
      await fill('L', '#ba', '3200'); await fill('L', '#bt', '茶葉和鮮奶'); await fill('L', '#bw', ''); await aim('L', '#bpl'); await tell('廠商的單據拍照附上。', '老闆 A'); await snap('L', '', '#bp', '茶葉和鮮奶', '合計 3,200 元'); await press('L', '#bs', '', 'A 記下來就算核可，錢還沒付出去。', '老闆 A');
      await press('R', '[data-go=paid]', '轉帳付了', '右邊馬上輪到 B。B 轉帳給廠商，按「轉帳付了」。', '合夥人 B'); await tell('記帳和付錢是不同的人，不會一個人說了算。', '兩個人');
      shut(5);
    },
    '第 6 天　點鈔少錢、忘記結帳': async (keep) => {
      morning(6, keep); six(); DEMO.goto(when(0, 6, 20)); await sides('A', 'B', 'book', 'close');
      await look('R', '#cleft', '', '還有一桌沒結帳，點鈔前會先提醒。今天先忘了它。', '合夥人 B');
      await look('R', '#cexp', '', '今天客人都用 LINE Pay，抽屜又付了 500 元貨款，應該剩 1,500。', '合夥人 B');
      await fill('R', '#ccount', '1400'); await press('R', '#cok', '', '實際只點到 1,400，少 100 元。照實填，按「送出」。', '合夥人 B');
      await look('R', '#tdone', '', '抽屜不到 2,000，會寫下次開店要補 600 元。', '合夥人 B'); await go('L', 'home'); await go('L', 'book');
      await pool('L', '關店現金有差'); await tell('少 100 元這件事，A 那邊也看得到。', '老闆 A');
    },
    '第 7 天　補找零錢、補結帳': async (keep) => {
      morning(7, keep); await sides('A', '店員', 'book', 'web');
      await press('R', '#cshort button', '', '一開店就提醒：抽屜要補 600 元。放進去後按「補好了」。', '店員');
      await look('R', '.late', '', '昨天忘了結的 5 號桌，會排在最上面。', '店員');
      await press('R', '.late [data-w=pay]', '', '客人回來付錢了，按「補結帳」。要不到錢就按「沒有收到」。', '店員'); await cart('R'); await quick('R', '#pay'); await raw(800);
      DEMO.goto(when(0, 7, 20)); await sides('A', 'B', 'book', 'close'); await press('L', '[data-go=seen]', '', 'A 把昨天抽屜付的 500 元貨款看過。', '老闆 A');
      const e = till(7); await fill('R', '#ccount', String(e + 50)); await press('R', '#cok', '', '今天多了 50 元。一樣照實填，不用硬湊。', '合夥人 B'); await quick('R', '#tok');
      await tell('一週過完了。後面的日子用範例資料補滿，直接到月底。', '快轉');
    },
    '月底 1　收據沒補齊，送不出去': async () => {
      month(); const r = ID().replaceAll('-', '').slice(0, 16); DEMO.api('店員', 'spend', { id: r, cat: 'misc', what: '燈泡', amt: 260 }, when(0, last, 19)); cost('清潔公司', 1200, 1); stage(`${m2}/2　月底結算`); await sides('A', 'B', 'book', 'book');
      await press('L', `[data-month="${MON}"]`, '', `新的月份開始，A 打開 ${m1} 月的結算。`, '老闆 A');
      await look('L', '.bwhy', '缺收據', '有兩筆沒有收據照片，擋下來，送不出去。', '老闆 A'); await quick('L', '#btabs [data-tab=todo]');
      const fix = async (what, amt, t) => { const b = [...doc('L').querySelectorAll('.bi')].find((x) => x.textContent.includes(what)).querySelector('[data-snap]'); b.scrollIntoView({ block: 'center' }); target = b; await tell(t, '老闆 A'); await snap('L', `[data-snap="${b.dataset.snap}"]`, '#bsnap', what, `合計 ${amt} 元`); };
      await find('L', '[data-snap]'); await fix('清潔公司', '1,200', '回到「要處理」。這筆轉帳已經付了，一樣要補收據。'); await fix('燈泡', '260', '從抽屜付的燈泡，也補拍收據。'); await press('L', '[data-go=seen]', '', '看過了，就可以結算。', '老闆 A');
      await quick('L', '#btabs [data-tab=settle]'); await look('L', '[data-send]', '', '現在「送出結算」可以按了。', '老闆 A');
    },
    '月底 2　可分紅超過 5 萬': async () => { month(); stage(`${m2}/2　月底結算`); await sides('A', 'B', 'book', 'book'); await tell('第一種：這個月生意好。', '超過 5 萬'); await press('L', `[data-month="${MON}"]`, '', `A 打開 ${m1} 月的結算。`, '老闆 A'); await look('L', '#bbody section', '', '營業額扣掉每一筆支出，就是淨利。', '老闆 A'); await send('A 按「送出結算」。這個月就鎖住，不能再改。'); await check(true); await share('超過 5 萬'); for (const i of [0, 1]) await press('R', `[data-set=paid][data-i="${i}"]`, '', i ? '兩個人都給了，這個月就結清。' : 'B 把錢給 A，按「已經給了」。', '合夥人 B'); },
    '月底 3　可分紅 5 萬以內': async () => end('5 萬以內', '第二種：同一個月，但漏水修了一大筆，賺得比較少。', (c) => cost('漏水修理', c.net - 45000)),
    '月底 4　這個月虧損': async () => end('虧損', '第三種：颱風大修，這個月賠錢。', (c) => cost('颱風大修', c.net + 12000)),
    '月底 5　有人少顧店': async () => end('少顧店', '第四種：A 有兩天沒來顧店，那幾週都不到 40 小時。', () => DEMO.put((S) => { const u = S.users.find((x) => x.name === 'A').id, w = S.docs['work/' + MON][u]; for (const d of Object.keys(w).filter((d) => +d.slice(8) > 8 && [2, 3].includes(new Date(d + 'T00:00Z').getUTCDay())).sort().slice(0, 2)) delete w[d]; })),
    '還做不到的': async () => { target = null; card.hidden = false; card.textContent = '現在系統還做不到的'; const l = document.createElement('small'); l.textContent = NOT; card.append(l); say('這幾件事還要用人工處理。', '最後'); await hold(14000, id); },
  };
  const names = Object.keys(RUN);
  if (!seg.options.length) seg.innerHTML = names.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  if (from === undefined) return;
  try {
    log.length = 0; if (from < 7 || from === undefined) base = null; card.hidden = true;
    for (let i = from; i < names.length; i++) { seg.value = i; if (window.TOUR_REC || i === from) { target = null; card.hidden = false; card.textContent = names[i].replace('　', '\n'); await hold(2600, id); } card.hidden = true; window.TOUR_AT = names[i]; await RUN[names[i]](i > from); ok(); }
    card.hidden = true; target = null; date = ''; say('示範完了。可以自己按按看，或選一段重看。'); window.TOUR = { done: 1, log };
  } catch (e) { if (e === 'stop') return; console.error(e); target = null; card.hidden = true; if (id === run) say('示範卡住了，按「這段重看」再放一次。', String(e.message || e)); window.TOUR = { err: String(e), at: window.TOUR_AT, log }; }
}
const NOT = '只退一部分的錢（整張單可以作廢，記成「退錢」）\n打烊自動停止手機點餐（要自己按暫停）\n一眼看到銀行戶頭還剩多少（抽屜的現金看得到）\n真的刷卡、LINE Pay 收款，還有電子發票';
play(); run++; T.hidden = true;
window.TOUR_PLAY = play;
$('#play').onclick = () => play(0);
seg.onchange = () => play(+seg.value);
T.onclick = (e) => { const t = e.target.dataset.t; if (t === 'pause') { paused = !paused; e.target.textContent = paused ? '繼續' : '暫停'; } if (t === 'next') skip = true, paused = false, $('[data-t=pause]').textContent = '暫停'; if (t === 'again') play(+seg.value); if (t === 'stop') { run++; paused = false; target = null; T.hidden = card.hidden = true; } };
})();
