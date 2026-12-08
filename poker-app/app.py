"""
Local web server for the poker tracker. Standard library only.
Run:  python app.py            (opens http://localhost:8000)
"""
import json
import os
import sys
import threading
import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

import db
import stats

from paths import HANDS_DIR as DEFAULT_HANDS_DIR, INDEX_HTML, DB_PATH
PORT = int(os.environ.get("PORT", "8000"))

_lock = threading.Lock()

# GET /api/* 結果快取：資料庫檔案一有寫入（匯入、標記、備註…）mtime/大小就變，快取整個清空
_cache = {}
_cache_stamp = None
_CACHE_MAX = 300


def _db_stamp():
    try:
        st = os.stat(DB_PATH)
        return (st.st_mtime_ns, st.st_size)
    except OSError:
        return None


def filters_from(qs):
    f = {}
    for k in ("stake", "date_from", "date_to", "position", "hand169", "pot_type", "pf_role", "pf_first", "ip", "players", "saw_flop", "flop_strength", "flop_line", "turn_line", "river_line", "preset", "first_in", "vs3b_pos", "vs_open_pos", "vs4b_pos", "pf_resp", "opp_id", "opp_mode", "hid"):
        v = qs.get(k, [""])[0].strip()
        if v:
            f[k] = v
    return f


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):  # quieter console
        if "/api/" not in (args[0] if args else ""):
            return

    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        key = getattr(self, "_cache_key", None)
        if key is not None and code == 200:
            if len(_cache) >= _CACHE_MAX:
                _cache.clear()
            _cache[key] = body
        self._send_json_bytes(body, code)

    def _send_json_bytes(self, body, code=200):
        self.send_response(code)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _file(self, name, ctype):
        path = INDEX_HTML if name == "index.html" else os.path.join(os.path.dirname(INDEX_HTML), name)
        with open(path, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlparse(self.path)
        qs = parse_qs(u.query)
        path = u.path
        try:
            if path in ("/", "/index.html"):
                return self._file("index.html", "text/html; charset=utf-8")
            if path in ("/drill", "/drill/", "/drill/index.html"):
                return self._file(os.path.join("drill", "index.html"), "text/html; charset=utf-8")
            if not path.startswith("/api/"):
                return self._json({"error": "not found"}, 404)
            global _cache_stamp
            with _lock:
                stamp = _db_stamp()
                if stamp != _cache_stamp:
                    _cache.clear()
                    _cache_stamp = stamp
                key = (path, u.query)
                if stamp is not None and key in _cache:
                    return self._send_json_bytes(_cache[key])
                self._cache_key = key if stamp is not None else None
                con = db.connect()
                try:
                    return self._api(path, qs, con)
                finally:
                    con.close()
                    self._cache_key = None
        except Exception as e:  # surface errors to the UI
            import traceback
            traceback.print_exc()
            return self._json({"error": str(e)}, 500)

    def _api(self, path, qs, con):
        player = qs.get("player", ["Hero"])[0]
        f = filters_from(qs)
        if path == "/api/meta":
            return self._json({**stats.meta(con), "hands_dir": DEFAULT_HANDS_DIR})
        if path == "/api/overall":
            return self._json(stats.overall(con, player, f))
        if path == "/api/positions":
            return self._json(stats.by_position(con, player, f))
        if path == "/api/hands169":
            return self._json(stats.by_hand169(con, player, f))
        if path == "/api/days":
            return self._json(stats.by_day(con, player, f))
        if path == "/api/graph":
            return self._json(stats.graph(con, player, f))
        if path == "/api/hands":
            sort = qs.get("sort", ["played_at"])[0]
            desc = qs.get("desc", ["1"])[0] == "1"
            limit = int(qs.get("limit", ["100"])[0])
            offset = int(qs.get("offset", ["0"])[0])
            return self._json(stats.hand_list(con, player, f, sort, desc, limit, offset))
        if path == "/api/hand":
            hid = qs.get("id", [""])[0]
            d = stats.hand_detail(con, hid)
            return self._json(d or {"error": "no such hand"}, 200 if d else 404)
        if path == "/api/strength":
            return self._json(stats.hand_strength_report(con, player, f))
        if path == "/api/memo":
            return self._json(stats.memo_list(con))
        if path == "/api/leaks":
            return self._json(stats.leaks(con, player))
        if path == "/api/marked":
            return self._json(stats.marked_hands(con, player, f))
        if path == "/api/presets":
            return self._json(stats.presets_summary(con, player, f))
        if path == "/api/position_graph":
            return self._json(stats.position_graph(con, player, f))
        if path == "/api/range":
            return self._json(stats.range_chart(con, player, f, qs.get("pos", [""])[0], qs.get("action", ["open"])[0]))
        if path == "/api/kv":
            return self._json({r["key"]: r["value"] for r in con.execute("SELECT key, value FROM kv")})
        if path == "/api/preflop":
            return self._json(stats.preflop_compare(con, player, f, qs.get("mode", ["open"])[0], qs.get("pos", ["BTN"])[0], qs.get("vpos", ["BB"])[0], qs.get("big", [""])[0]))
        if path == "/api/preflop_charts":
            return self._json(stats.preflop_charts())
        if path == "/api/player_detail":
            return self._json(stats.player_detail(con, qs.get("name", [""])[0]))
        if path == "/api/opponents":
            mh = int(qs.get("min_hands", ["1"])[0])
            nq = qs.get("q", [""])[0]
            # 沒搜尋時 Hero 與對手同一次查詢（Hero 排第一列），比分兩次聚合快一倍
            return self._json(stats.opponents(con, mh, f, nq, with_hero=not nq))
        return self._json({"error": "unknown api"}, 404)

    def do_POST(self):
        _cache.clear()  # 寫入類請求：保險起見清快取
        u = urlparse(self.path)
        n = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(n) if n else b"{}"
        try:
            body = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            body = {}
        if u.path == "/api/kv":
            with _lock:
                con = db.connect()
                try:
                    con.execute("INSERT OR REPLACE INTO kv VALUES (?,?)", (str(body.get("key", "")), json.dumps(body.get("value"), ensure_ascii=False)))
                    con.commit()
                finally:
                    con.close()
            return self._json({"ok": True})
        if u.path == "/api/player":
            with _lock:
                con = db.connect()
                try:
                    return self._json(stats.set_player(con, body.get("name", ""), body.get("alias"), body.get("note"), body.get("color")))
                finally:
                    con.close()
        if u.path == "/api/note":
            with _lock:
                con = db.connect()
                try:
                    return self._json(stats.set_note(con, body.get("hand_id", ""), body.get("star"), body.get("note"), body.get("tag"), body.get("cost_bb")))
                finally:
                    con.close()
        if u.path == "/api/memo":
            with _lock:
                con = db.connect()
                try:
                    if body.get("delete"):
                        return self._json(stats.memo_delete(con, body.get("id")))
                    return self._json(stats.memo_save(con, body.get("id"), body.get("title", ""), body.get("body", "")))
                finally:
                    con.close()
        if u.path == "/api/import":
            folder = (body.get("folder") or DEFAULT_HANDS_DIR).strip().strip('"')
            if not os.path.isdir(folder):
                return self._json({"error": f"資料夾不存在: {folder}"}, 400)
            with _lock:
                con = db.connect()
                try:
                    summary = db.import_folder(con, folder)
                    stats.refresh_bigpot(con)
                finally:
                    con.close()
            return self._json({"folder": folder, **summary})
        return self._json({"error": "unknown api"}, 404)


def auto_import(log=print):
    """Scan the hands folder at startup and import anything new."""
    if not os.path.isdir(DEFAULT_HANDS_DIR):
        log(f"hands folder not found: {DEFAULT_HANDS_DIR}")
        return None
    with _lock:
        con = db.connect()
        try:
            summary = db.import_folder(con, DEFAULT_HANDS_DIR)
            # 大底池決策點表：有新手牌或表是空的就重算
            if summary["new_hands"] or not con.execute("SELECT 1 FROM bigpot_spots LIMIT 1").fetchone():
                stats.refresh_bigpot(con)
        finally:
            con.close()
    log(f"auto-import: {summary['new_hands']} new hands from {summary['files']} files ({summary['skipped']} unchanged)")
    return summary


def prewarm(url):
    """背景先算好對手頁預設請求（手數 ≥30、無篩選），第一次點開直接讀快取。"""
    def _go():
        try:
            import urllib.request
            urllib.request.urlopen(url + "/api/opponents?x=1&min_hands=30&q=", timeout=60).read()
        except Exception:
            pass
    threading.Thread(target=_go, daemon=True).start()


def make_server(port=None):
    """Create the HTTP server; port=None or 0 picks a free port. Returns (server, url)."""
    db.connect().close()  # ensure schema
    server = HTTPServer(("127.0.0.1", port or 0), Handler)
    url = f"http://127.0.0.1:{server.server_address[1]}"
    return server, url


def main():
    server, url = make_server(PORT)
    print(f"Poker tracker running at {url}   (Ctrl+C to stop)")
    print(f"Hands folder: {DEFAULT_HANDS_DIR}")
    print(f"Database:     {DB_PATH}")
    auto_import()
    prewarm(url)
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
