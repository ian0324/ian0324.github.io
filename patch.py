p='/home/ian777/pos/pos_app.py';s=open(p,encoding='utf8').read()
for a,b in[("SESSION_DAYS = 30\n","SESSION_DAYS = 30\n# 後台看得到營業額，登入最多留 12 小時；收銀畫面（WEB）才留 30 天\nBACK_HOURS = 12\n"),
("sha('web:' + t if web else t), user, now_ms() + SESSION_DAYS * 86400_000)","sha('web:' + t if web else t), user, now_ms() + (SESSION_DAYS * 86400_000 if web else BACK_HOURS * 3600_000))"),
("max_age=SESSION_DAYS * 86400,","max_age=BACK_HOURS * 3600,"),("'icon.svg', 'help.html')","'icon.svg', 'icon-back.svg', 'help.html')")]:
    assert s.count(a)==1,a
    s=s.replace(a,b)
open(p,'w',encoding='utf8').write(s)
