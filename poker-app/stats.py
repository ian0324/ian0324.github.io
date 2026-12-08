"""Statistics queries (PT4-style) over the SQLite DB."""
import sqlite3

STAT_SQL = """
SELECT
  COUNT(*)                                   AS hands,
  ROUND(SUM(hp.net), 2)                      AS net,
  ROUND(SUM(hp.ev_net), 2)                   AS ev_net,
  ROUND(SUM(hp.net / h.bb) / COUNT(*) * 100, 2) AS bb100,
  ROUND(SUM(hp.net / h.bb), 1)               AS bb_won,
  SUM(hp.vpip)                               AS vpip_n,
  SUM(hp.pfr)                                AS pfr_n,
  SUM(hp.three_bet)                          AS threebet_n,
  SUM(hp.three_bet_opp)                      AS threebet_opp,
  SUM(hp.fold_to_three_bet)                  AS f3b_n,
  SUM(hp.faced_three_bet)                    AS f3b_opp,
  SUM(hp.cbet)                               AS cbet_n,
  SUM(hp.cbet_opp)                           AS cbet_opp,
  SUM(hp.fold_to_cbet)                       AS fcb_n,
  SUM(hp.faced_cbet)                         AS fcb_opp,
  SUM(hp.saw_flop)                           AS saw_flop,
  SUM(hp.saw_showdown)                       AS wtsd_n,
  SUM(hp.won_showdown)                       AS wsd_n,
  SUM(hp.won_sd_money)                       AS wwsf_n,
  SUM(hp.agg_bets + hp.agg_raises)           AS agg_n,
  SUM(hp.agg_calls)                          AS call_n,
  SUM(hp.steal)                              AS steal_n,
  SUM(hp.steal_opp)                          AS steal_opp,
  SUM(hp.walk)                               AS walks,
  SUM(CASE WHEN hp.net > 0 THEN 1 ELSE 0 END) AS won_hands,
  ROUND(SUM(CASE WHEN hp.net > 0 THEN hp.net ELSE 0 END), 2) AS gross_won,
  ROUND(SUM(CASE WHEN hp.net < 0 THEN hp.net ELSE 0 END), 2) AS gross_lost,
  ROUND(MAX(hp.net), 2)                      AS biggest_win,
  ROUND(MIN(hp.net), 2)                      AS biggest_loss,
  SUM(CASE WHEN hp.saw_showdown=1 THEN hp.net ELSE 0 END) AS sd_net,
  SUM(CASE WHEN hp.saw_showdown=0 THEN hp.net ELSE 0 END) AS nsd_net
FROM hand_players hp JOIN hands h ON h.hand_id = hp.hand_id
WHERE hp.name = ? {where}
"""


def pct(n, d):
    return round(100.0 * n / d, 1) if d else None


def finish(row):
    if not row or not row["hands"]:
        return {"hands": 0}
    r = dict(row)
    r["vpip"] = pct(r["vpip_n"], r["hands"])
    r["pfr"] = pct(r["pfr_n"], r["hands"])
    r["threebet"] = pct(r["threebet_n"], r["threebet_opp"])
    r["fold_to_3bet"] = pct(r["f3b_n"], r["f3b_opp"])
    r["cbet"] = pct(r["cbet_n"], r["cbet_opp"])
    r["fold_to_cbet"] = pct(r["fcb_n"], r["fcb_opp"])
    r["wtsd"] = pct(r["wtsd_n"], r["saw_flop"])
    r["wsd"] = pct(r["wsd_n"], r["wtsd_n"])
    r["wwsf"] = pct(r["wwsf_n"], r["saw_flop"])
    r["af"] = round(r["agg_n"] / r["call_n"], 2) if r["call_n"] else None
    r["steal"] = pct(r["steal_n"], r["steal_opp"])
    r["win_rate_hands"] = pct(r["won_hands"], r["hands"])
    r["sd_net"] = round(r["sd_net"] or 0, 2)
    r["nsd_net"] = round(r["nsd_net"] or 0, 2)
    return r


def build_where(f):
    """f: dict with optional date_from, date_to, position, hand169, pot_type, pf_role, pf_first, ip, players, saw_flop."""
    clauses, params = [], []
    if f.get("date_from"):
        clauses.append("AND h.played_at >= ?")
        params.append(f["date_from"] + " 00:00:00")
    if f.get("date_to"):
        clauses.append("AND h.played_at <= ?")
        params.append(f["date_to"] + " 23:59:59")
    if f.get("stake"):
        # 【2026-10-31】級別切換：只取該大盲的手（NL2=0.02、NL5=0.05、NL10=0.10）
        clauses.append("AND ABS(h.bb - ?) < 0.0001")
        params.append(float(f["stake"]))
    if f.get("position"):
        clauses.append("AND hp.position = ?")
        params.append(f["position"])
    if f.get("hand169"):
        vals = [v.strip() for v in f["hand169"].split(",") if v.strip()]
        if len(vals) == 1:
            clauses.append("AND hp.hand169 = ?")
            params.append(vals[0])
        elif vals:
            clauses.append("AND hp.hand169 IN (" + ",".join("?" * len(vals)) + ")")
            params += vals
    if f.get("pot_type"):
        clauses.append("AND hp.pot_type = ?")
        params.append(f["pot_type"])
    if f.get("pf_role"):
        clauses.append("AND hp.pf_role = ?")
        params.append(f["pf_role"])
    if f.get("pf_first") == "4bet":
        # 你翻前有做 4-bet：冷 4-bet，或開池／iso 後被 3-bet 再 4-bet
        clauses.append("AND (hp.pf_first = '4bet' OR (hp.pf_raises >= 2 AND hp.pot_type = '4BP+' AND hp.pf_first IN ('open','iso')))")
    elif f.get("pf_first") == "call3bet":
        # 你面對 3-bet 跟注（開池被 3-bet 跟、或冷跟 3-bet）
        clauses.append("AND hp.pot_type = '3BP' AND hp.pf_role = 'caller'")
    elif f.get("pf_first"):
        clauses.append("AND hp.pf_first = ?")
        params.append(f["pf_first"])
    if f.get("ip") in ("0", "1", 0, 1):
        clauses.append("AND hp.ip = ?")
        params.append(int(f["ip"]))
    if f.get("players") == "hu":
        clauses.append("AND hp.flop_players = 2")
    elif f.get("players") == "multi":
        clauses.append("AND hp.flop_players >= 3")
    if f.get("saw_flop") == "1":
        clauses.append("AND hp.saw_flop = 1")
    if f.get("flop_strength"):
        vals = f["flop_strength"].split(",")
        clauses.append("AND hp.flop_strength IN (" + ",".join("?" * len(vals)) + ")")
        params += vals
    if f.get("flop_line"):
        vals = f["flop_line"].split(",")
        clauses.append("AND hp.flop_line IN (" + ",".join("?" * len(vals)) + ")")
        params += vals
    for col in ("turn_line", "river_line"):
        if f.get(col):
            vals = f[col].split(",")
            clauses.append(f"AND hp.{col} IN (" + ",".join("?" * len(vals)) + ")")
            params += vals
    if f.get("preset") in PRESETS:
        clauses.append("AND " + PRESETS[f["preset"]]["sql"])
    # ---- 翻前策略分頁用的隱藏篩選 ----
    if f.get("first_in") == "1":
        clauses.append("AND hp.pf_faced = 0 AND " + FIRST_IN_SQL)
    if f.get("vs3b_pos"):
        clauses.append("AND hp.faced_three_bet = 1 AND " + VILLAIN3B_POS_SQL + " = ?")
        params.append(f["vs3b_pos"])
    if f.get("vs_open_pos"):
        clauses.append("AND hp.pf_faced = 1 AND hp.pf_first IN ('3bet','call','fold') AND " + OPENER_POS_SQL + " = ? AND " + NO_CALLER_BETWEEN_SQL)
        params.append(f["vs_open_pos"])
    if f.get("vs4b_pos"):
        clauses.append("AND hp.pf_first = '3bet' AND " + OPENER_POS_SQL + " = ? AND " + FOURBET_BY_OPENER_SQL + " AND " + HERO_RESP4_SQL + " IS NOT NULL")
        params.append(f["vs4b_pos"])
    if f.get("opp_id"):
        mode = f.get("opp_mode", "table")
        _M = {"vpip": "v.vpip = 1", "pfr": "v.pfr = 1", "3bet": "v.three_bet = 1", "f3b": "v.faced_three_bet = 1",
              "steal": "v.steal = 1", "cbet": "v.cbet = 1", "fcb": "v.faced_cbet = 1", "wtsd": "v.saw_showdown = 1",
              "shown": "v.cards IS NOT NULL"}
        extra = (" AND " + _M[mode]) if mode in _M else ""
        # 可填匿名 ID 或遊戲名字（別名）；同名字的所有 ID 一起算
        clauses.append("AND EXISTS (SELECT 1 FROM hand_players v WHERE v.hand_id = hp.hand_id AND (v.name = ? OR v.name IN (SELECT name FROM player_notes WHERE alias = ?))" + extra + ")")
        params.append(f["opp_id"].strip()); params.append(f["opp_id"].strip())
    if f.get("hid"):
        # 牌局編號搜尋：可只打後幾碼，大小寫不分
        q = f["hid"].strip().upper().replace("#", "")
        clauses.append("AND UPPER(hp.hand_id) LIKE ?")
        params.append("%" + q + "%")
    if f.get("pf_resp") in ("fold", "call", "4bet"):
        act = {"fold": "folds", "call": "calls", "4bet": "raises"}[f["pf_resp"]]
        clauses.append("AND " + HERO_RESP_SQL + " = ?")
        params.append(act)
    return " ".join(clauses), params


# 翻前第二次加注（= 3-bet）的 ord
THREEBET_ORD_SQL = "(SELECT a2.ord FROM actions a2 WHERE a2.hand_id=hp.hand_id AND a2.street='preflop' AND a2.action='raises' ORDER BY a2.ord LIMIT 1 OFFSET 1)"
# 3-bet 者的位置
VILLAIN3B_POS_SQL = "(SELECT v.position FROM actions a JOIN hand_players v ON v.hand_id=a.hand_id AND v.name=a.name WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.action='raises' ORDER BY a.ord LIMIT 1 OFFSET 1)"
# 被 3-bet 之後 hero 的第一個動作
HERO_RESP_SQL = f"(SELECT a.action FROM actions a WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.name=hp.name AND a.ord > {THREEBET_ORD_SQL} ORDER BY a.ord LIMIT 1)"
# 翻前第一個加注者（開池者）的位置
OPENER_POS_SQL = "(SELECT v.position FROM actions a JOIN hand_players v ON v.hand_id=a.hand_id AND v.name=a.name WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.action='raises' ORDER BY a.ord LIMIT 1)"
# 開池之後、hero 行動之前沒有人跟注（純粹面對一個開池）
NO_CALLER_BETWEEN_SQL = "NOT EXISTS (SELECT 1 FROM actions a WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.action='calls' AND a.name != hp.name AND a.ord < (SELECT MIN(a3.ord) FROM actions a3 WHERE a3.hand_id=hp.hand_id AND a3.street='preflop' AND a3.name=hp.name))"
# 翻前第三次加注（= 4-bet）的 ord，且必須是開池者做的
FOURBET_ORD_SQL = "(SELECT a4.ord FROM actions a4 WHERE a4.hand_id=hp.hand_id AND a4.street='preflop' AND a4.action='raises' ORDER BY a4.ord LIMIT 1 OFFSET 2)"
FOURBET_BY_OPENER_SQL = "(SELECT a4.name FROM actions a4 WHERE a4.hand_id=hp.hand_id AND a4.street='preflop' AND a4.action='raises' ORDER BY a4.ord LIMIT 1 OFFSET 2) = (SELECT a1.name FROM actions a1 WHERE a1.hand_id=hp.hand_id AND a1.street='preflop' AND a1.action='raises' ORDER BY a1.ord LIMIT 1)"
# 被 4-bet 之後 hero 的第一個動作
HERO_RESP4_SQL = f"(SELECT a.action FROM actions a WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.name=hp.name AND a.ord > {FOURBET_ORD_SQL} ORDER BY a.ord LIMIT 1)"
# hero 行動前沒有任何人投錢（真正的首入位）
FIRST_IN_SQL = "NOT EXISTS (SELECT 1 FROM actions a WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.action IN ('calls','raises') AND a.ord < (SELECT MIN(a3.ord) FROM actions a3 WHERE a3.hand_id=hp.hand_id AND a3.street='preflop' AND a3.name=hp.name))"


