"""小店收銀台：登入、訂單、菜單、報表的伺服器端（Flask + SQLite，放 PythonAnywhere）。"""
import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import sqlite3
import time
from datetime import datetime, timedelta, timezone

from flask import Flask, Response, g, redirect, request, send_from_directory, url_for
from werkzeug.exceptions import HTTPException

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('POS_DATA') or os.path.join(HERE, 'data')
DB = os.path.join(DATA, 'pos.db')
BACKUPS = os.path.join(DATA, 'backups')
SETUP_FILE = os.path.join(DATA, 'setup_code.txt')
PHOTOS = os.path.join(DATA, 'photos')
# 走進店面（ian0324.github.io/shop3d/）送來的回報：一筆一個資料夾，裡面是 r.json 和圖
REPORTS = os.path.join(DATA, 'reports')
REPORT_KEY = 'e0960301d9b7e07c827e23829c051a48146924a3d5efc14a0bd5c057f6b50b69'  # 讀回報的鑰匙，這裡只放雜湊
REPORT_MAX = 150_000_000  # 回報的圖全部加起來最多佔這麼多
REPORT_BODY = 6_000_000
REPORT_DAY = 100  # 一天最多收幾筆，免得被人亂灌
REPORT_KEY_FILE = os.path.join(DATA, 'report_key')  # 老闆在「回報」頁自己產生的鑰匙，只存雜湊

