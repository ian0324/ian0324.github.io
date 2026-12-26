"""收銀台 2026-12-26 搬到 https://weiguangatelier.com/pos/ 。這裡只負責轉過去，不再收單。
還原：把 pos_app.before-move.py 換回 pos_app.py 再按 Reload（先把新站的資料搬回來）。"""
import json

NEW = 'https://weiguangatelier.com/pos/'
PAGE = '''<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>微光造物所</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#e3dfd8;color:#251f1c;font:18px/1.6 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;text-align:center;padding:20px}a{color:inherit;font-weight:700}</style></head><body>
<p>收銀台搬到新網址了，正在帶你過去…<br><a id="go" href="NEW">打開收銀台</a></p>
<script>
// 這台還沒傳完的單只存在這個瀏覽器，跟著網址帶到新站，那邊會問過才補進去。這裡的先不刪，當備份
(function(){var to='NEW';try{var b=JSON.parse(localStorage.getItem('pos-box')||'[]');if(b.length)to+='#bring='+encodeURIComponent(JSON.stringify(b));else to+=location.hash}catch(e){}
document.getElementById('go').href=to;
if(navigator.serviceWorker)navigator.serviceWorker.getRegistrations().then(function(l){l.forEach(function(r){r.update()})}).catch(function(){});
location.replace(to)})();
</script></body></html>'''.replace('NEW', NEW)
SW = "addEventListener('install',()=>skipWaiting());addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pos-')).map(x=>caches.delete(x)))).then(()=>registration.unregister())));"


def app(environ, start_response):
    path = environ.get('PATH_INFO', '/')
    q = environ.get('QUERY_STRING', '')
    base = [('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff')]
    if path.startswith('/api/'):
        # 503：還開著的舊畫面會把單留在那台，不會當成已經送出
        body = json.dumps({'error': '收銀台搬到新網址了，請重新整理這一頁'}, ensure_ascii=False).encode()
        start_response('503 Service Unavailable', base + [('Content-Type', 'application/json'), ('Content-Length', str(len(body)))])
        return [body]
    if path in ('', '/'):
        body, kind = PAGE.encode(), 'text/html; charset=utf-8'
    elif path == '/sw.js':
        body, kind = SW.encode(), 'text/javascript; charset=utf-8'
    else:
        start_response('302 Found', base + [('Location', NEW + path.lstrip('/') + ('?' + q if q else ''))])
        return [b'']
    start_response('200 OK', base + [('Content-Type', kind), ('Content-Length', str(len(body)))])
    return [body]