STRONG = "('set','two_pair','trips','straight','flush','fullhouse+')"
PREMIUM_VS_3BET = "('AA','KK','QQ','JJ','TT','AKs','AKo','AQs','AJs','KQs')"

PRESETS = {
    "caller_oop_high_draw": {
        "title": "1. SRP 跟注者 OOP，翻牌只有高牌或聽牌",
        "desc": "翻前跟注後 OOP 沒中牌，check-call 或 check-fold 都在漏血；要嘛翻前棄，要嘛翻牌 check-raise 拿棄牌率。",
        "sql": "hp.pot_type = 'SRP' AND hp.pf_role = 'caller' AND hp.ip = 0 AND hp.flop_strength IN ('overcards','flush_draw','oesd','gutshot')",
    },
    "call_turn_fold_river": {
        "title": "2. 轉牌跟注後河牌棄牌",
        "desc": "跟了轉牌卻在河牌放棄，是最貴的線路：要嘛轉牌就棄，要嘛河牌跟到底。",
        "sql": "EXISTS (SELECT 1 FROM actions a WHERE a.hand_id = hp.hand_id AND a.name = hp.name AND a.street = 'turn' AND a.action = 'calls') AND hp.fold_street = 'river'",
    },
    "flop_checkraise": {
        "title": "3. 翻牌 check-raise",
        "desc": "實際只虧 $15 但 EV 虧 $25——你 check-raise 之後常是落後方全下，靠運氣補回來。檢查是用什麼牌 check-raise、被 3-bet 後怎麼處理。",
        "sql": "hp.flop_line = 'check-raise'",
    },
    "bb_call_weak_suited": {
        "title": "4. BB 用 Kxs／Qxs／同花隔張跟注開池",
        "desc": "這些牌 OOP 跟注後翻後太難打；改成 3-bet 或棄牌，跟注留給同花連牌與 Axs。",
        "sql": "hp.position = 'BB' AND hp.pf_first = 'call' AND (hp.hand169 LIKE 'K_s' OR hp.hand169 LIKE 'Q_s' OR hp.hand169 IN ('97s','86s','75s','64s','53s','T8s','J9s'))",
    },
    "cbet_called_turn_giveup": {
        "title": "5. 翻牌 C-bet 被跟，轉牌 check 後棄牌",
        "desc": "對手翻牌跟注範圍很寬、轉牌面對第二槍棄 50%；你 check 等於把底池送回去。",
        "sql": "hp.cbet = 1 AND EXISTS (SELECT 1 FROM actions a WHERE a.hand_id = hp.hand_id AND a.name = hp.name AND a.street = 'turn' AND a.action = 'checks') AND hp.fold_street IN ('turn','river')",
    },
    "call_3bet_out_of_range": {
        "title": "6. 面對 3-bet 用 TT／AQ 以下的牌跟注",
        "desc": "池子的 3-bet 範圍是線性的 QQ+/AK；AJs、KQs、中小對子跟注 3-bet 全部虧損。",
        "sql": "hp.faced_three_bet = 1 AND hp.fold_to_three_bet = 0 AND hp.hand169 NOT IN ('AA','KK','QQ','JJ','TT','AKs','AKo','AQs')",
    },
    "call_flop_raise": {
        "title": "7. 翻牌被加注後跟注",
        "desc": "這個池子翻牌加注幾乎不詐唬（攤牌贏 75%）。實際虧 $31、EV 虧 $20，怎麼算都是虧。",
        "sql": "EXISTS (SELECT 1 FROM actions a WHERE a.hand_id = hp.hand_id AND a.name = hp.name AND a.street = 'flop' AND a.action = 'calls' AND EXISTS (SELECT 1 FROM actions b WHERE b.hand_id = a.hand_id AND b.street = 'flop' AND b.action = 'raises' AND b.name != hp.name AND b.ord < a.ord))",
    },
    "turn_allin": {
        "title": "8. 轉牌全下",
        "desc": "轉牌把錢全放進去時平均是落後方（EV −$17）。多半是頂對／超對對上兩對以上，轉牌被加注要更常放手。",
        "sql": "h.allin_street = 'turn'",
    },
    "call_flop_fold_turn": {
        "title": "9. 翻牌跟注後轉牌棄牌",
        "desc": "翻牌浮起來（float）但轉牌就放棄；翻牌跟注前先想好轉牌計畫。",
        "sql": "EXISTS (SELECT 1 FROM actions a WHERE a.hand_id = hp.hand_id AND a.name = hp.name AND a.street = 'flop' AND a.action = 'calls') AND hp.fold_street = 'turn'",
    },
    "bb_call_checkfold": {
        "title": "10. BB 跟注開池後翻牌 check-fold",
        "desc": "防守了大盲卻在翻牌面對 C-bet 全棄。對手 C-bet 62%，這裡要多 check-raise 或用聽牌 check-call。",
        "sql": "hp.position = 'BB' AND hp.pf_first = 'call' AND hp.flop_line = 'check-fold'",
    },
    "btn_suited_junk_bluff": {
        "title": "11. BTN 用同花小連牌／隔張開池，翻後沒中還下注詐唬",
        "desc": "這些牌在 BTN 靠偷盲賺；翻牌被跟後沒中（空氣／高牌／卡順／中弱對）就該 check 放棄，不要當詐唬主力。",
        "sql": "hp.position = 'BTN' AND hp.pf_first IN ('open','iso') AND hp.pot_type = 'SRP' AND hp.saw_flop = 1 AND hp.hand169 LIKE '__s' AND substr(hp.hand169,1,1) NOT IN ('A','K') AND hp.flop_strength IN ('air','overcards','gutshot','weak_pair','mid_pair') AND (hp.flop_line LIKE 'bet%' OR hp.turn_line LIKE 'bet%' OR hp.river_line LIKE 'bet%')",
    },
    "bp_raised": {
        "title": "13. 大底池：3BP/4BP 一對牌被加注卻繼續",
        "desc": "規則 1。3-bet/4-bet 底池拿一對（含超對／AK 頂對）面對加注，建議棄卻跟或再加注的手。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='raised' AND b.rec='fold' AND b.actual!='fold')",
    },
    "bp_bet3bp": {
        "title": "14. 大底池：3BP/4BP 連續兩街被下注沒放",
        "desc": "規則 1。對手翻牌下注、轉牌／河牌再下注，你拿一對還跟。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='bet3bp' AND b.rec='fold' AND b.actual!='fold')",
    },
    "bp_pre5b": {
        "title": "15. 大底池：面對 5-bet 全下用 QQ/AK 跟",
        "desc": "規則 2／3。只有 AA/KK 跟（>150bb 連 KK 都放）。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='pre5b' AND b.rec='fold' AND b.actual!='fold')",
    },
    "bp_river": {
        "title": "16. 大底池：河牌大注用一對／弱兩對跟",
        "desc": "規則 4。對手連續攻擊到河牌下 ≥60% 底池或全下，你用一對或非頂兩對跟。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind IN ('river','turn2') AND b.rec='fold' AND b.actual!='fold')",
    },
    "bp_value": {
        "title": "17. 大底池：一對牌自己下大注／全下",
        "desc": "規則 1 的進攻版。3BP/4BP 或 ≥40bb 底池被過牌讓到你，你拿一對下 ≥60% 底池或全下。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='value' AND b.rec='check' AND b.actual='bet')",
    },
    "bp_srp": {
        "title": "18. SRP 被加注第二次還跟",
        "desc": "SRP 一對牌只跟一次加注；河牌被加注一律棄。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='raised_srp' AND b.rec='fold' AND b.actual!='fold')",
    },
    "bp_passive": {
        "title": "19. 反例：河牌單一下注該跟卻棄",
        "desc": "對手前面都過牌、河牌才下一次注，你拿頂對以上棄掉——這是池子最常詐唬的地方。",
        "sql": "EXISTS (SELECT 1 FROM bigpot_spots b WHERE b.hand_id=hp.hand_id AND b.kind='passive' AND b.rec='call' AND b.actual='fold')",
    },
    "toppair_big_loss": {
        "title": "20. 頂對輸 ≥40bb",
        "desc": "翻牌頂對最後輸掉 40bb 以上的手：頂對小底池是賺的，全部虧損來自這些。",
        "sql": "hp.flop_strength='top_pair' AND hp.net/h.bb <= -40",
    },
    "air_second_barrel": {
        "title": "12. 空氣 C-bet 被跟注後，轉牌再下第二槍",
        "desc": "第一槍對手棄 43% 是賺的；被跟之後的第二槍對手只棄 50% 而且範圍已經變強。空氣被跟就 check。",
        "sql": "hp.cbet = 1 AND hp.flop_strength IN ('air','overcards','gutshot') AND hp.turn_line LIKE 'bet%' AND EXISTS (SELECT 1 FROM actions a WHERE a.hand_id = hp.hand_id AND a.street = 'flop' AND a.name != hp.name AND a.action = 'calls')",
    },
}


def presets_summary(con, player="Hero", filters=None):
    """Hands / net for each preset (ignores the 'preset' key in filters)."""
    base = {k: v for k, v in (filters or {}).items() if k != "preset"}
    out = []
    for key, meta in PRESETS.items():
        w, p = build_where({**base, "preset": key})
        row = con.execute(
            f"""SELECT COUNT(*) AS hands, ROUND(COALESCE(SUM(hp.net),0),2) AS net, ROUND(COALESCE(SUM(hp.ev_net),0),2) AS ev
                FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id WHERE hp.name=? {w}""",
            [player] + p,
        ).fetchone()
        out.append({"key": key, "title": meta["title"], "desc": meta["desc"], "hands": row["hands"], "net": row["net"], "ev": row["ev"]})
    return out