TAIPEI = timezone(timedelta(hours=8))
SESSION_DAYS = 30
# 後台看得到營業額，登入最多留 12 小時；收銀畫面（WEB）才留 30 天
BACK_HOURS = 12
KEEP_BACKUPS = 30
ROUNDS = 200_000
# 收銀畫面另外放在這個網站，只有它可以跨網站連過來；那邊登入一律只有店員權限
WEB = os.environ.get('POS_WEB') or 'https://ian0324.github.io'
WAYS = ('cash', 'line', 'card', 'other')
COSTS = ('cogs', 'rent', 'util', 'misc', 'help', 'tax')
STATIC = ('app.js', 'pic.js', 'style.css', 'sw.js', 'manifest.json', 'icon.svg', 'icon-back.svg', 'help.html')
CSP = (
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src https://fonts.gstatic.com; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com; "
    "img-src 'self' data:; manifest-src 'self'; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
)
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, role TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, off INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries(k TEXT NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS menu(id TEXT PRIMARY KEY, n TEXT NOT NULL, c TEXT NOT NULL, p INTEGER NOT NULL, off INTEGER NOT NULL DEFAULT 0, s INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, day TEXT NOT NULL, no INTEGER NOT NULL, tmp TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, items TEXT NOT NULL, disc INTEGER NOT NULL, total INTEGER NOT NULL, way TEXT NOT NULL, got INTEGER NOT NULL, kind TEXT NOT NULL, note TEXT NOT NULL, void TEXT NOT NULL DEFAULT '', by TEXT NOT NULL, vby TEXT NOT NULL DEFAULT '', upd INTEGER NOT NULL, UNIQUE(day,no));
CREATE INDEX IF NOT EXISTS orders_upd ON orders(day,upd);
CREATE TABLE IF NOT EXISTS web(id TEXT PRIMARY KEY, day TEXT NOT NULL, no INTEGER NOT NULL, t INTEGER NOT NULL, name TEXT NOT NULL, tel TEXT NOT NULL, pick TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL, note TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'new', UNIQUE(day,no));
CREATE TABLE IF NOT EXISTS docs(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS log(t INTEGER NOT NULL, user TEXT NOT NULL, act TEXT NOT NULL, ref TEXT NOT NULL);
"""
TABLES = {
    'menu': ('id', 'n', 'c', 'p', 'off', 's'),
    'orders': ('id', 'day', 'no', 'tmp', 't', 'items', 'disc', 'total', 'way', 'got', 'kind', 'note', 'void', 'by', 'vby', 'upd'),
    'docs': ('k', 'v'),
}

app = Flask(__name__, static_folder=None)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024


class Bad(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def need(ok, message, status=400):
    if not ok:
        raise Bad(status, message)


def now_ms():
    return int(time.time() * 1000)


def day_of(ms=None):
    return datetime.fromtimestamp((ms or now_ms()) / 1000, TAIPEI).strftime('%Y-%m-%d')


def reply(data, status=200):
    return Response(json.dumps(data, ensure_ascii=False), status, mimetype='application/json')


def text(v, most, what, least=0):
    need(isinstance(v, str), f'{what}格式不對')
    v = v.strip()
    need(least <= len(v) <= most, f'{what}長度不對')
    return v


def whole(v, most, what, least=0):
    need(type(v) is int and least <= v <= most, f'{what}要是整數，而且不能太大')
    return v


def is_id(v):
    return isinstance(v, str) and re.fullmatch(r'[\w-]{1,64}', v, re.A) is not None


def is_month(v):
    return isinstance(v, str) and re.fullmatch(r'\d{4}-\d\d', v, re.A) is not None


# ---- 資料庫 ----
def connect():
    # 自己控制交易；別人在寫的時候最多等 15 秒
    con = sqlite3.connect(DB, timeout=15, isolation_level=None)
    con.row_factory = sqlite3.Row
    return con


def init():
    os.makedirs(BACKUPS, mode=0o700, exist_ok=True)
    os.makedirs(PHOTOS, exist_ok=True)
    con = connect()
    con.executescript(SCHEMA)
    con.close()
    if not os.path.exists(SETUP_FILE):
        with open(SETUP_FILE, 'w', encoding='utf-8') as f:
            f.write(secrets.token_hex(6))
        os.chmod(SETUP_FILE, 0o600)


def daily_backup(con):
    """每天第一次有人用的時候，自動留一份完整備份，保留最近 30 天。"""
    path = os.path.join(BACKUPS, f'pos-{day_of()}.db')
    if os.path.exists(path):
        return
    tmp = f'{path}.{secrets.token_hex(4)}.tmp'
    out = sqlite3.connect(tmp)
    with out:
        con.backup(out)
    out.close()
    os.replace(tmp, path)
    old = sorted(f for f in os.listdir(BACKUPS) if re.fullmatch(r'pos-\d{4}-\d\d-\d\d\.db', f))
    for f in old[:-KEEP_BACKUPS]:
        os.remove(os.path.join(BACKUPS, f))


def one(sql, *args):
    return g.db.execute(sql, args).fetchone()


def rows(sql, *args):
    return [dict(r) for r in g.db.execute(sql, args)]


def run(sql, *args):
    return g.db.execute(sql, args)


def log(act, ref):
    run('INSERT INTO log VALUES(?,?,?,?)', now_ms(), g.me['name'], act, ref)


def get_doc(k):
    r = one('SELECT v FROM docs WHERE k=?', k)
    return json.loads(r['v']) if r else {}


def patch_doc(k, patch):
    doc = {a: b for a, b in {**get_doc(k), **patch}.items() if b is not None}
    run('INSERT INTO docs VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, json.dumps(doc, ensure_ascii=False))


def order_out(r):
    r = dict(r)
    r['items'] = json.loads(r['items'])
    return r


# ---- 帳號 ----
def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()


def hash_pw(pw, salt):
    return hashlib.pbkdf2_hmac('sha256', pw.encode(), salt.encode(), ROUNDS).hex()


def password(v):
    need(isinstance(v, str) and 5 <= len(v) <= 100, '密碼至少 5 個字')
    return v


def new_hash(pw):
    salt = secrets.token_hex(16)
    return salt, hash_pw(password(pw), salt)


def make_user(name, role, pw):
    uid = secrets.token_hex(8)
    run('INSERT INTO users(id,name,role,salt,hash) VALUES(?,?,?,?,?)', uid, name, role, *new_hash(pw))
    return uid


def from_web():
    return request.headers.get('Origin') == WEB


def session_id():
    """外站用 Authorization 標頭，本站用 cookie；兩種存的編號不同，不能互相冒用。"""
    auth = request.headers.get('Authorization', '')
    web = auth.startswith('Bearer ')
    t = auth[7:] if web else request.cookies.get('pos_s', '')
    if not re.fullmatch(r'[0-9a-f]{64}', t, re.A):
        return None, web
    return sha('web:' + t if web else t), web


def whoami():
    sid, web = session_id()
    if not sid:
        return None
    r = one('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user WHERE s.id=? AND s.exp>? AND u.off=0', sid, now_ms())
    if not r:
        return None
    return {**dict(r), 'role': 'staff'} if web else dict(r)


def signed_in(user):
    t = secrets.token_hex(32)
    run('DELETE FROM sessions WHERE exp<?', now_ms())
    web = from_web()
    run('INSERT INTO sessions VALUES(?,?,?)', sha('web:' + t if web else t), user, now_ms() + (SESSION_DAYS * 86400_000 if web else BACK_HOURS * 3600_000))
    if web:
        return reply({'ok': 1, 'token': t})
    res = reply({'ok': 1})
    res.set_cookie('pos_s', t, path=(request.script_root or '') + '/', max_age=BACK_HOURS * 3600, secure=True, httponly=True, samesite='Strict')
    return res


def limit(*keys):
    now = now_ms()
    run('DELETE FROM tries WHERE t<?', now - 600_000)
    for k, most in keys:
        need(one('SELECT COUNT(*) c FROM tries WHERE k=?', k)['c'] < most, '試太多次了，請 10 分鐘後再試', 429)
    for k, _ in keys:
        run('INSERT INTO tries VALUES(?,?)', k, now)
    # 先存起來，後面密碼錯了也要算一次
    run('COMMIT')
    run('BEGIN IMMEDIATE')


def client_ip():
    return request.headers.get('X-Real-IP') or request.remote_addr or '?'


# ---- 登入前 ----
def api_me(_):
    return reply({'me': g.me, 'fresh': not g.me and not one('SELECT 1 FROM users LIMIT 1')})


def api_setup(b):
    need(not from_web(), '請到後台建立老闆帳號', 403)
    limit(('setup:' + client_ip(), 10))
    with open(SETUP_FILE, encoding='utf-8') as f:
        code = f.read().strip()
    need(code and isinstance(b.get('code'), str) and hmac.compare_digest(sha(code), sha(b['code'].strip())), '開店碼不對', 403)
    need(not one('SELECT 1 FROM users LIMIT 1'), '已經有老闆帳號了', 409)
    uid = make_user(text(b.get('name'), 20, '帳號', 1), 'owner', b.get('pw'))
    return signed_in(uid)


WRONG = '帳號或密碼不對'


def api_login(b):
    name = text(b.get('name'), 20, '名字', 1)
    pw = b.get('pw')
    need(isinstance(pw, str) and len(pw) <= 100, WRONG, 403)
    mine = f'login:{client_ip()}:{name}'
    limit((mine, 8), ('ip:' + client_ip(), 40), ('name:' + name, 60))
    u = one('SELECT * FROM users WHERE name=?', name)
    h = hash_pw(pw, u['salt'] if u else 'x')
    need(u and not u['off'] and hmac.compare_digest(h, u['hash']), WRONG, 403)
    run('DELETE FROM tries WHERE k=?', mine)
    return signed_in(u['id'])


# ---- 客人用手機點餐（不用登入） ----
WEB_KEEP = 30 * 86400_000


def web_set():
    d = get_doc('web')
    return {'on': d.get('on', 0), 'tables': d.get('tables', 8)}


def web_out(r):
    return {**dict(r), 'items': json.loads(r['items'])}


def api_shopweb(_):
    return reply({'set': web_set(), 'menu': rows('SELECT id,n,c,p FROM menu WHERE off=0 ORDER BY s,id'), 'photos': get_doc('photos')})


def api_weborder(b):
    if request.method == 'GET':
        r = one('SELECT no,day,pick,total,items,state FROM web WHERE id=?', request.args.get('id', ''))
        need(r, '找不到這張訂單', 404)
        return reply({'order': web_out(r)})
    # 編號是客人手機產生的亂數，查進度時當鑰匙用，所以要夠長
    need(is_id(b.get('id')) and len(b['id']) >= 32, '訂單編號格式不對')
    old = one('SELECT no,day,pick,total,items,state FROM web WHERE id=?', b['id'])
    if old:
        return reply({'order': web_out(old)})
    st = web_set()
    need(st['on'], '現在沒有開放手機點餐，請直接跟店員點')
    table = whole(b.get('table'), st['tables'], '桌號', 1)
    note = text(b.get('note', ''), 60, '備註')
    want = b.get('items')
    need(isinstance(want, list) and 0 < len(want) <= 30 and all(isinstance(i, dict) and is_id(i.get('id')) for i in want), '還沒選品項')
    items = []
    for i in want:
        m = one('SELECT id,n,p FROM menu WHERE id=? AND off=0', i['id'])
        need(m, '有品項剛賣完，請重新整理再選一次', 409)
        items.append({'i': m['id'], 'n': m['n'], 'p': m['p'], 'q': whole(i.get('q'), 20, '數量', 1)})
    total = sum(i['p'] * i['q'] for i in items)
    need(total == b.get('total'), '價格剛改過，請重新整理再送一次', 409)
    # 店裡的客人共用 Wi-Fi，所以同一個網路的上限放寬，另外管每桌的數量
    limit(('web:' + client_ip(), 40), ('webtable:%d' % table, 10), ('weball', 60))
    day = day_of()
    no = one('SELECT COALESCE(MAX(no),0)+1 n FROM web WHERE day=?', day)['n']
    run("INSERT INTO web VALUES(?,?,?,?,?,?,?,?,?,?,'new')", b['id'], day, no, now_ms(), '', '', str(table), json.dumps(items, ensure_ascii=False), total, note)
    # 備註（和以前外帶單的稱呼、手機）只留 30 天
    run("UPDATE web SET name='',tel='',note='' WHERE t<?", now_ms() - WEB_KEEP)
    return reply({'order': web_out(one('SELECT no,day,pick,total,items,state FROM web WHERE id=?', b['id']))})


# ---- 大家都能用 ----
def boss():
    return g.me['role'] == 'owner'


def the_day(d):
    need(isinstance(d, str) and re.fullmatch(r'\d{4}-\d\d-\d\d', d, re.A), '日期格式不對')
    need(boss() or d == day_of(), '店員只能看今天', 403)
    return d


def api_logout(_):
    run('DELETE FROM sessions WHERE id=?', session_id()[0])
    res = reply({'ok': 1})
    res.delete_cookie('pos_s', path=(request.script_root or '') + '/', secure=True, httponly=True, samesite='Strict')
    return res


def api_password(b):
    limit(('pw:' + g.me['id'], 8))
    u = one('SELECT * FROM users WHERE id=?', g.me['id'])
    need(isinstance(b.get('old'), str) and hmac.compare_digest(hash_pw(b['old'][:100], u['salt']), u['hash']), '舊密碼不對', 403)
    run('UPDATE users SET salt=?,hash=? WHERE id=?', *new_hash(b.get('pw')), u['id'])
    run('DELETE FROM sessions WHERE user=? AND id<>?', u['id'], session_id()[0])


def api_sync(_):
    day = the_day(request.args.get('day'))
    now = now_ms()
    # 往回多抓 5 秒，避免同時寫入時漏掉
    since = (request.args.get('since', 0, type=int) or 0) - 5000
    return reply({
        'now': now,
        'orders': [order_out(r) for r in rows('SELECT * FROM orders WHERE day=? AND upd>?', day, since)],
        'menu': rows('SELECT * FROM menu ORDER BY s,id'),
        'closing': get_doc('closing/' + day),
        'photos': get_doc('photos'),
        'web': [web_out(r) for r in rows('SELECT * FROM web WHERE day=? ORDER BY no', day_of())],
        'webset': web_set(),
    })


def api_order(b):
    need(is_id(b.get('id')), '訂單編號格式不對')
    items = b.get('items')
    need(isinstance(items, list) and 0 < len(items) <= 100 and all(isinstance(i, dict) for i in items), '訂單沒有品項')
    items = [{'n': text(i.get('n'), 30, '品名', 1), 'p': whole(i.get('p'), 10**6, '價格'), 'q': whole(i.get('q'), 999, '數量', 1)} for i in items]
    sub = sum(i['p'] * i['q'] for i in items)
    disc = whole(b.get('disc'), sub, '折扣')
    need(b.get('way') in WAYS, '付款方式不對')
    need(b.get('kind') in ('內用', '外帶'), '內用外帶不對')
    total = sub - disc
    got = whole(b.get('got'), 10**9, '收到的錢', total) if b['way'] == 'cash' else total
    note = text(b.get('note', ''), 60, '備註')
    tmp = text(b.get('tmp', ''), 8, '暫號')
    age = b.get('age')
    age = min(max(int(age), 0), 14 * 86400_000) if type(age) in (int, float) and age == age and abs(age) < 1e15 else 0
    # 用「幾毫秒前結帳的」換算，不管那台機器的時鐘準不準；斷線最多補傳 14 天
    now = now_ms()
    t = now - age
    day = day_of(t)
    # 寫入時整個資料庫是鎖住的，所以兩台同時結帳號碼也不會重複；同一張重送不會變成兩張
    if not one('SELECT 1 FROM orders WHERE id=?', b['id']):
        no = one('SELECT COALESCE(MAX(no),0)+1 n FROM orders WHERE day=?', day)['n']
        run("INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'',?,'',?)", b['id'], day, no, tmp, t, json.dumps(items, ensure_ascii=False), disc, total, b['way'], got, b['kind'], note, g.me['name'], now)
        # 整桌一起結時會有好幾張
        web = b.get('web')
        for w in (web if isinstance(web, list) else [web])[:50]:
            if is_id(w):
                run("UPDATE web SET state='done' WHERE id=?", w)
    return reply({'order': order_out(one('SELECT * FROM orders WHERE id=?', b['id']))})


def api_void(b):
    need(is_id(b.get('id')), '訂單編號格式不對')
    why = text(b.get('why'), 20, '作廢原因')
    o = one('SELECT * FROM orders WHERE id=?', b['id'])
    need(o, '找不到這張訂單', 404)
    need(boss() or o['day'] == day_of(), '店員只能作廢今天的訂單', 403)
    run('UPDATE orders SET void=?,vby=?,upd=? WHERE id=?', why, g.me['name'] if why else '', now_ms(), o['id'])
    log('作廢：' + why if why else '恢復', f"{o['day']} {o['no']} 號 {o['total']} 元")
    return reply({'order': order_out(one('SELECT * FROM orders WHERE id=?', o['id']))})


def money(b, keys):
    return {k: None if b[k] is None else whole(b[k], 10**9, '金額') for k in keys if k in b}


def api_closing(b):
    patch_doc('closing/' + the_day(b.get('day')), money(b, ('float', 'count')))


def api_soldout(b):
    need(is_id(b.get('id')), '品項不對')
    run('UPDATE menu SET off=? WHERE id=?', 1 if b.get('off') else 0, b['id'])


def api_webstate(b):
    """接單或不接；結帳時由 api_order 改成已結帳。"""
    need(b.get('state') in ('ok', 'no'), '狀態不對')
    o = one('SELECT * FROM web WHERE id=?', b.get('id') if is_id(b.get('id')) else '')
    need(o, '找不到這張線上訂單', 404)
    need(o['state'] in ('new', 'ok'), '這張已經處理過了', 409)
    run('UPDATE web SET state=? WHERE id=?', b['state'], o['id'])
    if b['state'] == 'no':
        log('不接線上訂單', f"{o['day']} 線上 {o['no']} 號 {o['total']} 元")


def api_webset(b):
    patch = {}
    if 'on' in b:
        patch['on'] = 1 if b['on'] else 0
    if set(b) - {'on'}:
        need(boss(), '只有老闆可以改桌數', 403)
        patch['tables'] = whole(b.get('tables'), 60, '桌數', 1)
    patch_doc('web', patch)
    log('線上點餐設定', '、'.join(f'{k}={v}' for k, v in patch.items()))


# ---- 只有老闆 ----
def api_photo(b):
    need(is_id(b.get('id')) and one('SELECT 1 FROM menu WHERE id=?', b['id']), '品項不對')
    try:
        raw = base64.b64decode(b.get('img') or '', validate=True)
    except (binascii.Error, TypeError, ValueError):
        raise Bad(400, '照片格式不對')
    need(raw[:3] == b'\xff\xd8\xff' and len(raw) < 600_000, '照片格式不對或太大')
    path = os.path.join(PHOTOS, b['id'] + '.jpg')
    with open(path + '.tmp', 'wb') as f:
        f.write(raw)
    os.replace(path + '.tmp', path)
    patch_doc('photos', {b['id']: now_ms()})


def api_month(_):
    m = request.args.get('m')
    need(is_month(m), '月份格式不對')
    return reply({
        'now': now_ms(),
        'orders': [order_out(r) for r in rows('SELECT * FROM orders WHERE day>=? AND day<=?', m + '-01', m + '-31')],
        'costs': get_doc('month/' + m),
        'split': get_doc('split'),
    })


def api_menu(b):
    need(is_id(b.get('id')), '品項不對')
    if b.get('del'):
        old = one('SELECT n FROM menu WHERE id=?', b['id'])
        run('DELETE FROM menu WHERE id=?', b['id'])
        log('刪除品項', old['n'] if old else b['id'])
        return
    n, c, p = text(b.get('n'), 30, '品名', 1), text(b.get('c'), 12, '分類', 1), whole(b.get('p'), 10**6, '價格')
    run('INSERT INTO menu VALUES(?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET n=excluded.n,c=excluded.c,p=excluded.p', b['id'], n, c, p, now_ms())
    log('改菜單', f'{n} {p} 元')


def api_costs(b):
    need(is_month(b.get('m')), '月份格式不對')
    patch_doc('month/' + b['m'], money(b, COSTS))


def api_split(b):
    patch = {}
    for k, v in b.items():
        need(re.fullmatch(r'lab|res|[ncd][123]', k), '分潤欄位不對')
        if k[0] == 'n':
            patch[k] = text(v, 8, '名字', 1)
        else:
            need(type(v) in (int, float) and 0 <= v <= (100 if k in ('lab', 'res') else 10**6), '分潤數字不對')
            patch[k] = v
    patch_doc('split', patch)


def api_users(b):
    if request.method == 'GET':
        return reply({'users': rows('SELECT id,name,role,off FROM users ORDER BY role,name'), 'log': rows('SELECT * FROM log ORDER BY t DESC LIMIT 50')})
    if not b.get('id'):
        name = text(b.get('name'), 20, '名字', 1)
        need(b.get('role') in ('owner', 'staff'), '身分不對')
        need(not one('SELECT 1 FROM users WHERE name=?', name), '這個名字已經有人用', 409)
        make_user(name, b['role'], b.get('pw'))
        log('新增帳號', name)
        return
    need(is_id(b['id']), '找不到帳號', 404)
    u = one('SELECT * FROM users WHERE id=?', b['id'])
    need(u, '找不到帳號', 404)
    need(u['id'] != g.me['id'], '不能停用自己，密碼請用「改我的密碼」')
    if 'pw' in b:
        run('UPDATE users SET salt=?,hash=? WHERE id=?', *new_hash(b['pw']), u['id'])
        log('重設密碼', u['name'])
    if 'off' in b:
        run('UPDATE users SET off=? WHERE id=?', 1 if b['off'] else 0, u['id'])
        log('停用帳號' if b['off'] else '啟用帳號', u['name'])
    run('DELETE FROM sessions WHERE user=?', u['id'])


def api_backup(_):
    """給人下載的備份，不含帳號和密碼。"""
    out = {'app': 'pos-shop', 'v': 1, 'at': datetime.now(TAIPEI).isoformat()}
    for k in TABLES:
        out[k] = rows(f'SELECT * FROM {k}')
    res = reply(out)
    res.headers['Content-Disposition'] = f'attachment; filename="pos-{day_of()}.json"'
    return res


def api_restore(b):
    """只補上缺少的資料，不會蓋掉現有的。"""
    need(b.get('app') == 'pos-shop' and b.get('v') == 1, '這不是收銀台的備份檔')
    added = 0
    for k, cols in TABLES.items():
        need(isinstance(b.get(k), list), '備份檔不完整')
        for r in b[k]:
            need(isinstance(r, dict) and all(type(r.get(c)) in (str, int) for c in cols), '備份檔內容不對')
            added += run(f"INSERT OR IGNORE INTO {k}({','.join(cols)}) VALUES({','.join('?' * len(cols))})", *(r[c] for c in cols)).rowcount
    log('還原備份', f'補上 {added} 筆')
    return reply({'added': added})


# ---- 合夥試算的共用存檔（不用登入，知道網址就能看和改） ----
def api_partner(b):
    need(not from_web(), '這裡不能存', 403)
    d = get_doc('partner')
    if request.method == 'POST':
        limit(('partner:' + client_ip(), 60), ('partner', 200))
        d = get_doc('partner')
        s = b.get('v')
        need(isinstance(s, dict) and 0 < len(s) <= 200, '資料格式不對')
        for k, v in s.items():
            need(re.fullmatch(r'[A-Za-z]\w{0,9}', k, re.A), '資料格式不對')
            need(type(v) in (int, float) and 0 <= v < 1e9 or isinstance(v, str) and len(v) <= 8, '數字太大或名字太長')
        # 別人在你打開之後存過，先不要蓋掉
        need(b.get('base') == d.get('n', 0), '別人剛剛存過', 409)
        # 留前 20 版，被改壞了可以救回來
        old = ([{'t': d['t'], 's': d['s']}] if d else []) + d.get('old', [])
        d = {'n': d.get('n', 0) + 1, 't': now_ms(), 's': s, 'old': old[:20]}
        patch_doc('partner', d)
    return reply({'n': d.get('n', 0), 't': d.get('t', 0), 'v': d.get('s')})


def report_key():
    """看回報：老闆登入後台，或帶鑰匙。"""
    if g.me and boss():
        return
    keys = [REPORT_KEY]
    if os.path.exists(REPORT_KEY_FILE):
        with open(REPORT_KEY_FILE, encoding='utf-8') as f:
            keys.append(f.read().strip())
    got = sha(request.headers.get('X-Report-Key', ''))
    need(any([hmac.compare_digest(got, k) for k in keys]), '沒有權限', 403)


def api_reportkey(b):
    """產生新鑰匙，舊的那把馬上失效。只有這一次看得到內容。"""
    key = secrets.token_hex(32)
    tmp = REPORT_KEY_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(sha(key))
    os.chmod(tmp, 0o600)
    os.replace(tmp, REPORT_KEY_FILE)
    log('產生回報鑰匙', '')
    return reply({'key': key})


def same_site():
    return request.headers.get('Origin', '').split('://')[-1] == request.host


def report_list():
    """所有回報，舊的在前面。還沒寫完的資料夾（.tmp）不算。"""
    if not os.path.isdir(REPORTS):
        return []
    return sorted(f for f in os.listdir(REPORTS) if is_id(f))


def report_size(rid):
    d = os.path.join(REPORTS, rid)
    return sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))


def api_report(b):
    """POST：送一筆回報。GET：拿鑰匙讀，不帶 id 是清單，帶 id 會連圖一起回。"""
    if request.method == 'GET':
        report_key()
        rid = request.args.get('id')
        if rid is None:
            out = []
            for x in report_list():
                with open(os.path.join(REPORTS, x, 'r.json'), encoding='utf-8') as f:
                    out.append({**json.load(f), 'done': os.path.exists(os.path.join(REPORTS, x, 'done'))})
            return reply({'reports': out})
        need(is_id(rid) and rid in report_list(), '找不到這筆回報', 404)
        d = os.path.join(REPORTS, rid)
        pics = []
        for f in sorted(f for f in os.listdir(d) if f.endswith('.jpg')):
            with open(os.path.join(d, f), 'rb') as h:
                pics.append(base64.b64encode(h.read()).decode())
        with open(os.path.join(d, 'r.json'), encoding='utf-8') as f:
            return reply({'report': json.load(f), 'pics': pics})
    need(from_web() or same_site(), '來源不對', 403)
    note, who = text(b.get('note', ''), 500, '說明'), text(b.get('who', ''), 20, '名字')
    at = b.get('at')
    need(isinstance(at, dict) and len(json.dumps(at)) <= 6000, '資料格式不對')
    pics = b.get('pics')
    need(isinstance(pics, list) and 1 <= len(pics) <= 7, '圖片太多張')
    raws = []
    for p in pics:
        try:
            raws.append(base64.b64decode(p, validate=True))
        except (binascii.Error, TypeError, ValueError):
            raise Bad(400, '圖片格式不對')
        need(raws[-1][:3] == b'\xff\xd8\xff' and len(raws[-1]) < 700_000, '圖片格式不對或太大')
    limit(('report:' + client_ip(), 8), ('reportall', 25))
    need(sum(x.split('-')[0] > str(now_ms() - 86400_000) for x in report_list()) < REPORT_DAY, '今天的回報太多了，請明天再送', 429)
    # 滿了先清已經處理完的舊回報，還是不夠就不收
    used, size = {x: report_size(x) for x in report_list()}, sum(map(len, raws))
    for x in list(used):
        if sum(used.values()) + size <= REPORT_MAX:
            break
        if os.path.exists(os.path.join(REPORTS, x, 'done')):
            shutil.rmtree(os.path.join(REPORTS, x))
            del used[x]
    need(sum(used.values()) + size <= REPORT_MAX, '回報的空間滿了，請跟 ian 說一聲', 507)
    rid = '%d-%s' % (now_ms(), secrets.token_hex(4))
    d = os.path.join(REPORTS, rid)
    os.makedirs(d + '.tmp')
    for i, raw in enumerate(raws):
        with open(os.path.join(d + '.tmp', '%d.jpg' % i), 'wb') as f:
            f.write(raw)
    with open(os.path.join(d + '.tmp', 'r.json'), 'w', encoding='utf-8') as f:
        json.dump({'id': rid, 't': now_ms(), 'who': who, 'note': note, 'at': at, 'pics': len(raws)}, f, ensure_ascii=False)
    os.rename(d + '.tmp', d)
    return reply({'ok': 1, 'id': rid})


def api_reportdone(b):
    """處理完的做記號，空間滿的時候會先清掉。"""
    report_key()
    need(is_id(b.get('id')) and b['id'] in report_list(), '找不到這筆回報', 404)
    with open(os.path.join(REPORTS, b['id'], 'done'), 'w'):
        pass


OPEN = {('GET', 'report'): api_report, ('POST', 'report'): api_report, ('POST', 'reportdone'): api_reportdone, ('GET', 'partner'): api_partner, ('POST', 'partner'): api_partner, ('GET', 'me'): api_me, ('POST', 'setup'): api_setup, ('POST', 'login'): api_login, ('GET', 'shopweb'): api_shopweb, ('GET', 'weborder'): api_weborder, ('POST', 'weborder'): api_weborder}
ANYONE = {
    ('POST', 'logout'): api_logout, ('POST', 'password'): api_password, ('GET', 'sync'): api_sync, ('POST', 'order'): api_order,
    ('POST', 'void'): api_void, ('POST', 'closing'): api_closing, ('POST', 'soldout'): api_soldout,
    ('POST', 'webstate'): api_webstate, ('POST', 'webset'): api_webset,
}
OWNER = {
    ('POST', 'reportkey'): api_reportkey,
    ('GET', 'month'): api_month, ('POST', 'menu'): api_menu, ('POST', 'photo'): api_photo, ('POST', 'costs'): api_costs, ('POST', 'split'): api_split,
    ('GET', 'users'): api_users, ('POST', 'users'): api_users, ('GET', 'backup'): api_backup, ('POST', 'restore'): api_restore,
}


@app.route('/api/<name>', methods=['GET', 'POST', 'OPTIONS'])
def api(name):
    if request.method == 'OPTIONS':
        return Response(status=204)
    key = (request.method, name)
    body = {}
    g.db = connect()
    try:
        if request.method == 'POST':
            # 自訂標頭加上 SameSite=Strict，除了 WEB 以外的網站送不進來
            need(request.headers.get('X-Pos') == '1', '來源不對', 403)
            need(name != 'report' or (request.content_length or 0) < REPORT_BODY, '圖片太大，請少放幾張', 413)
            body = request.get_json(force=True, silent=True)
            need(isinstance(body, dict), '資料格式不對')
            daily_backup(g.db)
        run('BEGIN IMMEDIATE' if request.method == 'POST' else 'BEGIN')
        g.me = whoami()
        if key in OPEN:
            fn = OPEN[key]
        else:
            need(g.me, '請先登入', 401)
            fn = ANYONE.get(key) or OWNER.get(key)
            need(fn, '沒有這個功能', 404)
            need(key in ANYONE or boss(), '只有老闆可以做這件事', 403)
        res = fn(body) or reply({'ok': 1})
        run('COMMIT')
        return res
    except Bad as e:
        return reply({'error': str(e)}, e.status)
    except HTTPException:
        raise
    except Exception:
        app.logger.exception('api %s', name)
        return reply({'error': '伺服器出錯，請再試一次'}, 500)
    finally:
        # 沒 COMMIT 的會自動取消
        g.db.close()


@app.route('/')
def index():
    return send_from_directory(os.path.join(HERE, 'static'), 'index.html')


@app.route('/help')
def help_page():
    return send_from_directory(os.path.join(HERE, 'static'), 'help.html')


@app.route('/partner')
@app.route('/partner.js')
def partner():
    # 合夥人共用的試算，按儲存會存到這裡；GitHub 那份 shop-partner.html 是公開模板，不連這裡
    return send_from_directory(os.path.join(HERE, 'static'), 'partner.js' if request.path.endswith('.js') else 'partner.html')


@app.route('/reports')
@app.route('/reports.js')
def reports():
    # 看回報的頁面。內容要老闆登入才讀得到
    return send_from_directory(os.path.join(HERE, 'static'), 'reports.js' if request.path.endswith('.js') else 'reports.html')


@app.route('/photo/<pid>')
def photo(pid):
    if not is_id(pid):
        return Response('找不到照片', 404, mimetype='text/plain')
    return send_from_directory(PHOTOS, pid + '.jpg')


@app.route('/<name>')
def static_file(name):
    if name not in STATIC:
        return Response('找不到這個頁面', 404, mimetype='text/plain')
    return send_from_directory(os.path.join(HERE, 'static'), name)


@app.before_request
def https_only():
    if request.headers.get('X-Forwarded-Proto') == 'http':
        return redirect(request.url.replace('http://', 'https://', 1), 301)


@app.after_request
def headers(res):
    res.headers['Content-Security-Policy'] = CSP
    res.headers['X-Content-Type-Options'] = 'nosniff'
    res.headers['Referrer-Policy'] = 'no-referrer'
    if request.path.startswith('/api/'):
        res.headers['Vary'] = 'Origin'
        if from_web():
            res.headers['Access-Control-Allow-Origin'] = WEB
            res.headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Pos, Authorization'
            res.headers['Access-Control-Max-Age'] = '600'
    res.headers['Cache-Control'] = 'no-store' if request.path.startswith('/api/') else 'no-cache'
    return res


init()

if __name__ == '__main__':
    app.run(port=int(os.environ.get('PORT', 8787)), threaded=True)
