
import os, io, json, glob, zipfile, shutil
os.environ["POKER_DB"] = "/data/tracker.db"
os.environ["POKER_HANDS"] = "/hands"
os.makedirs("/hands", exist_ok=True)
import db, app, stats
db.auto_backup = lambda *a, **k: None          # 瀏覽器版不做自動備份（會佔兩倍空間）
app.DEFAULT_HANDS_DIR = "/hands"

class H(app.Handler):
    def __init__(self):
        self._out = (500, b'{"error":"no response"}')
    def _send_json_bytes(self, body, code=200):
        self._out = (code, body)

def handle(method, path, body):
    h = H(); h.path = path
    if method == "GET":
        h.do_GET()
    else:
        raw = (body or "{}").encode("utf-8")
        h.headers = {"Content-Length": str(len(raw))}
        h.rfile = io.BytesIO(raw)
        h.do_POST()
    return [h._out[0], h._out[1].decode("utf-8")]

def unpack_zips():
    """/hands 裡的 zip 解開（GG 匯出常是 zip）"""
    n = 0
    for z in glob.glob("/hands/**/*.zip", recursive=True):
        try:
            with zipfile.ZipFile(z) as f:
                for m in f.namelist():
                    if m.lower().endswith(".txt"):
                        dst = os.path.join("/hands", os.path.basename(z) + "_" + os.path.basename(m))
                        with open(dst, "wb") as o: o.write(f.read(m)); n += 1
        except Exception:
            pass
        os.remove(z)
    return n

def clear_hands():
    shutil.rmtree("/hands", ignore_errors=True); os.makedirs("/hands", exist_ok=True)

db.connect().close()