def overall(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    row = con.execute(STAT_SQL.format(where=w), [player] + p).fetchone()
    return finish(row)


def by_position(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    out = []
    for pos in ("UTG", "MP", "CO", "BTN", "SB", "BB"):
        row = con.execute(STAT_SQL.format(where=w + " AND hp.position = ?"), [player] + p + [pos]).fetchone()
        r = finish(row)
        r["position"] = pos
        out.append(r)
    return out


def by_hand169(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT hp.hand169 AS hand, COUNT(*) AS hands, ROUND(SUM(hp.net),2) AS net,
               ROUND(SUM(hp.net/h.bb)/COUNT(*)*100,1) AS bb100,
               ROUND(SUM(COALESCE(hp.ev_net,hp.net)),2) AS ev,
               ROUND(SUM(COALESCE(hp.ev_net,hp.net)/h.bb)/COUNT(*)*100,1) AS ev_bb100,
               SUM(hp.vpip) AS vpip_n, SUM(hp.pfr) AS pfr_n,
               SUM(hp.saw_showdown) AS wtsd_n, SUM(hp.won_showdown) AS wsd_n
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? AND hp.hand169 IS NOT NULL {w}
            GROUP BY hp.hand169""",
        [player] + p,
    ).fetchall()
    out = {}
    for r in rows:
        d = dict(r)
        d["vpip"] = pct(d["vpip_n"], d["hands"])
        d["pfr"] = pct(d["pfr_n"], d["hands"])
        out[d["hand"]] = d
    return out


def by_day(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT substr(h.played_at,1,10) AS day, COUNT(*) AS hands, ROUND(SUM(hp.net),2) AS net,
               ROUND(SUM(hp.net/h.bb)/COUNT(*)*100,1) AS bb100,
               SUM(hp.vpip) AS vpip_n, SUM(hp.pfr) AS pfr_n
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? {w} GROUP BY day ORDER BY day""",
        [player] + p,
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["vpip"] = pct(d["vpip_n"], d["hands"])
        d["pfr"] = pct(d["pfr_n"], d["hands"])
        out.append(d)
    return out


def graph(con, player="Hero", filters=None):
    """Cumulative net / showdown / non-showdown, one point per hand."""
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT h.played_at, hp.net, hp.saw_showdown, h.bb, h.hand_id, hp.ev_net
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? {w} ORDER BY h.played_at, h.hand_id""",
        [player] + p,
    ).fetchall()
    net = sd = nsd = ev = 0.0
    pts = []
    ids = []
    for r in rows:
        net += r["net"]
        ev += r["ev_net"] if r["ev_net"] is not None else r["net"]
        if r["saw_showdown"]:
            sd += r["net"]
        else:
            nsd += r["net"]
        pts.append([round(net, 2), round(sd, 2), round(nsd, 2), round(ev, 2)])
        ids.append(r["hand_id"])
    # thin to <= 3000 points for the browser but keep ids aligned
    if len(pts) > 3000:
        step = len(pts) / 3000.0
        idx = [int(i * step) for i in range(3000)] + [len(pts) - 1]
        pts = [pts[i] for i in idx]
        ids = [ids[i] for i in idx]
    return {"points": pts, "ids": ids, "n": len(rows), "bb": rows[0]["bb"] if rows else 0.05}


def hand_list(con, player="Hero", filters=None, sort="played_at", desc=True, limit=200, offset=0):
    w, p = build_where(filters or {})
    sort_col = {"played_at": "h.played_at", "net": "hp.net", "pot": "h.total_pot", "ev": "(hp.ev_net - hp.net)"}.get(sort, "h.played_at")
    rows = con.execute(
        f"""SELECT h.hand_id, h.played_at, h.table_name, hp.position, hp.cards, hp.hand169,
               hp.net, h.total_pot, h.board, hp.saw_showdown, hp.fold_street, h.n_players,
               hp.vpip, hp.pfr, hp.pot_type, hp.pf_role, hp.ip, hp.flop_strength, hp.flop_line, hp.turn_line, hp.river_line, hp.ev_net, h.bb, h.allin_street,
               (SELECT group_concat(o.position || ':' || o.cards, ' | ') FROM hand_players o
                  WHERE o.hand_id = h.hand_id AND o.name != hp.name AND o.cards IS NOT NULL) AS opp_cards
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? {w}
            ORDER BY {sort_col} {'DESC' if desc else 'ASC'} LIMIT ? OFFSET ?""",
        [player] + p + [limit, offset],
    ).fetchall()
    total = con.execute(
        f"SELECT COUNT(*) FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id WHERE hp.name=? {w}",
        [player] + p,
    ).fetchone()[0]
    out = [dict(r) for r in rows]
    if out:
        ids = [r["hand_id"] for r in out]
        q = ",".join("?" * len(ids))
        acts = con.execute(f"SELECT hand_id, street, name, action, amount, total, all_in FROM actions WHERE hand_id IN ({q}) ORDER BY hand_id, ord", ids).fetchall()
        blinds = {r["hand_id"]: (r["sb"], r["bb"]) for r in con.execute(f"SELECT hand_id, sb, bb FROM hands WHERE hand_id IN ({q})", ids)}
        stars = {r["hand_id"]: (r["star"], r["note"]) for r in con.execute(f"SELECT hand_id, star, note FROM notes WHERE hand_id IN ({q})", ids)}
        by = {}
        for a in acts:
            by.setdefault(a["hand_id"], []).append(a)
        for r in out:
            bb = r.get("bb") or blinds.get(r["hand_id"], (0.02, 0.05))[1]
            sb = blinds.get(r["hand_id"], (0.02, 0.05))[0]
            pot = sb + bb
            line = {"preflop": [], "flop": [], "turn": [], "river": []}
            pots = {}
            cur = "preflop"
            for a in by.get(r["hand_id"], []):
                if a["street"] != cur:
                    pots[cur] = round(pot, 2)
                    cur = a["street"]
                pot += a["amount"] or 0
                if a["name"] == player:
                    code = {"folds": "F", "checks": "X", "calls": "C", "bets": "B", "raises": "R"}[a["action"]]
                    if a["action"] in ("bets", "raises"):
                        code += f"{(a['total'] or a['amount']) / bb:.0f}"
                    if a["all_in"]:
                        code += "!"
                    line[cur].append(code)
            pots[cur] = round(pot, 2)
            r["line"] = {k: " ".join(v) for k, v in line.items()}
            r["pots"] = pots
            r["star"], r["note"] = stars.get(r["hand_id"], (0, ""))
            r["ev_diff"] = round((r.get("ev_net") if r.get("ev_net") is not None else r["net"]) - r["net"], 2)
    return {"rows": out, "total": total}


def hand_detail(con, hand_id):
    h = con.execute("SELECT * FROM hands WHERE hand_id=?", (hand_id,)).fetchone()
    if not h:
        return None
    players = con.execute("SELECT * FROM hand_players WHERE hand_id=? ORDER BY seat", (hand_id,)).fetchall()
    acts = con.execute("SELECT * FROM actions WHERE hand_id=? ORDER BY ord", (hand_id,)).fetchall()
    note = con.execute("SELECT star, note, tag, cost_bb FROM notes WHERE hand_id=?", (hand_id,)).fetchone()
    # opponent HUD stats over the whole database
    names = [p["name"] for p in players if p["name"] != "Hero"]
    hud = {}
    aliases = {}
    if names:
        q = ",".join("?" * len(names))
        for r in con.execute(f"SELECT name, alias, note FROM player_notes WHERE name IN ({q})", names):
            aliases[r["name"]] = {"alias": r["alias"], "note": r["note"]}
        # HUD：有填遊戲名字的玩家，把同名字的所有 ID 合併計算
        for nm in names:
            al = (aliases.get(nm) or {}).get("alias") or ""
            if al:
                r = con.execute(
                    """SELECT COUNT(*) AS hands, SUM(vpip) AS v, SUM(pfr) AS p, SUM(three_bet) AS tb, SUM(three_bet_opp) AS tbo,
                              SUM(fold_to_cbet) AS fc, SUM(faced_cbet) AS fco, SUM(cbet) AS cb, SUM(cbet_opp) AS cbo,
                              COUNT(DISTINCT name) AS n_ids
                       FROM hand_players WHERE name IN (SELECT name FROM player_notes WHERE alias = ?)""", (al,)).fetchone()
            else:
                r = con.execute(
                    """SELECT COUNT(*) AS hands, SUM(vpip) AS v, SUM(pfr) AS p, SUM(three_bet) AS tb, SUM(three_bet_opp) AS tbo,
                              SUM(fold_to_cbet) AS fc, SUM(faced_cbet) AS fco, SUM(cbet) AS cb, SUM(cbet_opp) AS cbo, 1 AS n_ids
                       FROM hand_players WHERE name = ?""", (nm,)).fetchone()
            hud[nm] = {"hands": r["hands"], "vpip": pct(r["v"], r["hands"]), "pfr": pct(r["p"], r["hands"]),
                       "threebet": pct(r["tb"], r["tbo"]), "fold_to_cbet": pct(r["fc"], r["fco"]), "cbet": pct(r["cb"], r["cbo"]), "n_ids": r["n_ids"]}
    # session hands around this one (gap <= 30 min), for the sidebar
    from datetime import datetime, timedelta
    t0 = datetime.strptime(h["played_at"], "%Y-%m-%d %H:%M:%S")
    lo = (t0 - timedelta(hours=12)).strftime("%Y-%m-%d %H:%M:%S")
    hi = (t0 + timedelta(hours=12)).strftime("%Y-%m-%d %H:%M:%S")
    near = con.execute(
        """SELECT h.hand_id, h.played_at, h.hero_net, h.hero_cards, hp.saw_showdown FROM hands h
           LEFT JOIN hand_players hp ON hp.hand_id=h.hand_id AND hp.name='Hero'
           WHERE h.played_at BETWEEN ? AND ? ORDER BY h.played_at, h.hand_id""", (lo, hi)).fetchall()
    near = [dict(r) for r in near]
    idx = next((i for i, r in enumerate(near) if r["hand_id"] == hand_id), 0)
    gap = timedelta(minutes=30)
    a = idx
    while a > 0 and datetime.strptime(near[a]["played_at"], "%Y-%m-%d %H:%M:%S") - datetime.strptime(near[a - 1]["played_at"], "%Y-%m-%d %H:%M:%S") <= gap:
        a -= 1
    b = idx
    while b < len(near) - 1 and datetime.strptime(near[b + 1]["played_at"], "%Y-%m-%d %H:%M:%S") - datetime.strptime(near[b]["played_at"], "%Y-%m-%d %H:%M:%S") <= gap:
        b += 1
    session = near[a:b + 1]
    return {"hand": dict(h), "players": [dict(p) for p in players], "actions": [dict(a) for a in acts],
            "star": note["star"] if note else 0, "note": note["note"] if note else "", "tag": note["tag"] if note else "", "cost_bb": note["cost_bb"] if note else 0, "hud": hud, "session": session, "aliases": aliases}


def set_player(con, name, alias=None, note=None, color=None):
    cur = con.execute("SELECT alias, note, color FROM player_notes WHERE name=?", (name,)).fetchone()
    a = cur["alias"] if cur else ""
    n = cur["note"] if cur else ""
    c = (cur["color"] or "") if cur else ""
    if alias is not None:
        a = alias.strip()
    if note is not None:
        n = note
    if color is not None:
        c = color.strip()
    from datetime import datetime
    con.execute("INSERT OR REPLACE INTO player_notes(name, alias, note, updated_at, color) VALUES (?,?,?,?,?)",
                (name, a, n, datetime.now().strftime("%Y-%m-%d %H:%M:%S"), c))
    con.commit()
    return {"name": name, "alias": a, "note": n, "color": c}


LEAK_TAGS = [  # 【2026-10-29】重新分類（舊 A–G 已備份到 ~/w/notes_backup_1029.db）
    ("1", "表外 3-bet", "3-bet／squeeze 用了 ranges.py 表外的牌"),
    ("2", "4-bet／5-bet 錯", "表外 4-bet、AK 5-bet、跟 4-bet、面對 5-bet 全下該棄沒棄"),
    ("3", "跟 3-bet 錯", "表外跟 3-bet，或表內該跟卻棄"),
    ("4", "BTN／SB 沒開", "前面都棄牌、表內該開池卻棄"),
    ("5", "BB 防守不足", "單挑開池，表內該防卻棄"),
    ("6a", "詐唬：河牌全下／超池", "河牌空氣或弱對子全下、超池下注或加注"),
    ("6b", "詐唬：聽牌加注全下", "空氣／聽牌 check-raise 或加注後全下"),
    ("6b'", "詐唬：聽牌加注", "空氣／聽牌 check-raise 或加注（沒全下）"),
    ("6c", "詐唬：空氣第二槍", "c-bet 被跟後轉牌空氣再打"),
    ("6d", "詐唬：3BP OOP 空氣 c-bet", "3-bet 底池沒位置空氣 c-bet"),
    ("6e", "詐唬：SRP OOP 空氣 c-bet", "單一加注底池沒位置空氣 c-bet（K/A 高面）"),
    ("6f", "詐唬：空氣第三槍", "河牌空氣第三槍"),
    ("6g", "詐唬：4BP 翻後空氣下注", "4-bet 底池翻後空氣下注或推籌碼"),
    ("6h", "詐唬：空氣 lead／donk", "跟注後自己先下注詐唬"),
    ("7", "表外平跟／overcall", "表外的牌跟開池、多人底池 overcall"),
    ("8", "一對跟太多街", "一對跟加注、跟第二／三槍（3BP 只跟一街）"),
    ("9", "其他翻後", "河牌價值誤判、聽牌追過頭等"),
    ("10", "翻牌棄太多", "面對 ≤40% c-bet，中小對／卡順／空氣帶後門同花（有一張高張）直接棄（2026-11-03 新增）"),
    ("G", "冷牌／變異", "打法正確，純運氣"),
]


def set_note(con, hand_id, star=None, note=None, tag=None, cost_bb=None):
    cur = con.execute("SELECT star, note, tag, cost_bb FROM notes WHERE hand_id=?", (hand_id,)).fetchone()
    s = cur["star"] if cur else 0
    n = cur["note"] if cur else ""
    t = (cur["tag"] or "") if cur else ""
    c = (cur["cost_bb"] or 0) if cur else 0
    if star is not None:
        s = int(star)
    if note is not None:
        n = note
    if tag is not None:
        t = tag
    if cost_bb is not None:
        try:
            c = float(cost_bb or 0)
        except (TypeError, ValueError):
            pass
    from datetime import datetime
    con.execute("INSERT OR REPLACE INTO notes(hand_id, star, note, updated_at, tag, cost_bb) VALUES (?,?,?,?,?,?)",
                (hand_id, s, n, datetime.now().strftime("%Y-%m-%d %H:%M:%S"), t, c))
    con.commit()
    return {"hand_id": hand_id, "star": s, "note": n, "tag": t, "cost_bb": c}


def total_sec(r):
    """這手牌對應翻後總表的哪一節（§1–§11）；對不上回空字串。"""
    pt, role, ip, pos = r["pot_type"], r["pf_role"], r["ip"], r["position"]
    if not r["saw_flop"]:
        return ""
    if (r["flop_players"] or 0) >= 3:
        return "§6"
    if pt == "4BP+":
        return "§5"
    if pt == "3BP":
        if role == "raiser":
            return "§3" if ip == 1 else "§2"
        if role == "caller":
            return "§4" if ip == 1 else "§11"
        return ""
    if pt == "SRP":
        opp = r["opp_pos"]
        if role == "raiser":
            if pos == "SB":
                return "§8"
            if opp == "BB":
                return "§1"
            if opp == "SB":
                return "§10"
            return "§9" if ip == 0 else ""
        if role == "caller" and pos == "BB":
            return "§7" if opp == "SB" else "§1"
    return ""


_SEC_SQL = """, hp.saw_flop, hp.flop_players,
           (SELECT o.position FROM hand_players o WHERE o.hand_id=n.hand_id AND o.name!=hp.name AND o.saw_flop=1 LIMIT 1) AS opp_pos"""


def leaks(con, player="Hero"):
    """依錯誤類別彙整有標記的手牌。"""
    rows = con.execute(
        """SELECT n.hand_id, n.star, n.note, n.tag, n.cost_bb, n.updated_at, h.played_at, h.bb, hp.position, hp.cards, h.board, hp.net, hp.ev_net, hp.pot_type, hp.pf_role, hp.ip""" + _SEC_SQL + """
           FROM notes n JOIN hands h ON h.hand_id=n.hand_id LEFT JOIN hand_players hp ON hp.hand_id=n.hand_id AND hp.name=?
           WHERE n.star > 0 OR n.note != '' ORDER BY h.played_at DESC""", (player,)).fetchall()
    groups = {k: {"tag": k, "title": t, "desc": d, "hands": [], "n": 0, "bb": 0.0, "ev_bb": 0.0, "cost": 0.0} for k, t, d in LEAK_TAGS}
    groups[""] = {"tag": "", "title": "未分類", "desc": "還沒指定類別的標記", "hands": [], "n": 0, "bb": 0.0, "ev_bb": 0.0, "cost": 0.0}
    for r in rows:
        g = groups.get(r["tag"] or "") or groups[""]
        bb = r["bb"] or 0.05
        d = dict(r)
        d["sec"] = total_sec(r)
        d["net_bb"] = round((r["net"] or 0) / bb, 1)
        d["ev_bb"] = round(((r["ev_net"] if r["ev_net"] is not None else r["net"]) or 0) / bb, 1)
        d["cost_bb"] = round(r["cost_bb"] or 0, 1)
        g["hands"].append(d)
        g["n"] += 1
        g["bb"] += d["net_bb"]
        g["ev_bb"] += d["ev_bb"]
        g["cost"] += d["cost_bb"]
    out = [g for g in groups.values() if g["n"]]
    out.sort(key=lambda g: (g["tag"] == "G", -g["cost"]))
    for g in out:
        g["bb"] = round(g["bb"], 1)
        g["ev_bb"] = round(g["ev_bb"], 1)
        g["cost"] = round(g["cost"], 1)
        g["last"] = g["hands"][0]["played_at"] if g["hands"] else ""
    return {"tags": [{"tag": k, "title": t, "desc": d} for k, t, d in LEAK_TAGS], "groups": out}


def marked_hands(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    rows = con.execute(
        """SELECT n.hand_id, n.star, n.note, n.tag, n.cost_bb, n.updated_at, h.played_at, hp.position, hp.cards, h.board, hp.net, hp.pot_type, hp.pf_role, hp.ip""" + _SEC_SQL + """
           FROM notes n JOIN hands h ON h.hand_id=n.hand_id LEFT JOIN hand_players hp ON hp.hand_id=n.hand_id AND hp.name=?
           WHERE (n.star > 0 OR n.note != '') """ + w + """ ORDER BY COALESCE(n.cost_bb, 0) DESC, h.played_at DESC""", [player] + p).fetchall()
    return [{**dict(r), "cost_bb": round(r["cost_bb"] or 0, 1), "sec": total_sec(r)} for r in rows]


def sessions(con, player="Hero", filters=None, gap_minutes=30):
    """Split hands into sessions by time gap."""
    from datetime import datetime, timedelta
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT h.played_at, hp.net, hp.ev_net, hp.vpip, hp.pfr, h.bb FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? {w} ORDER BY h.played_at""", [player] + p).fetchall()
    out = []
    cur = None
    gap = timedelta(minutes=gap_minutes)
    for r in rows:
        t = datetime.strptime(r["played_at"], "%Y-%m-%d %H:%M:%S")
        if cur is None or t - cur["_last"] > gap:
            if cur:
                out.append(cur)
            cur = {"start": r["played_at"], "end": r["played_at"], "hands": 0, "net": 0.0, "ev": 0.0, "vpip": 0, "pfr": 0, "bb": r["bb"], "_last": t, "_first": t}
        cur["_last"] = t
        cur["end"] = r["played_at"]
        cur["hands"] += 1
        cur["net"] += r["net"]
        cur["ev"] += r["ev_net"] if r["ev_net"] is not None else r["net"]
        cur["vpip"] += r["vpip"]
        cur["pfr"] += r["pfr"]
    if cur:
        out.append(cur)
    for s in out:
        mins = max(1, int((s["_last"] - s["_first"]).total_seconds() // 60) + 1)
        s["minutes"] = mins
        s["net"] = round(s["net"], 2)
        s["ev"] = round(s["ev"], 2)
        s["bb100"] = round(s["net"] / s["bb"] / s["hands"] * 100, 1)
        s["vpip"] = pct(s["vpip"], s["hands"])
        s["pfr"] = pct(s["pfr"], s["hands"])
        s["hands_per_hour"] = round(s["hands"] / mins * 60)
        del s["_last"], s["_first"]
    out.reverse()
    return out


STRENGTH_ORDER = ["fullhouse+", "flush", "straight", "set", "trips", "board_trips", "two_pair", "overpair", "top_pair", "combo_draw",
                  "flush_draw", "oesd", "mid_pair", "weak_pair", "underpair", "gutshot", "overcards", "air"]


def hand_strength_report(con, player="Hero", filters=None):
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT hp.flop_strength AS s, hp.ip, COUNT(*) AS hands, ROUND(SUM(hp.net),2) AS net,
               ROUND(SUM(hp.net/h.bb)/COUNT(*)*100,1) AS bb100, SUM(hp.net/h.bb) AS netbb,
               SUM(hp.saw_showdown) AS wtsd_n, SUM(hp.won_showdown) AS wsd_n, SUM(hp.won_sd_money) AS wwsf_n,
               SUM(hp.flop_line LIKE 'bet%') AS bet_n, SUM(hp.flop_line='check-raise' OR hp.flop_line='raise') AS raise_n,
               SUM(hp.flop_line='check-call' OR hp.flop_line='call') AS call_n, SUM(hp.flop_line LIKE '%fold') AS fold_n
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? AND hp.saw_flop=1 AND hp.flop_strength != '' {w}
            GROUP BY hp.flop_strength, hp.ip""", [player] + p).fetchall()
    by = {}
    for r in rows:
        d = by.setdefault(r["s"], {"strength": r["s"], "hands": 0, "net": 0.0, "bbsum": 0.0, "wtsd_n": 0, "wsd_n": 0, "wwsf_n": 0, "bet_n": 0, "raise_n": 0, "call_n": 0, "fold_n": 0, "ip": {}, })
        for k in ("hands", "wtsd_n", "wsd_n", "wwsf_n", "bet_n", "raise_n", "call_n", "fold_n"):
            d[k] += r[k]
        d["net"] += r["net"]
        d["bbsum"] += r["netbb"] or 0
        d["ip"]["IP" if r["ip"] == 1 else "OOP"] = {"hands": r["hands"], "net": r["net"], "bb100": r["bb100"]}
    out = []
    for s in STRENGTH_ORDER:
        if s not in by:
            continue
        d = by[s]
        d["net"] = round(d["net"], 2)
        d["bb100"] = round(d["bbsum"] / d["hands"] * 100, 1) if d["hands"] else None  # 【2026-10-31】改讀每手大盲（原本寫死 /0.05）
        d["wtsd"] = pct(d["wtsd_n"], d["hands"])
        d["wsd"] = pct(d["wsd_n"], d["wtsd_n"])
        d["wwsf"] = pct(d["wwsf_n"], d["hands"])
        for k in ("bet", "raise", "call", "fold"):
            d[k] = pct(d[k + "_n"], d["hands"])
        del d["bbsum"]
        out.append(d)
    return out


PRE_TYPES_ALL = [
    ("深藍", "緊（VPIP <17）：他在盲注時 CO/BTN/SB 全表開；他開池範圍緊，只用價值跟／3-bet，不詐唬 3-bet 他"),
    ("粉", "好偷（BB 棄 ≥72，VPIP ≤21）：他在盲注時 CO/BTN/SB 全表開"),
    ("青", "怕 3-bet（面對 3-bet 棄 ≥65）：他開池時 3-bet 表放寬一檔；被 4-bet 是真的"),
    ("綠", "愛跟（面對 3-bet 棄 <45 或 VPIP−PFR ≥7）：只用價值 3-bet、squeeze 他；翻後打價值"),
    ("橘", "兇又黏（手動，看過攤牌）：3-bet 後用比 TT/AQ 差的牌跟／5-bet 4-bet，或翻後用第二對以下跟大注／全下 → 不詐唬、不 4-bet 詐唬；4-bet 價值放寬（JJ、TT、AQ、KQs）；翻後有牌下三街、價值下大"),
    ("紅", "前位鬆（UTG/MP 開池 ≥20% 或 ≥ 偷盲率×0.8）：他的前位開池用後位的表去 3-bet／跟"),
    ("紫", "沒明顯洞：照表"),
]
_PRE_NAME_ALL = dict(PRE_TYPES_ALL)


PRE_TYPES = [
    ("深藍", "深藍：VPIP <17（緊）→ 大量偷他的盲注：CO/BTN/SB 範圍放寬開池"),
    ("淺綠", "鬆：VPIP−PFR ≥7（平跟多）或 UTG/MP 開池 ≥25%（前位鬆）→ 平跟多：只價值 3-bet／squeeze、翻後打價值；前位鬆：防守可用後位的表、3-bet 以價值為主"),
    ("淺藍", "淺藍：VPIP ≥17 且 BB 棄 >70%（機會 ≥12）→ 盲注照偷，但他進池會跟，翻後打價值"),
    ("紅", "又鬆又凶：3-bet ≥9%（機會 ≥20）且 VPIP >24 → 不詐唬 3-bet 他；跟注放寬、4-bet 只用 JJ+/AK"),
    ("黃", "緊開池愛 3-bet：3-bet ≥9%（機會 ≥20）且 VPIP <20 → 你開池（特別是偷盲）收緊；跟注／4-bet 放寬；他自己開池時尊重他"),
    ("橘", "兇又黏（手動，看過攤牌）：3-bet 後用比 TT/AQ 差的牌跟／5-bet 4-bet，或翻後用第二對以下跟大注／全下 → 不詐唬、不 4-bet 詐唬；4-bet 價值放寬（JJ、TT、AQ、KQs）；翻後有牌下三街、價值下大"),
]
_PRE_NAME = dict(PRE_TYPES)
_PRE_NAME_ALL = None


_HINT = {  # 2026-10-24 各顏色應對（滑鼠提示）
    "黃": "他開池：只用價值 3-bet｜偷他盲：弱雜色不開｜被他 3-bet：IP 放寬跟（88+、同花高張、AQo），4-bet 只 QQ+/AK｜翻後：空氣少 c-bet",
    "橘": "手動標（攤牌證據）｜他 3-bet：4-bet 只用價值但放寬（JJ/TT/AQ/KQs），不 4-bet 詐唬｜翻後：不詐唬，有牌下三街、強牌可超池；他第二對也會跟",
    "紅": "他開池：3-bet 可放寬（含 A5s/KQo 詐唬）｜偷他盲：收緊（BB 棄 60%）｜被他 3-bet：IP 放寬跟｜翻後：價值下薄、頂對可跟遠",
    "深藍": "他開池：IP 可詐唬 3-bet，跟注收緊｜偷他盲：大幅放寬（BB 棄 83%）｜被他 3-bet：收緊｜翻後：他河牌開槍=真牌，一對棄；BB 守他收緊",
    "深綠": "他開池：不詐唬 3-bet，跟注收緊｜偷他盲：稍放寬｜被他 3-bet：只 QQ+/AK 繼續｜翻後：空氣 c-bet 多打（被動）",
    "淺藍": "他開池：多詐唬 3-bet（棄 66%）｜偷他盲：放寬（BB 棄 77%）｜被他 3-bet：照表｜翻後：攤牌偏強，不硬抓詐唬",
    "紫": "照表",
    "淺綠": "他開池：只價值 3-bet，limp 用 4-5bb 隔離｜偷他盲：收緊（BB 棄 61%）｜被他 3-bet：收緊｜翻後：不詐唬，價值下大打多條街",
}


def classify(d):
    """2026-11-17 新分類（一條一條加；舊規則保留在 _classify_core / classify_all）。
    規則 1｜紅＝3-bet 多：3-bet 機會 ≥20 且 3-bet >9%，或機會 10–19 且比例 ≥20%（每 10 次至少 2 次）。
    規則 3｜黃＝符合紅色，且大盲偷盲機會 ≥12、棄牌 ≥70%（3-bet 多但大盲好偷）；優先於紅。
    規則 2｜深藍＝緊：3-bet 機會 ≥30 且 3-bet <4%，或 50 手以上 VPIP ≤14（他的 3-bet 幾乎只有 QQ+/AK；VPIP ≤14 的大盲很好偷）。
    規則 4｜綠＝愛跟：50 手以上 VPIP−PFR ≥6（前面三條沒標到才看）。
    規則 5｜淺藍＝大盲好偷：大盲偷盲機會 ≥12 且棄牌 >75%（前面都沒標到才看）。
    規則 6｜淺綠＝大盲會守：大盲偷盲機會 ≥12 且棄牌 ≤65%（前面都沒標到才看）。"""
    tb_opp = d.get("tb_opp") or 0
    tb_n = d.get("tb_n") or 0
    rate = 100.0 * tb_n / tb_opp if tb_opp else 0.0
    if (tb_opp >= 20 and rate > 9) or (10 <= tb_opp < 20 and rate >= 20):
        if (d.get("bbf_opp") or 0) >= 12 and (d.get("bb_fold") or 0) >= 70:
            return "黃", f"規則3 3-bet 多但大盲好偷：3-bet {rate:.0f}%（{tb_n}/{tb_opp}），大盲面對偷盲棄 {d['bb_fold']:.0f}%（{d.get('bbf_n')}/{d.get('bbf_opp')}）\n→ 偷他盲：照常偷、可以寬，但用能面對 3-bet 的牌（同花、小對子）"
        return "紅", f"規則1 3-bet 多：{rate:.0f}%（{tb_n}/{tb_opp}）\n→ 偷他盲：收緊（他大盲會跟也會 3-bet，或樣本還不夠），開能面對 3-bet 的牌"
    low3 = tb_opp >= 30 and rate < 4
    nit = (d.get("hands") or 0) >= 50 and d.get("vpip") is not None and d["vpip"] <= 14
    if low3 or nit:
        why = []
        if low3:
            why.append(f"3-bet 少 {rate:.0f}%（{tb_n}/{tb_opp}）")
        if nit:
            why.append(f"VPIP {d['vpip']:.0f}（{d['hands']} 手）")
        tips = []
        if nit:
            tips.append("偷他盲放很寬（這類人大盲平均棄 83%）")
        tips.append("他 3-bet 你＝QQ+/AK：只用 QQ+/AK 繼續，JJ/TT/AQ/AJs/KQs 棄，不 4-bet 詐唬")
        return "深藍", "規則2 緊：" + "、".join(why) + "\n→ " + "；".join(tips)
    if (d.get("hands") or 0) >= 50 and d.get("vpip") is not None and d.get("pfr") is not None and d["vpip"] - d["pfr"] >= 6:
        return "綠", f"規則4 愛跟：VPIP {d['vpip']:.0f} / PFR {d['pfr']:.0f}（差 {d['vpip'] - d['pfr']:.0f}，{d['hands']} 手）\n→ 偷他盲收緊（這類人大盲約棄 60%）；3-bet 他只用價值牌（他面對 3-bet 約棄 43%）；翻後不詐唬、價值下大"
    if (d.get("bbf_opp") or 0) >= 12 and d.get("bb_fold") is not None and d["bb_fold"] > 75:
        return "淺藍", f"規則5 大盲好偷：大盲面對偷盲棄 {d['bb_fold']:.0f}%（{d.get('bbf_n')}/{d.get('bbf_opp')}）\n→ 他在大盲時偷盲放寬"
    if (d.get("bbf_opp") or 0) >= 12 and d.get("bb_fold") is not None and d["bb_fold"] <= 65:
        return "淺綠", f"規則6 大盲會守：大盲面對偷盲棄 {d['bb_fold']:.0f}%（{d.get('bbf_n')}/{d.get('bbf_opp')}）\n→ 他在大盲時偷盲收緊，垃圾牌別偷"
    return "", "未分類"


def auto_note(d):
    """對手頁備註欄自動顯示（不寫進資料庫）：3-bet% 與大盲面對偷盲的棄牌率。"""
    parts = []
    if (d.get("tb_opp") or 0) >= 10 and d.get("threebet") is not None:
        parts.append(f"3B{d['threebet']:.0f}")
    if (d.get("bbf_opp") or 0) >= 12 and d.get("bb_fold") is not None:
        parts.append(f"BB棄{d['bb_fold']:.0f}")
    return " ".join(parts)


def _classify_core(d):
    """目前標兩類（由上往下取第一個）：
    深藍＝VPIP <17；淺藍＝VPIP ≥17 且 BB 棄 >70%（BB 機會 ≥12）；3-bet ≥9%（機會 ≥10 且至少 3-bet 2 次）：VPIP >24 標紅（又鬆又凶，最優先），否則 VPIP <20 標黃（緊開池愛 3-bet），VPIP 20–24 標橘（鬆凶）。
    黃／橘最優先，其次深藍、淺藍、淺綠（VPIP−PFR ≥7 或 UTG/MP 開池 ≥25%）；同時符合只顯示優先的，備註加「兼 …」。其餘不標。樣本 <30 手不標。完整七色版本保留在 classify_all()。"""
    # 2026-10-24 新規則：只標 3-bet ≥9%（機會 ≥10 且至少 3-bet 2 次），依 VPIP 分黃／橘／紅；下方舊邏輯保留不執行
    if d["hands"] < 30:
        return None, "（不標）樣本不足"
    _v = d["vpip"] or 0; _tb = d.get("threebet")
    if (d.get("tb_opp") or 0) >= 10 and (d.get("tb_n") or 0) >= 2 and _tb is not None and _tb >= 9:
        _s = "VPIP %.0f、3-bet %.0f%%（%d 次機會）" % (_v, _tb, d["tb_opp"])
        if _v < 18: return "黃", "黃 緊但愛 3-bet：" + _s
        if _v < 23: return "橘", "橘 中等鬆度愛 3-bet：" + _s
        return "紅", "紅 鬆又愛 3-bet：" + _s
    # 2026-10-24：面對 3-bet 棄牌率（機會 ≥10）優先於 VPIP−PFR：≥65% 藍色系、<55% 綠色系
    _f3, _f3o = d.get("fold_to_3bet"), (d.get("f3b_opp") or 0)
    if _f3 is not None and _f3o >= 10 and (_f3 >= 65 or _f3 < 55):
        _s = "VPIP %.0f、面對 3-bet 棄 %.0f%%（%d 次）" % (_v, _f3, _f3o)
        if _f3 >= 65:
            return ("深藍", "深藍 緊・愛棄 3-bet：" + _s) if _v < 17 else ("淺藍", "淺藍 愛棄 3-bet：" + _s)
        return ("深綠", "深綠 緊・不棄 3-bet：" + _s) if _v < 17 else ("淺綠", "淺綠 不棄 3-bet：" + _s)
    if _v < 17:
        _g0 = _v - (d["pfr"] or 0)
        if _g0 < 3: return "深藍", "深藍 緊・先加注：VPIP %.0f、PFR %.0f（差 %.1f）" % (_v, d["pfr"] or 0, _g0)
        return "深綠", "深綠 緊・被動：VPIP %.0f、PFR %.0f（差 %.1f）" % (_v, d["pfr"] or 0, _g0)
    _g = _v - (d["pfr"] or 0)
    _s = "VPIP %.0f、PFR %.0f（差 %.1f）" % (_v, d["pfr"] or 0, _g)
    if _g < 3: return "淺藍", "淺藍 先加注型：" + _s
    if _g < 6: return "紫", "紫 標準：" + _s
    return "淺綠", "淺綠 平跟多：" + _s
    if d["hands"] < 30:
        return None, "（不標）樣本不足"
    v = d["vpip"] or 0; pfr = d["pfr"] or 0
    bbf, bbf_ok = d.get("bb_fold"), (d.get("bbf_opp") or 0) >= 12 and d.get("bb_fold") is not None
    tb = d.get("threebet"); tb_hot = (d.get("tb_opp") or 0) >= 20 and tb is not None and tb >= 9
    bb_hi = bbf_ok and bbf > 70
    other = ""
    if v < 17:
        other = "深藍：VPIP %.0f（緊）" % v + ("、BB 棄 %.0f%%" % bbf if bb_hi else "")
    elif bb_hi:
        other = "淺藍：VPIP %.0f、BB 棄 %.0f%%" % (v, bbf)
    if tb_hot:
        st, st_ok = d.get("steal"), (d.get("st_opp") or 0) >= 12 and d.get("steal") is not None
        if v > 24:
            c, t = "紅", "紅 又鬆又凶：VPIP %.0f、3-bet %.0f%%（%d 次機會）%s → 不詐唬 3-bet 他；跟注放寬、4-bet 只用 JJ+/AK" % (v, tb, d["tb_opp"], "、偷盲 %.0f%%" % st if st_ok else "")
        elif v < 20:
            c, t = "黃", "黃 緊開池愛 3-bet：VPIP %.0f、3-bet %.0f%%（%d 次機會）%s → 你開池（特別是偷盲）收緊；跟注／4-bet 放寬；他自己開池時尊重他" % (v, tb, d["tb_opp"], "、偷盲 %.0f%%" % st if st_ok else "")
        else:
            c, t = "橘", "橘 鬆凶：VPIP %.0f、3-bet %.0f%%（%d 次機會）%s → 不詐唬 3-bet 他；跟注放寬、4-bet 只用 JJ+/AK" % (v, tb, d["tb_opp"], "、偷盲 %.0f%%" % st if st_ok else "")
        if other: t += "（兼 " + other + " → 盲注照偷）"
        return c, t
    if v < 17:
        return "深藍", other + " → 大量偷他的盲注"
    if bb_hi:
        return "淺藍", other + " → 盲注照偷，他進池會跟，翻後打價值"
    ep, ep_ok = d.get("ep_open"), (d.get("ep_opp") or 0) >= 15 and d.get("ep_open") is not None
    why = []
    if v - pfr >= 7: why.append("平跟多：VPIP %.0f、PFR %.0f（差 %.0f）→ 只價值 3-bet／squeeze，翻後打價值" % (v, pfr, v - pfr))
    if ep_ok and ep >= 25: why.append("前位鬆：UTG/MP 開池 %.0f%%（%d 次機會）→ 防守可用後位的表；3-bet 以價值為主（前位開池者被 3-bet 棄約 49%%）" % (ep, d["ep_opp"]))
    if why:
        return "淺綠", "淺綠 " + "；".join(why)
    return None, "（不標）"


def classify_all(d):
    """（暫停使用，之後一個一個加回來）對手顏色（2026-10-12 剝削版）：依「你要對他做什麼」分，由上往下取第一個符合的；樣本不足的指標不用。
    深藍 緊：VPIP <17。
    粉 好偷：BB 棄 ≥72（機會 ≥12）且 VPIP ≤21。
    青 怕 3-bet：面對 3-bet 棄 ≥65（機會 ≥8）。
    綠 愛跟：面對 3-bet 棄 <45（機會 ≥8）或 VPIP−PFR ≥7。
    橘 鬆凶：3-bet ≥9%（機會 ≥20）或 4-bet ≥8%（面對 3-bet ≥8 次）。
    紅 前位鬆：UTG/MP 開池 ≥20%（機會 ≥15）或 ≥ 偷盲率×0.8（偷盲機會 ≥12）。
    紫 其餘。翻後特徵（詐／凶／愛跟CB…）放備註標籤 note_tags()／postflop_tag()。樣本 <30 手不標。"""
    if d["hands"] < 30:
        return None, "（不標）樣本不足"
    v = d["vpip"] or 0; pfr = d["pfr"] or 0
    bbf, bbf_ok = d.get("bb_fold"), (d.get("bbf_opp") or 0) >= 12
    f3b, f3b_ok = d.get("fold_to_3bet"), (d.get("f3b_opp") or 0) >= 8
    tb, tb_ok = d.get("threebet"), (d.get("tb_opp") or 0) >= 20
    fb, fb_ok = d.get("fourbet"), (d.get("f3b_opp") or 0) >= 8
    ep, ep_ok = d.get("ep_open"), (d.get("ep_opp") or 0) >= 15
    st, st_ok = d.get("steal"), (d.get("st_opp") or 0) >= 12
    if v < 17: c = "深藍"
    elif bbf_ok and bbf is not None and bbf >= 72 and v <= 21: c = "粉"
    elif f3b_ok and f3b is not None and f3b >= 65: c = "青"
    elif (f3b_ok and f3b is not None and f3b < 45) or (v - pfr) >= 7: c = "綠"
    elif (tb_ok and (tb or 0) >= 9) or (fb_ok and (fb or 0) >= 8): c = "橘"
    elif ep_ok and ep is not None and (ep >= 20 or (st_ok and st and ep >= 0.8 * st)): c = "紅"
    else: c = "紫"
    return c, _PRE_NAME_ALL[c]


def note_tags(d):
    """備註標籤（只放翻後特徵；翻前的交給顏色）。樣本不足的那項不標。"""
    tags = []
    fcb_ok = (d.get("fcb_opp") or 0) >= 8
    af = d.get("af")
    if fcb_ok and (d.get("fold_to_cbet") or 0) < 40: tags.append("愛跟CB")
    if af is not None and af >= 3 and (d.get("sf") or 0) >= 20:
        tags.append("詐" if (d.get("wtsd") or 0) < 20 else "凶")
    return tags


_RANK = None
def _hand_rank():
    global _RANK
    if _RANK is None:
        import json, os
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_rank.json")
        try:
            _RANK = json.load(open(p, encoding="utf-8"))["hands"]
        except Exception:
            _RANK = {}
    return _RANK


# 「推測」門檻：亮出來最弱的牌落在「前 X%」以外，就當作範圍至少這麼寬
WIDE_3B_TOP = 20     # 3-bet 用過比前 20% 還弱的牌 → 3-bet 範圍寬（例：K9o、QJo、T9s）
WIDE_CALL_TOP = 20   # 面對 3-bet 跟注用過比前 20% 還弱的牌 → 跟 3-bet 寬（例：KTo 約前 17%，K9o 約前 21%）


def range_evidence(con):
    """從亮牌的手牌反推每個 ID 的 3-bet／跟 3-bet 範圍寬度。
    回傳 {name: {"b3": [事件...], "c3": [事件...]}}；事件 = (hand169, 位置, hand_id, 前X%)。"""
    rk = _hand_rank()
    out = {}
    for r in con.execute(
        """SELECT hp.name, hp.hand_id, hp.position, hp.hand169, hp.three_bet, hp.faced_three_bet,
                  hp.fold_to_three_bet, hp.pf_raises
           FROM hand_players hp
           WHERE hp.name != 'Hero' AND hp.hand169 IS NOT NULL
             AND (hp.three_bet = 1 OR (hp.faced_three_bet = 1 AND hp.fold_to_three_bet = 0))"""):
        top = (rk.get(r["hand169"]) or {}).get("top")
        if top is None:
            continue
        d = out.setdefault(r["name"], {"b3": [], "c3": []})
        ev = (r["hand169"], r["position"], r["hand_id"], top)
        if r["three_bet"] == 1:
            d["b3"].append(ev)
        elif r["faced_three_bet"] == 1 and r["fold_to_three_bet"] == 0 and (r["pf_raises"] or 0) <= 1:
            d["c3"].append(ev)        # 只開池（沒再加注）、面對 3-bet 沒棄 → 跟注
    return out


def _sum_evidence(evs):
    if not evs:
        return None
    tops = sorted(e[3] for e in evs)
    return {"n": len(evs), "weakest": max(evs, key=lambda e: e[3])[0], "weak_pct": tops[-1],
            "median_pct": tops[len(tops) // 2], "events": [list(e) for e in sorted(evs, key=lambda e: -e[3])[:12]]}


B3_COUNT_POS = ("UTG", "MP", "CO", "BTN", "SB", "BB")   # 只有這些位置的 3-bet 亮牌計入推測（BTN/SB/BB 本來就會 3-bet 很寬，不計）
B3_VALUE_TOP = 8                      # 前 8% 內視為價值牌，不代表偏寬


def _sum_3b(evs):
    """3-bet 亮牌：所有位置的詐唬牌（前 8% 以外）；預測值 8–15%→9、15–25%→12、>25%→15。"""
    if not evs:
        return None
    base = _sum_evidence(evs)
    counted = [e for e in evs if e[1] in B3_COUNT_POS and e[3] > B3_VALUE_TOP]
    top = max((e[3] for e in counted), default=0)
    base["pred"] = 0 if not counted else (9 if top <= 15 else 12 if top <= 25 else 15)
    base["weak_pct"] = top
    base["n_counted"] = len([e for e in evs if e[1] in B3_COUNT_POS])
    base["events"] = [list(e) + [1 if e[1] in B3_COUNT_POS else 0] for e in sorted(evs, key=lambda e: -e[3])[:12]]
    return base


def barrel_counts(con):
    """每個 ID 的第二槍／第三槍次數：翻牌 C-bet 過 → 轉牌又下注（二槍）→ 河牌又下注（三槍）。
    回傳 {name: [turn_n, turn_opp, river_n, river_opp]}。"""
    out = {}
    cur = None
    st = {}
    def flush():
        if cur is None: return
        v = out.setdefault(cur[1], [0, 0, 0, 0])
        t = st.get("turn"); r = st.get("river")
        if t:
            v[1] += 1
            if t in ("bets", "raises"):
                v[0] += 1
                if r:
                    v[3] += 1
                    if r in ("bets", "raises"): v[2] += 1
    for row in con.execute(
        """SELECT hp.hand_id, hp.name, a.street, a.action FROM hand_players hp
           JOIN actions a ON a.hand_id = hp.hand_id AND a.name = hp.name
           WHERE hp.cbet = 1 AND a.street IN ('turn','river') ORDER BY hp.hand_id, hp.name, a.ord"""):
        key = (row[0], row[1])
        if key != cur:
            flush(); cur = key; st = {}
        st.setdefault(row[2], row[3])          # 每條街只取他的第一個動作
    flush()
    return out


def postflop_tag(d):
    """翻後類型（放備註）：打幾槍＋面對下注的傾向。樣本不足的項目不下判斷。"""
    parts = []
    tn, to, rn, ro = d.get("t_n", 0), d.get("t_opp", 0), d.get("r_n", 0), d.get("r_opp", 0)
    if to >= 5:
        if tn / to < 0.45: parts.append("一槍")
        elif ro >= 3 and rn / ro >= 0.5: parts.append("三槍")
        else: parts.append("二槍")
    af = d.get("af")
    fcb, fco = d.get("fold_to_cbet"), d.get("fcb_opp") or 0
    if fcb is not None and fco >= 5 and af is not None and af >= 2.5 and fcb >= 70: parts.append("打中才打")
    elif fcb is not None and fco >= 5 and fcb >= 60: parts.append("愛棄")
    elif af is not None and af < 1.5 and (fcb is None or fco < 5 or fcb < 45): parts.append("愛跟")
    return "・".join(parts) if parts else "?"


def opponents(con, min_hands=1, filters=None, name_like="", hero=False, with_hero=False):
    """hero=True 時改抓 Hero 自己那一列（同樣的統計欄位），給對手頁第一列用。"""
    f = {k: v for k, v in (filters or {}).items() if k not in ("opp_id", "opp_mode")}
    w, p = build_where(f)
    nl = ""
    if name_like:
        nl = " AND (hp.name LIKE ? OR pn.alias LIKE ?)"
        p = p + ["%" + name_like.strip() + "%"] * 2
    # 填了相同遊戲名字（alias）的 ID 合併成一列，數據用合併後的手牌重算
    rows = con.execute(
        f"""SELECT COALESCE(NULLIF(pn.alias,''), hp.name) AS name,
               GROUP_CONCAT(DISTINCT hp.name) AS ids, COUNT(DISTINCT hp.name) AS n_ids,
               COUNT(*) AS hands, ROUND(SUM(hp.net),2) AS net,
               SUM(hp.net / h.bb) AS net_bb, SUM(COALESCE(hp.ev_net, hp.net) / h.bb) AS ev_bb,
               ROUND(AVG(hp.stack / h.bb)) AS stack_bb,
               SUM(hp.vpip) AS vpip_n, SUM(hp.pfr) AS pfr_n,
               SUM(hp.three_bet) AS tb_n, SUM(hp.three_bet_opp) AS tb_opp,
               SUM(hp.fold_to_three_bet) AS f3b_n, SUM(hp.faced_three_bet) AS f3b_opp,
               SUM(hp.steal) AS st_n, SUM(hp.steal_opp) AS st_opp,
               SUM(CASE WHEN hp.position IN ('UTG','MP') AND hp.pf_faced=0 AND hp.pf_first='open' THEN 1 ELSE 0 END) AS ep_n,
               SUM(CASE WHEN hp.position IN ('UTG','MP') AND hp.pf_faced=0 AND hp.pf_first IN ('open','fold','limp') THEN 1 ELSE 0 END) AS ep_opp,
               SUM(CASE WHEN hp.pf_first='4bet' THEN 1 ELSE 0 END) AS fb_n,
               SUM(CASE WHEN hp.position='BB' AND hp.pf_faced=1 AND hp.pf_first='fold' THEN 1 ELSE 0 END) AS bbf_n,
               SUM(CASE WHEN hp.position='BB' AND hp.pf_faced=1 THEN 1 ELSE 0 END) AS bbf_opp,
               SUM(hp.cbet) AS cb_n, SUM(hp.cbet_opp) AS cb_opp,
               SUM(hp.fold_to_cbet) AS fcb_n, SUM(hp.faced_cbet) AS fcb_opp,
               SUM(hp.saw_flop) AS sf, SUM(hp.saw_showdown) AS wtsd_n, SUM(hp.won_showdown) AS wsd_n,
               SUM(hp.agg_bets+hp.agg_raises) AS agg, SUM(hp.agg_calls) AS calls,
               SUM(CASE WHEN hp.cards IS NOT NULL THEN 1 ELSE 0 END) AS shown,
               MIN(h.played_at) AS first_seen, MAX(h.played_at) AS last_seen,
               MAX(pn.alias) AS alias, MAX(pn.note) AS pnote, MAX(pn.color) AS color_manual,
               SUM(CASE WHEN hp.pf_first='limp' THEN 1 ELSE 0 END) AS limp_n, SUM(CASE WHEN hp.pf_faced=0 THEN 1 ELSE 0 END) AS limp_opp
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            LEFT JOIN player_notes pn ON pn.name = hp.name
            WHERE {"1=1" if with_hero else "hp.name " + ('=' if hero else '!=') + " 'Hero'"} {w} {nl}
            GROUP BY COALESCE(NULLIF(pn.alias,''), hp.name) HAVING COUNT(*) >= ? OR MAX(hp.name='Hero')=1 ORDER BY hands DESC LIMIT 3000""",
        p + [min_hands],
    ).fetchall()
    bc = barrel_counts(con)
    rev = range_evidence(con)
    out = []
    for r in rows:
        d = dict(r)
        d["vpip"] = pct(d["vpip_n"], d["hands"])
        d["pfr"] = pct(d["pfr_n"], d["hands"])
        d["threebet"] = pct(d["tb_n"], d["tb_opp"])
        d["cbet"] = pct(d["cb_n"], d["cb_opp"])
        d["fold_to_3bet"] = pct(d["f3b_n"], d["f3b_opp"])
        d["steal"] = pct(d["st_n"], d["st_opp"])
        d["bb_fold"] = pct(d["bbf_n"], d["bbf_opp"])
        d["ep_open"] = pct(d["ep_n"], d["ep_opp"])
        d["fourbet"] = pct(d["fb_n"], d["f3b_opp"])
        d["fold_to_cbet"] = pct(d["fcb_n"], d["fcb_opp"])
        d["wtsd"] = pct(d["wtsd_n"], d["sf"])
        d["wsd"] = pct(d["wsd_n"], d["wtsd_n"])
        d["af"] = round(d["agg"] / d["calls"], 2) if d["calls"] else None
        # 這位對手的盈虧（他在我們看到的牌局裡贏／輸多少）；≥100 手才判定營利／虧損，以 All-in EV 調整後為準
        d["bb100"] = round(d["net_bb"] / d["hands"] * 100, 1) if d["hands"] else None
        d["ev_bb100"] = round(d["ev_bb"] / d["hands"] * 100, 1) if d["hands"] else None
        d["profit"] = ("營利" if d["ev_bb100"] > 0 else "虧損") if d["hands"] >= 100 else ""
        d["ids"] = (d["ids"] or "").split(",")
        d["limp"] = pct(d["limp_n"], d["limp_opp"])
        tot = [0, 0, 0, 0]
        for _id in d["ids"]:
            for i, x in enumerate(bc.get(_id, [0, 0, 0, 0])): tot[i] += x
        d["t_n"], d["t_opp"], d["r_n"], d["r_opp"] = tot
        d["turn_barrel"] = pct(d["t_n"], d["t_opp"])
        d["river_barrel"] = pct(d["r_n"], d["r_opp"])
        b3, c3 = [], []
        for _id in d["ids"]:
            e = rev.get(_id)
            if e: b3 += e["b3"]; c3 += e["c3"]
        d["ev3b"], d["evcall"] = _sum_3b(b3), _sum_evidence(c3)
        d["color_auto"], d["type_auto"] = classify(d)
        d["inferred"] = ""
        if d["hands"] >= 40 and d["color_auto"] in ("深藍", "紫", "青", "綠", "淺綠") and (d.get("tb_opp") or 0) < 12 \
                and False:  # 3-bet 推測已停用
            d["color_auto"], d["type_auto"] = "黃", "3-Bet 型（推測：亮牌顯示 3-bet 範圍寬）"
            d["inferred"] = "3b"
        d["post_tag"] = postflop_tag(d) if d["hands"] >= 40 else ""
        d["color_manual"] = d.get("color_manual") or ""
        d["color"] = d["color_manual"] or d["color_auto"] or ""
        d["auto_note"] = auto_note(d)
        out.append(d)
    if with_hero:  # Hero 放第一列；沒有 with_hero 時 HAVING 的 OR 條件不會多出 Hero（已被 WHERE 排除）
        out.sort(key=lambda x: x["name"] != "Hero")
    return out


def meta(con):
    r = con.execute("SELECT COUNT(*) AS n, MIN(played_at) AS a, MAX(played_at) AS b FROM hands").fetchone()
    return {"hands": r["n"], "first": r["a"], "last": r["b"]}


def position_graph(con, player="Hero", filters=None):
    """Cumulative net per position (6 series), sampled to <= 600 points each."""
    w, p = build_where(filters or {})
    rows = con.execute(
        f"""SELECT hp.position, hp.net FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? {w} ORDER BY h.played_at, h.hand_id""",
        [player] + p,
    ).fetchall()
    series = {k: [] for k in ("UTG", "MP", "CO", "BTN", "SB", "BB")}
    cum = {k: 0.0 for k in series}
    for r in rows:
        pos = r["position"]
        if pos not in series:
            continue
        cum[pos] += r["net"]
        series[pos].append(round(cum[pos], 2))
    out = {}
    for k, v in series.items():
        if len(v) > 600:
            step = len(v) / 600.0
            v = [v[int(i * step)] for i in range(600)] + [v[-1]]
        out[k] = v
    return out


def range_chart(con, player="Hero", filters=None, position="", action="open"):
    """
    For each 169 hand: how often the player took `action` as first preflop action,
    among hands where that action was available.
    action: open | 3bet | call | fold_vs_open | limp
    Opportunity sets:
      open/limp : hands where player's pf_first in (open, fold, limp) i.e. first-in spot
                  (approximation: pf_first in open/limp/fold with no raise before) -> we use pf_first in ('open','limp','fold') AND player faced no raise
      3bet/call : hands where player's pf_first in ('3bet','call','fold') and there was exactly one raise before -> pf_first in those and pot had >=1 raise
    We approximate "faced a raise" by pf_first in ('3bet','call','fold_vs_raise').
    """
    f = {k: v for k, v in (filters or {}).items() if k in ("date_from", "date_to")}
    w, p = build_where(f)
    extra = ""
    if position:
        extra = " AND hp.position = ?"
        p = p + [position]
    rows = con.execute(
        f"""SELECT hp.hand169, hp.pf_first, hp.pf_faced, hp.position
            FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
            WHERE hp.name=? AND hp.hand169 IS NOT NULL {w} {extra}""",
        [player] + p,
    ).fetchall()
    opp, hit = {}, {}
    for r in rows:
        k = r["hand169"]
        pf = r["pf_first"]
        if action in ("open", "limp"):
            if r["pf_faced"] == 0 and pf in ("open", "iso", "limp", "fold"):
                opp[k] = opp.get(k, 0) + 1
                if (action == "open" and pf in ("open", "iso")) or (action == "limp" and pf == "limp"):
                    hit[k] = hit.get(k, 0) + 1
        else:  # facing a single raise
            if r["pf_faced"] == 1 and pf in ("3bet", "call", "fold"):
                opp[k] = opp.get(k, 0) + 1
                if (action == "3bet" and pf == "3bet") or (action == "call" and pf == "call") or (action == "fold_vs_open" and pf == "fold"):
                    hit[k] = hit.get(k, 0) + 1
    return {k: {"opp": opp[k], "n": hit.get(k, 0), "freq": round(100.0 * hit.get(k, 0) / opp[k], 1)} for k in opp}


def preflop_compare(con, player="Hero", filters=None, mode="open", pos="BTN", vpos="BB", big=""):
    """
    翻前策略對照。
    mode=open : 該位置首入時，每個 169 手牌的實際開池次數 / 首入機會、開池手的淨利與 EV。
    mode=vs3b : 在 pos 開池被 vpos 3-bet 時，每個 169 手牌的實際 4bet/call/fold 次數與淨利、EV。
    """
    import ranges
    f = {k: v for k, v in (filters or {}).items() if k in ("date_from", "date_to")}
    w, p = build_where(f)
    out = {}
    if mode == "open":
        rows = con.execute(
            f"""SELECT hp.hand169, hp.pf_first, hp.net, hp.ev_net
                FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
                WHERE hp.name=? AND hp.position=? AND hp.hand169 IS NOT NULL
                  AND hp.pf_faced=0 AND {FIRST_IN_SQL} {w}""",
            [player, pos] + p).fetchall()
        for r in rows:
            k = r["hand169"]
            d = out.setdefault(k, {"opp": 0, "open": 0, "net": 0.0, "ev": 0.0})
            d["opp"] += 1
            if r["pf_first"] in ("open", "iso"):
                d["open"] += 1
                d["net"] += r["net"] or 0
                d["ev"] += (r["ev_net"] if r["ev_net"] is not None else r["net"]) or 0
        chart = ranges.open_chart(pos)
    elif mode == "vs3b":
        rows = con.execute(
            f"""SELECT hp.hand169, hp.net, hp.ev_net, {HERO_RESP_SQL} AS resp
                FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
                WHERE hp.name=? AND hp.position=? AND hp.hand169 IS NOT NULL
                  AND hp.pf_first IN ('open','iso') AND hp.faced_three_bet=1
                  AND {VILLAIN3B_POS_SQL} = ? {w}""",
            [player, pos, vpos] + p).fetchall()
        for r in rows:
            k = r["hand169"]
            d = out.setdefault(k, {"opp": 0, "fold": 0, "call": 0, "4bet": 0, "net": 0.0, "ev": 0.0})
            d["opp"] += 1
            a = {"folds": "fold", "calls": "call", "raises": "4bet"}.get(r["resp"])
            if a:
                d[a] += 1
            d["net"] += r["net"] or 0
            d["ev"] += (r["ev_net"] if r["ev_net"] is not None else r["net"]) or 0
        chart = ranges.vs3b_chart(pos, vpos)
    if mode == "vsopen":
        out = {}
        # big="1"：只看對手開 2.4bb 以上的手、用 2.5bb 的表；big="0"：只看 2.4bb 以下；""：全部（2bb 表）
        _osz = "(SELECT a.total FROM actions a WHERE a.hand_id=hp.hand_id AND a.street='preflop' AND a.action='raises' ORDER BY a.ord LIMIT 1) / h.bb"
        size_sql = f"AND {_osz} >= 2.4" if big == "1" else f"AND {_osz} < 2.4" if big == "0" else ""
        rows = con.execute(
            f"""SELECT hp.hand169, hp.pf_first, hp.net, hp.ev_net
                FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
                WHERE hp.name=? AND hp.position=? AND hp.hand169 IS NOT NULL
                  AND hp.pf_faced=1 AND hp.pf_first IN ('3bet','call','fold')
                  AND {OPENER_POS_SQL} = ? AND {NO_CALLER_BETWEEN_SQL} {size_sql} {w}""",
            [player, pos, vpos] + p).fetchall()
        for r in rows:
            k = r["hand169"]
            d = out.setdefault(k, {"opp": 0, "fold": 0, "call": 0, "3bet": 0, "net": 0.0, "ev": 0.0})
            d["opp"] += 1
            d[r["pf_first"]] += 1
            d["net"] += r["net"] or 0
            d["ev"] += (r["ev_net"] if r["ev_net"] is not None else r["net"]) or 0
        chart = ranges.vsopen_chart(pos, vpos, big == "1")
    if mode == "vs4b":
        out = {}
        rows = con.execute(
            f"""SELECT hp.hand169, hp.net, hp.ev_net, {HERO_RESP4_SQL} AS resp
                FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id
                WHERE hp.name=? AND hp.position=? AND hp.hand169 IS NOT NULL
                  AND hp.pf_first='3bet' AND {OPENER_POS_SQL} = ? AND {FOURBET_BY_OPENER_SQL} {w}""",
            [player, pos, vpos] + p).fetchall()
        for r in rows:
            if not r["resp"]:
                continue
            k = r["hand169"]
            d = out.setdefault(k, {"opp": 0, "fold": 0, "call": 0, "5bet": 0, "net": 0.0, "ev": 0.0})
            d["opp"] += 1
            d[{"folds": "fold", "calls": "call", "raises": "5bet"}.get(r["resp"], "fold")] += 1
            d["net"] += r["net"] or 0
            d["ev"] += (r["ev_net"] if r["ev_net"] is not None else r["net"]) or 0
        chart = ranges.vs4b_chart(pos, vpos)
    for d in out.values():
        d["net"] = round(d["net"], 2)
        d["ev"] = round(d["ev"], 2)
    return {"chart": chart, "actual": out}


def preflop_charts():
    import ranges
    return ranges.all_charts()


def refresh_bigpot(con, player="Hero"):
    """重算 bigpot_spots 表（匯入新手牌後呼叫）。"""
    import bigpot
    sp = bigpot.spots(con, player, limit=100000)
    con.execute("DELETE FROM bigpot_spots")
    con.executemany("INSERT INTO bigpot_spots VALUES (?,?,?,?,?,?,?,?)",
                    [(x["hand_id"], x["street"], x["kind"], x["rec"], x["actual"], x["net_bb"], x["ev_bb"], x["cat"]) for x in sp])
    con.commit()
    return len(sp)


def player_detail(con, name):
    """一位對手（含同名字的所有 ID）的分街細項統計。name 可為匿名 ID 或遊戲名字。"""
    al = con.execute("SELECT alias FROM player_notes WHERE name=?", (name,)).fetchone()
    alias = (al["alias"] if al else "") or ""
    if not alias:
        r = con.execute("SELECT 1 FROM player_notes WHERE alias=?", (name,)).fetchone()
        if r:
            alias = name
    if alias:
        ids = [r["name"] for r in con.execute("SELECT name FROM player_notes WHERE alias=?", (alias,))]
    else:
        ids = [name]
    q = ",".join("?" * len(ids))
    rows = con.execute(f"SELECT hp.*, h.bb FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id WHERE hp.name IN ({q})", ids).fetchall()
    n = len(rows)

    def cnt(f):
        return sum(1 for r in rows if f(r))

    def P(a, b):
        return pct(a, b)

    L = lambda r, st: (r[st + "_line"] or "")
    pre = {
        "hands": n, "vpip": P(cnt(lambda r: r["vpip"]), n), "pfr": P(cnt(lambda r: r["pfr"]), n),
        "threebet": P(cnt(lambda r: r["three_bet"]), cnt(lambda r: r["three_bet_opp"])), "tb_n": cnt(lambda r: r["three_bet_opp"]),
        "fold_to_3bet": P(cnt(lambda r: r["fold_to_three_bet"]), cnt(lambda r: r["faced_three_bet"])), "f3b_n": cnt(lambda r: r["faced_three_bet"]),
        "call_3bet": P(cnt(lambda r: r["faced_three_bet"] and not r["fold_to_three_bet"] and r["pf_raises"] < 2), cnt(lambda r: r["faced_three_bet"])),
        "fourbet": P(cnt(lambda r: r["faced_three_bet"] and r["pf_raises"] >= 2), cnt(lambda r: r["faced_three_bet"])),
        "steal": P(cnt(lambda r: r["steal"]), cnt(lambda r: r["steal_opp"])), "st_n": cnt(lambda r: r["steal_opp"]),
        "bb_fold": P(cnt(lambda r: r["position"] == "BB" and r["pf_faced"] == 1 and r["pf_first"] == "fold"), cnt(lambda r: r["position"] == "BB" and r["pf_faced"] == 1)),
        "limp": P(cnt(lambda r: r["pf_first"] == "limp"), n), "cold_call": P(cnt(lambda r: r["pf_first"] == "call"), n),
    }
    sf = [r for r in rows if r["saw_flop"]]
    flop = {
        "saw": len(sf),
        "cbet": P(cnt(lambda r: r["cbet"]), cnt(lambda r: r["cbet_opp"])), "cb_n": cnt(lambda r: r["cbet_opp"]),
        "fold_to_cbet": P(cnt(lambda r: r["fold_to_cbet"]), cnt(lambda r: r["faced_cbet"])), "fcb_n": cnt(lambda r: r["faced_cbet"]),
        "call_cbet": P(cnt(lambda r: r["faced_cbet"] and L(r, "flop").endswith("call")), cnt(lambda r: r["faced_cbet"])),
        "raise_cbet": P(cnt(lambda r: r["faced_cbet"] and "raise" in L(r, "flop")), cnt(lambda r: r["faced_cbet"])),
        "check_raise": P(cnt(lambda r: L(r, "flop") == "check-raise"), cnt(lambda r: L(r, "flop").startswith("check"))),
        "donk": P(cnt(lambda r: r["pf_role"] == "caller" and r["ip"] == 0 and L(r, "flop").startswith("bet")), cnt(lambda r: r["pf_role"] == "caller" and r["ip"] == 0 and r["saw_flop"])),
        "bet_vs_missed": P(cnt(lambda r: r["pf_role"] == "caller" and r["ip"] == 1 and L(r, "flop").startswith("bet")), cnt(lambda r: r["pf_role"] == "caller" and r["ip"] == 1 and r["saw_flop"] and not r["faced_cbet"])),
    }
    def street(st):
        s = [r for r in rows if L(r, st)]
        bet = cnt(lambda r: L(r, st).startswith("bet"))
        faced = [r for r in s if L(r, st) in ("call", "fold", "raise", "check-call", "check-fold", "check-raise", "bet-call", "bet-fold", "bet-raise")]
        fold = sum(1 for r in faced if L(r, st).endswith("fold"))
        call = sum(1 for r in faced if L(r, st).endswith("call"))
        rai = sum(1 for r in faced if L(r, st).endswith("raise"))
        return {"n": len(s), "bet": P(bet, len(s)), "faced": len(faced), "fold": P(fold, len(faced)), "call": P(call, len(faced)), "raise": P(rai, len(faced)),
                "check_call": P(cnt(lambda r: L(r, st) == "check-call"), len(s)), "check_fold": P(cnt(lambda r: L(r, st) == "check-fold"), len(s))}
    turn = street("turn"); river = street("river")
    sd = cnt(lambda r: r["saw_showdown"])
    river["wtsd"] = P(sd, len(sf)); river["wsd"] = P(cnt(lambda r: r["won_showdown"]), sd); river["wwsf"] = P(cnt(lambda r: r["saw_flop"] and r["won_hand"]), len(sf))
    agg = cnt(lambda r: 0) 
    bets = sum(r["agg_bets"] + r["agg_raises"] for r in rows); calls = sum(r["agg_calls"] for r in rows)
    shown = con.execute(f"""SELECT hp.hand_id, hp.hand169, hp.position, hp.pf_first, hp.flop_strength, hp.flop_line, hp.turn_line, hp.river_line, hp.net, h.board, h.played_at
        FROM hand_players hp JOIN hands h ON h.hand_id=hp.hand_id WHERE hp.name IN ({q}) AND hp.cards IS NOT NULL ORDER BY h.played_at DESC LIMIT 40""", ids).fetchall()
    import collections
    fs = collections.Counter(r["flop_strength"] for r in shown if r["flop_strength"])
    return {"name": alias or name, "ids": ids, "pre": pre, "flop": flop, "turn": turn, "river": river,
            "af": round(bets / calls, 2) if calls else None, "net": round(sum(r["net"] for r in rows), 2),
            "shown": [dict(r) for r in shown], "shown_strength": dict(fs)}


# ---------- 筆記 ----------
def memo_list(con):
    return [dict(r) for r in con.execute("SELECT id, title, body, updated_at FROM memo ORDER BY updated_at DESC")]


def memo_save(con, mid=None, title="", body=""):
    from datetime import datetime
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    if mid:
        con.execute("UPDATE memo SET title=?, body=?, updated_at=? WHERE id=?", (title or "未命名", body or "", now, int(mid)))
    else:
        cur = con.execute("INSERT INTO memo(title, body, updated_at) VALUES (?,?,?)", (title or "未命名", body or "", now))
        mid = cur.lastrowid
    con.commit()
    return {"id": int(mid), "title": title or "未命名", "updated_at": now}


def memo_delete(con, mid):
    con.execute("DELETE FROM memo WHERE id=?", (int(mid),))
    con.commit()
    return {"ok": True}


