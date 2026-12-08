"""
NL5 Rush & Cash 剝削型翻前範圍。
- OPEN：各位置首入加注範圍（前面全棄）。
- VS3B：開池後被 3-bet 的決策（4bet / call / fold），依「我的位置 × 3-bet 者位置」對應到一組決策表。

範圍字串語法（逗號分隔）：
  對子     22+  /  66-99
  同花     A2s+ / K9s+ / T9s-54s（同花連牌區間）/ 97s+（同花隔一張，至 AK 邊界）
  不同花   ATo+ / KQo / T9o-87o
"""

# ---------------------------------------------------------------------------
# 【2026-11-12】GTO Wizard 驗證（gg nl10、100bb、抽水 5% 上限 10bb、No Limps、開 2bb）
#   解的編號：../GTO解編號_2026-11-12.md。以下是軟體讀到的數字，表格本身沒有改。
#   被 3-bet（GTO）：沒位置對 6bb = 4-bet 19–21%／跟 25–30%／棄 50–56%（線性 4-bet：QQ+、AK、AQo、KQs、AJs、KJs）；
#     沒位置對 9bb = 4-bet 16.5%／跟 10%／棄 73%；有位置對 SB 9–10bb = 10%／23–31%／59–67%；
#     有位置對 BB 10–11bb = 6.5–7.5%／28–32%／61–64%；SB 被 BB 3-bet 6bb = 14%／38%／48%。
#     池子的 BB 3-bet 偏價值（CO 開池被 BB 3-bet 棄約 75% 合理）。
#   依對手顏色（節點鎖定，鎖頻率，結果是上限）：
#     深藍（開池緊、被 3-bet 棄 69%）：3-bet 小幅增加、兩極，詐唬用阻擋牌（Axo、K2s–K4s、Q2s–Q5s）；JJ–99、AQs、AJs、KQs 跟注。
#     淺綠（被 3-bet 棄 47%）：3-bet 減半、只用價值（QQ+、AK、AQs、AJs、ATs、KQs、JJ、TT），其餘改跟注。
#     黃（開池緊、被 3-bet 時 4-bet 21%）：3-bet 只用 AA–QQ、AK、JJ、AQs，不詐唬。
#     紅（被 3-bet 棄 56%）：3-bet 降到約 6.7%，以價值為主。
#     紅／橘／黃在後面 3-bet 你（17–22%，GTO 12%）：開池先收緊（BTN 41→30%、CO 29→24.5%，拿掉不同花弱牌），
#       被 3-bet 後約 65% 繼續：4-bet QQ+、AK、JJ，加 TT、AQ、KJs；跟注對子、同花 A、同花大牌、同花連張（沒位置也一樣）。
#   未驗證：橘、淺藍、深綠沒有單獨跑；跛入後隔離加注（No Limps 測不了）。
# ---------------------------------------------------------------------------


RANKS = "AKQJT98765432"
R = {r: i for i, r in enumerate(RANKS)}  # A=0 ... 2=12


def all169():
    out = []
    for i in range(13):
        for j in range(13):
            if i == j:
                out.append(RANKS[i] * 2)
            elif i < j:
                out.append(RANKS[i] + RANKS[j] + "s")
            else:
                out.append(RANKS[j] + RANKS[i] + "o")
    return out


def combos(h):
    if len(h) == 2:
        return 6
    return 4 if h[2] == "s" else 12


def _expand_token(tok):
    tok = tok.strip()
    if not tok:
        return []
    plus = tok.endswith("+")
    if plus:
        tok = tok[:-1]
    if "-" in tok:
        a, b = tok.split("-")
        return _expand_span(a.strip(), b.strip())
    # pair
    if len(tok) == 2 and tok[0] == tok[1]:
        if plus:
            return [RANKS[i] * 2 for i in range(0, R[tok[0]] + 1)]
        return [tok]
    hi, lo, suf = tok[0], tok[1], tok[2]
    if not plus:
        return [tok]
    # "A2s+" -> A2s..AKs ; "T9s+" -> T9s,JTs,QJs,KQs? No: for connectors "+" means kicker up to hi-1.
    # Convention: X?s+ raises the LOW card up to (hi-1): A5s+ = A5s A6s ... AKs ; K9s+ = K9s KTs KJs KQs.
    out = []
    for k in range(R[lo], R[hi], -1):
        out.append(hi + RANKS[k] + suf)
    return out


def _expand_span(a, b):
    """66-99 / T9s-54s / ATs-AJs / T9o-87o"""
    if len(a) == 2 and a[0] == a[1]:
        i1, i2 = R[a[0]], R[b[0]]
        lo, hi = min(i1, i2), max(i1, i2)
        return [RANKS[i] * 2 for i in range(lo, hi + 1)]
    suf = a[2]
    gap_a = R[a[1]] - R[a[0]]
    gap_b = R[b[1]] - R[b[0]]
    out = []
    if gap_a == gap_b and a[0] != b[0]:
        # same-gap span, e.g. T9s-54s
        i1, i2 = R[a[0]], R[b[0]]
        for i in range(min(i1, i2), max(i1, i2) + 1):
            j = i + gap_a
            if j < 13:
                out.append(RANKS[i] + RANKS[j] + suf)
    else:
        # same high card, low card span: ATs-AJs
        hi = a[0]
        j1, j2 = R[a[1]], R[b[1]]
        for j in range(min(j1, j2), max(j1, j2) + 1):
            out.append(hi + RANKS[j] + suf)
    return out


def parse_range(s):
    out = set()
    for tok in s.split(","):
        for h in _expand_token(tok):
            out.add(h)
    return out


def range_pct(hands):
    return round(100.0 * sum(combos(h) for h in hands) / 1326, 1)


# ---------------------------------------------------------------------------
# 首入開池範圍（剝削型）
#   依據：池子 BB 面對開池棄牌 67%、SB/BB 3-bet 少且多為價值 → 後位可以開很寬；
#   早位保持偏緊，因為多人底池、抽水高、後面 4 個人。
# ---------------------------------------------------------------------------
OPEN = {
    "UTG": "44+, A2s+, K6s+, Q9s+, J9s+, T9s, 98s, ATo+, KTo+, QJo",  # 【2026-11-11 GTO Wizard＋池子鎖定】舊：66+, A9s+, KTs+, QTs+, JTs, T9s, 98s, AJo+, KQo, KJo　【2026-10-26 掃描】拿掉 A5s-A4s（原為 4-bet 詐唬用，v1 不 4-bet 詐唬；A5s 61 手 −2.1±1.0）；加 KJo（192 手 +0.77±0.25）
    "MP":  "33+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo, QJo",  # 【2026-11-11 GTO Wizard＋池子鎖定】舊：55+, A6s+, A5s-A2s, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KTo+, QJo　【2026-10-26 掃描】22-44 改 55+（44 41 手 −1.0±0.45，33/22 也負）；加 A6s（84 手 +1.7±0.7）、KTo（156 手 +0.8±0.5）
    "CO":  "22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A4o+, K9o+, Q9o+, J9o+, T9o",  # 【2026-11-11 GTO Wizard＋池子鎖定】舊：22+, A2s+, KTs+, K9s-K7s, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, A9o+, KTo+, QTo+, JTo　【2026-10-28】KTs 加回（KTo、K9s–K7s 都開，KTs 不可能比它們差；79 手 −2.9±1.6 視為雜訊）。【2026-10-26 掃描】曾拿掉 KTs
    "BTN": "22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o+, K3o+, Q5o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o",  # 【2026-11-19 鎖定重做 B 版】約 67%：同花全開＋K4o、K3o、Q7o–Q5o、J7o、86o、76o、65o（鎖定 81%，EV 0.10–0.15 的不同花先不加）。舊：22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K5o+, Q8o+, J8o+, T7o+, 97o+, 87o　# 【2026-11-11 GTO Wizard＋池子鎖定】舊：22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o
    "SB":  "22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o+, K2o+, Q2o+, J2o+, T4o+, 95o+, 85o+, 74o+, 63o+, 53o+",  # 【2026-11-19 鎖定重做 B 版】約 86%，只棄 T3o、T2o、94o–92o、84o–82o、73o、72o、62o、52o、43o、42o、32o（鎖定：全開，最差 72o +0.48）。舊：22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 93s+, 84s+, 74s+, 63s+, 52s+, 43s, A2o+, K3o+, Q5o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o　# 【2026-11-11】改成固定開 2bb、約 65%。舊：22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o（約 50%）
}

OPEN_NOTES = {
    "UTG": "【2026-11-11 GTO Wizard＋池子鎖定】GTO 開 19%、鎖池子 BB 反應後 20.5%；你實際開 20.6%。表改成約 20%（舊表 12.5% 依 NL5 小樣本，已不符實際打法）。 實測（2026-10-11）：UTG 表外開池被後位單跟 52 手 −315 bb（−6/手），表內 99 手 −88 bb（其中三手違規 −106）；GTO 開 16%，表維持 12% 是對池子前位 3-bet 純價值、後位跟得強的剝削。後面還有 5 個人，池子早位 3-bet 幾乎純價值（QQ+/AK），所以只開能承受被 3-bet 的牌。A5s/A4s 是用來偶爾 4-bet 詐唬的。小對子 22–55 不開：全庫 UTG 開 22–77 共 83 手 −80 bb，被 3-bet 29%、只有 41% 看到翻牌（2026-10-06 改成 66+）。",
    "MP":  "【2026-11-11 GTO Wizard＋池子鎖定】GTO 23%、鎖定後 25.5%；你實際 24.3%。表改成約 25%：補 33–44、K5s、Q8s、J8s、T8s、97s、A9o、QTo、JTo。 加入所有對子與更多同花 Ax、同花連牌；不同花只留 ATo+、KJo+、QJo。",
    "CO":  "【2026-11-11 GTO Wizard＋池子鎖定】GTO 29%、鎖定後 44%（多出來的牌 EV 幾乎 0）；EV ≥ 0.05bb 約 33%。補 K2s–K6s、Q6s–Q7s、J7s、T7s、A5o–A8o、K9o；對愛 3-bet 的 BTN（橘／紅）拿掉 A5o–A7o、K9o。 實測（2026-10-11）：你實際開 24–34%，表 26.4% 剛好，照表。CO 開池時 SB 棄 85%、BB 棄 67%，兩個都棄 57%。後面只剩 BTN 和盲注，BB 棄牌 67%，可以開 28% 左右。同花隔一張（97s、86s、75s）開得起，但翻牌沒中要放棄。",
    "BTN": "【2026-11-11 GTO Wizard＋池子鎖定】池子 BB 面對 BTN 棄 60%（GTO 35%）。GTO 開 41%、鎖定後 84%（上限）；EV ≥ 0.1bb 約 56%。新加：J2s–J3s、T2s–T5s、94s、84s、K5o、K6o、T7o、97o、87o。BB 是淺綠／綠（不棄）時回到約 45%。 實測（2026-10-11）：你實際只開 30–38%，表 48.7%、GTO 43%、池子 38%；盲注面對 BTN 開池 SB 棄 83%、BB 棄 64%，兩個都棄 53%，先補到 43% 再考慮更寬。池子對 BTN 開池的 3-bet 率低、BB 棄 67%，開 49% 左右是有利可圖的。注意：K7o、Q8o、J8o 這種牌翻後只打一對＋放棄，不要 3 條街詐唬。",
    "SB":  "【2026-11-11 決定】SB 固定開 2bb、範圍約 65%：池子 BB 面對 2bb 棄 52%（回本線 50%），面對 3bb 棄 62%（回本線 62.5%），所以 2bb 比較划算；GTO Wizard 鎖池子後這些牌開池 EV 都 ≥ +0.33bb。BB 是愛 3-bet 的橘／紅標，或很少棄的淺綠／綠標時，收回到約 50%（舊表）。 【2026-11-11 GTO Wizard＋池子鎖定】GTO（2bb）48.7%、鎖定後 100%；你大多開 2.5bb，所以表維持約 50%。若改成固定開 2bb，可放寬到約 65%（K3o+、Q5o+、J7o+、T7o+、97o+、86o+、76o、65o，同花幾乎全開）。 全棄到 SB 時對 BB 加注（不 limp）。BB 棄牌率高，開 50%。SB 開池被 BB 3-bet 時 OOP，小牌一律棄。",
}

# ---------------------------------------------------------------------------
# 面對 3-bet 決策表
#   池子特性：3-bet 範圍窄且線性（價值為主）、面對 4-bet 很少棄真正的價值牌、翻後不會用空氣加注。
#   → 4-bet 只用 QQ+/AK，尺寸 2.2–2.5 倍 3-bet，不 4-bet 全下。被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄（不分對手）。
#   → 跟注要靠「有位置」與「能中大牌」：IP 才跟同花連牌與中對子；OOP 只跟 JJ/TT/AQs。
#   → 小對子 22–66 不管在哪裡一律棄（隱含賠率不夠，抽水高）。
# ---------------------------------------------------------------------------
VS3B_TIERS = {
    # 我在早位/中位開池，被後面的非盲注位置 3-bet（對手範圍最緊）
    "oop_tight": {
        "4bet": "KK+, AKs, AKo",
        "call": "QQ, JJ, AQs, KQs",
        "note": "【2026-11-20 鎖定】UTG／MP 開池被有位置的人 3-bet（6bb）：池子 3-bet 7–9% 且偏強，鎖定解（MP 對 BTN bac23b9f、MP 對 CO a750a10d、UTG 對 BTN 5e09b8b8、UTG 對 CO 7d54adb4）只有 QQ（+0.9～3.0）、AQs（+0.2～0.7）、JJ／KQs（MP +0.15～0.57，UTG 是 0）跟注有賺；TT 以下、AJs、同花連張都是 0。QQ 可跟可 4-bet。 舊表：4-bet QQ+, AKs, AKo／跟 JJ, TT。以下為舊註：【2026-10-19】OOP 面對 IP 3-bet 改成「4-bet or fold，只留 JJ/TT 跟注」：全庫 1,826 手我開池被有位置玩家 3-bet，跟注 −2.35/手比直接棄 −2.15 還差；JJ–TT 跟 −0.5 是唯一贏過棄牌的牌組，AQ/AJs/KQs 跟 −5.6、4-bet −3.9、棄 −2.2，99 以下跟 −5.9。深籌碼 ≥150bb 跟注 −4.5，JJ/TT 也棄。不加 4-bet 詐唬（池子面對 4-bet 只棄 51%）。以下為舊註： 對手在你後面 3-bet 而且不是盲注：這是池子最緊的 3-bet 範圍（多為 JJ+/AQs+）。99 以下、AJs、KQs 都棄；AQo 也棄。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。 【2026-10-13】OOP 4-bet 實測 AK −9.5、AQ/AJ/KQ −16、JJ–99 −17（樣本 6–21 手，誤差大），維持只 4-bet QQ+/AK，其餘跟注或棄。",
    },
    # 我在 MP/CO 開池，被 BTN 3-bet（BTN 3-bet 稍寬，但我還是 OOP）
    "oop_btn": {
        "4bet": "QQ+, AKs, AKo",
        "call": "JJ-66, AQs, AJs, ATs, KQs, KJs, KTs, QJs, AQo",
        "note": "【2026-11-20 鎖定】只給 CO 開池被 BTN 3-bet 用（MP 改用 oop_tight）。鎖定解 bcf2093c：55–22、QTs、JTs、J9s、T9s–54s 跟注 EV 0–0.04 → 拿掉；66 +0.09、77 +0.13、88 +0.24、99 +0.36、TT +0.84、KTs +0.14、QJs +0.11、AQo +0.11 留著。 舊表：4-bet QQ+, AKs, AKo／跟 JJ-22, AQs, AJs, ATs, KQs, KJs, KTs, QJs, QTs, JTs, J9s, T9s, 98s, 87s, 76s, 65s, 54s, AQo。以下為舊註：【2026-11-11 GTO Wizard＋池子鎖定】情境 5：BTN 3-bet 只到 6–7bb 時，GTO 只棄 55%、鎖池子後棄 50%，你棄 80%（最大漏洞）。這張表的跟注只適用 3-bet ≤ 7bb；8bb 以上拿掉 22–55 與同花連張；9bb 以上回到只跟 JJ、TT。4-bet 維持 QQ+／AK（GTO 另有 KQs，不做）。舊表跟注：JJ, TT。 【2026-10-19】OOP 面對 IP 3-bet 改成「4-bet or fold，只留 JJ/TT 跟注」：全庫 1,826 手我開池被有位置玩家 3-bet，跟注 −2.35/手比直接棄 −2.15 還差；JJ–TT 跟 −0.5 是唯一贏過棄牌的牌組，AQ/AJs/KQs 跟 −5.6、4-bet −3.9、棄 −2.2，99 以下跟 −5.9。深籌碼 ≥150bb 跟注 −4.5，JJ/TT 也棄。不加 4-bet 詐唬（池子面對 4-bet 只棄 51%）。以下為舊註： BTN 的 3-bet 比早位寬一點，可以多跟 99、AJs、KQs，但你是 OOP，翻後沒中頂對以上就放棄，不要 check-call 兩條街。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。 【2026-10-13】OOP 4-bet 實測 AK −9.5、AQ/AJ/KQ −16、JJ–99 −17（樣本 6–21 手，誤差大），維持只 4-bet QQ+/AK，其餘跟注或棄。",
    },
    # 我在 UTG/MP 開池，被 SB/BB 3-bet（我 IP，但盲注對早位 3-bet 偏緊）
    "ip_blinds_early": {
        "4bet": "KK+, AKs, AKo",
        "call": "QQ, AQs",  # 【2026-10-25 v1】舊：JJ, TT, 99, 88, AQs, AJs, KQs, JTs, T9s, AQo
        "note": "【2026-11-20 鎖定】UTG／MP 開池被 SB 3-bet（9bb）：鎖定解 MP 4315ddd3（QQ 跟 +1.66、AQs 跟 +0.31、JJ 0）、UTG 3b99d522（只有 AA／KK／AK；QQ、AQs 是 0，跟不跟都不虧）。JJ–88、AJs、ATs、同花連張都是 0 → 拿掉。 舊表：4-bet QQ+, AKs, AKo／跟 JJ, TT, 99, 88, AQs, AJs, ATs, T9s, 98s, 87s, 76s, 65s。以下為舊註：【2026-11-02】有位置跟 3-bet 加 AJs/ATs（38 手 −0.7 vs 棄 −2.2）與 T9s–65s（169 手 +2.35）；同花高張 KQs/KJs/QJs/KTs/QTs/JTs 跟注 134 手 −5.0，維持棄。3-bet >11bb 時拿掉 88 與同花連張。盲注對早位開池的 3-bet 也偏緊，但你有位置，可以跟中對子與同花大牌看翻牌。翻後對手 c-bet 過高但轉牌棄牌多，浮動一次是有利的。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。 【實驗 2026-10-13】對確認高頻 3-bet（3-bet ≥ 9% 且機會 ≥ 20）的對手，IP 可試 4-bet JJ–TT 與 A5s–A4s；先累積樣本（每格 ≥ 30 手）再決定，範圍表不改。",
    },
    # 我在 CO/BTN 開池，被 SB/BB 3-bet（我 IP，盲注對後位 3-bet 最寬）
    "ip_blinds_late": {
        "4bet": "JJ+, AKs, AKo",
        "call": "TT, AQs, AJs, ATs, KQs, KJs, KTs, AQo",  # 【2026-10-25 v1】舊：JJ-77, AQs, KQs, AJs, QJs, JTs, T9s, 98s, 87s, AQo
        "note": "【2026-11-20 鎖定】CO／BTN 開池被 SB 3-bet（10bb）：鎖定解 35681baf（BTN 對 SB）跟注 AQs +1.17、AJs +0.49、TT +0.46、KQs +0.38、KJs +0.19、KTs +0.10、ATs／AQo +0.05；99、88、T9s–65s 是 0 → 拿掉。JJ 改 4-bet：池子 SB 被 4-bet 棄 54%（n963）、跟的多是 JJ／TT／99／AQ，鎖他反應的解 f978d6e3 4-bet +7.4 vs 跟 +4.4；你自己 JJ 跟 n116 +1.3、4-bet n37 +2.1（分不出來）。 舊表：4-bet QQ+, AKs, AKo／跟 JJ, TT, 99, 88, AQs, AJs, ATs, T9s, 98s, 87s, 76s, 65s。以下為舊註：【2026-11-02】有位置跟 3-bet 加 AJs/ATs（38 手 −0.7 vs 棄 −2.2）與 T9s–65s（169 手 +2.35）；同花高張 KQs/KJs/QJs/KTs/QTs/JTs 跟注 134 手 −5.0，維持棄。3-bet >11bb 時拿掉 88 與同花連張。【2026-10-17】拿掉 ATs、KJs，加回 98s、87s。原理：跟 3-bet 要用「沒中就走、中了拿整疊」的牌（小對、同花連牌），兩張高牌中頂對被 AK/AQ/QQ 壓制、沒中是空氣（9/15 起 KQs −9.8、KJs −9.0、QJs −11、JTs −17、ATs −11 bb/手；T9s +13、98s +6、87s +9、88 +11）。KQs、AJs、QJs、JTs、AQo 只對 3-bet ≥ 9% 的對手跟，對緊 3-bettor 棄。【2026-10-16】跟注範圍縮小：拿掉 66、98s、A5s-A4s、KQo。實測 CO/BTN 開池被盲注 3-bet 後跟注 238 手平均 −4.06 bb（±2.0），直接棄牌是 −2.23 bb；池子不分位置跟 3-bet 都約 −2.4 bb/手，位置補不回來。【實驗】有位置被盲注 3-bet 時 AK 可改跟注，累積 30 手再比較（備註標 AKC）。盲注面對後位偷盲的 3-bet 最寬，你 IP 可以跟最多牌。66/77 靠中 set，A5s/A4s 靠位置與可玩性；55 以下與其他同花連牌還是棄（抽水高）。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。 【實驗 2026-10-13】對確認高頻 3-bet（3-bet ≥ 9% 且機會 ≥ 20）的對手，IP 可試 4-bet JJ–TT 與 A5s–A4s；先累積樣本（每格 ≥ 30 手）再決定，範圍表不改。",
    },
    # 2026-10-23：我在 UTG/MP 開池，被 BB 3-bet（BB 的 3-bet 比 SB 緊）
    "ip_bb_early": {
        "4bet": "KK+, AKs",
        "call": "",  # 【2026-10-25 v1】舊：JJ, TT, 99, 88, AQs, AJs, JTs, T9s, AQo
        "note": "【2026-11-20 鎖定】UTG／MP 開池被大盲 3-bet（11bb）：池子大盲對前位 3-bet 只有 4–5%，鎖定解 b6bed37b、39e16456 只有 AA、KK、AKs 有賺；QQ、AKo EV 0（跟或棄都不虧，表上先棄）。樣本約 130 手攤牌，偏少。 舊表：4-bet QQ+, AKs, AKo／跟 JJ, TT, 99, 88, AQs, AJs, ATs, T9s, 98s, 87s, 76s, 65s。以下為舊註：【2026-11-02】有位置跟 3-bet 加 AJs/ATs（38 手 −0.7 vs 棄 −2.2）與 T9s–65s（169 手 +2.35）；同花高張 KQs/KJs/QJs/KTs/QTs/JTs 跟注 134 手 −5.0，維持棄。3-bet >11bb 時拿掉 88 與同花連張。【2026-10-23】被 BB 3-bet 另成一格（被 SB 3-bet 維持原表）。池子 BB 對 CO/BTN 3-bet 7.8%（32,193 次），攤牌 QQ+/AK 38%；SB 10.1%、31%，BB 範圍較緊。Hero 有位置跟 BB 3-bet 平均約 −5.4 bb vs 棄 −2.1；77 −18.1±10.6（14 手）、KQs −17.4±8.2（8 手）拿掉。JJ −11.8±5.4（18）、TT −11.0±10.0（13）樣本小，先保留觀察。對 SB 3-bet 跟注是賺的（同花連張 +3.96±3.04），不跟著收緊。 4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。",
    },
    # 2026-10-23：我在 CO/BTN 開池，被 BB 3-bet
    "ip_bb_late": {
        "4bet": "QQ+, AKs, AKo",
        "call": "JJ, TT, 99, 88, AQs, AJs, ATs, T9s, 98s, 87s, 76s, 65s",  # 【2026-11-19 鎖定（解 9d1f470c，BTN 被池子 BB 3-bet 10bb）】JJ 跟 +0.22、AQs 跟 +0.64、AK 4-bet≈跟；TT–88、ATs、AJs、T9s–65s 跟注 −0.07～+0.05＝打平，你的實測同花連張 +2.35 → 不改；A2s–A5s 跟 −0.09～−0.29 → 棄（對 10bb 以上不加）；AQo/AJo/KQo 跟為負。 【2026-10-28】JJ/TT 加回：99/88 跟、JJ/TT 棄不合理；88–JJ 合計 42 手 −6.2 vs 棄 −2.2（誤差約 ±4，觀察到 80 手）；主要漏洞是翻牌一張高張比你大時棄 58%（跟注 +8.2）。【2026-10-26 掃描】曾把 JJ/TT 移出：對 BB 3-bet 表內跟注 46 手 −7.0±4.3 vs 棄 −2.2；JJ 13 手 −18.1±7.4、TT 9 手 −16。BB 3-bet 範圍最緊（QQ+/AK 38%），JJ/TT 翻牌掉 A/K 就放，實現不了權益。累積 30 手再評估是否加回。  # 【2026-10-25 v1】舊：JJ-88, AQs, AJs, QJs, JTs, T9s, 98s, 87s, AQo
        "note": "【2026-11-02】有位置跟 3-bet 加 AJs/ATs（38 手 −0.7 vs 棄 −2.2）與 T9s–65s（169 手 +2.35）；同花高張 KQs/KJs/QJs/KTs/QTs/JTs 跟注 134 手 −5.0，維持棄。3-bet >11bb 時拿掉 88 與同花連張。【2026-10-23】被 BB 3-bet 另成一格（被 SB 3-bet 維持原表）。池子 BB 對 CO/BTN 3-bet 7.8%（32,193 次），攤牌 QQ+/AK 38%；SB 10.1%、31%，BB 範圍較緊。Hero 有位置跟 BB 3-bet 平均約 −5.4 bb vs 棄 −2.1；77 −18.1±10.6（14 手）、KQs −17.4±8.2（8 手）拿掉。JJ −11.8±5.4（18）、TT −11.0±10.0（13）樣本小，先保留觀察。對 SB 3-bet 跟注是賺的（同花連張 +3.96±3.04），不跟著收緊。 KQs、AJs、QJs、JTs、AQo 只對 3-bet ≥ 9% 的對手跟。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。",
    },
    # 我在 SB 開池，被 BB 3-bet（OOP，但 BB 的 3-bet 範圍寬）
    "sb_vs_bb": {
        "4bet": "JJ+, AKs, AKo, AQs, AJs, KQs, KJs",
        "call": "",  # 【2026-11-10】加回 AJs/KQs：全級別 589 手，AJs 跟 5 手 +3.8 vs 棄 −2.5、KQs 跟 3 手 +13.0 vs 棄 −2.8；88 跟 7 手 −4.9 vs 棄 −2.8、99 跟 −16 → 99 以下仍棄。【2026-10-25 v1】舊：JJ, TT, AQs, AJs, KQs, AQo
        "note": "【2026-11-20 鎖定】SB 開池被大盲 3-bet（6bb）：鎖定解 12ac28b1／2bfc1f88 兩版跟注都是 0%，只 4-bet 或棄。4-bet：JJ +1.05、AQs +0.83、KQs +0.62、AJs +0.27、KJs +0.22；TT、AQo 是 0（鎖他被 4-bet 反應時 +0.6／+1.1，可選）。 舊表：4-bet QQ+, AKs, AKo／跟 JJ, TT, AQs, AJs, KQs。以下為舊註：【2026-10-19】拿掉 99–77、ATs、KJs：SB 開池被 BB 3-bet，99–77 跟注 −9.9/手比棄 −3.0 差；AQs/AJs/KQs/AQo 跟注 −0.5 比棄好、保留（樣本 10 手）。深籌碼 ≥150bb 只跟 JJ/TT。以下為舊註： BB 對 SB 開池的 3-bet 最寬，但 4-bet 仍只用 QQ+/AK（AQs 改跟注）。跟注後你 OOP，只用頂對＋以上繼續；小同花連牌全部棄，因為翻後沒有位置很難實現權益。4-bet 尺寸 2.2–2.5 倍 3-bet，不全下；被 5-bet 全下：AA/KK 跟；QQ 有效 ≤120bb 跟（對深藍、深綠、黃棄），>120bb 棄；AK 棄。 【2026-10-13】OOP 4-bet 實測 AK −9.5、AQ/AJ/KQ −16、JJ–99 −17（樣本 6–21 手，誤差大），維持只 4-bet QQ+/AK，其餘跟注或棄。",
    },
}

# ---------------------------------------------------------------------------
# 擠壓 3-bet（開池 + ≥1 跟注之後的 3-bet）
#   實測（2026-10-11，全庫）：擠壓 209 手 +1427 bb（+6.8/手），翻前直接拿下 52%；
#   開池者面對擠壓棄 65%（面對一般 3-bet 53%）。BTN +14.2/手、SB +10.2/手、BB +4.6/手。
#   尺寸＝開池 ×3 ＋ 每個跟注者 1 倍；被 4-bet 一律棄（除 QQ+/AK 照 VS4B）；詐唬只用同花 Ax。
#   對 UTG/MP 開池者（面對 3-bet 只棄 44–48%）純價值。
# ---------------------------------------------------------------------------
SQUEEZE_TIERS = {
    "vs_late": {  # 開池者 CO/BTN/SB ＋ ≥1 跟注，我在 BTN/SB/BB
        "3bet": "99+, AQs+, AJs, KQs, AQo+",  # 【2026-10-25 v1】舊含 A9s-A2s
        "note": "開池者面對擠壓棄 65%，底池多了跟注者的死錢，擠壓 8%。【2026-11-20】不做詐唬擠壓（A 小同花對後位 +1.5／14 手、對前位 −8.3／18 手）；尺寸至少開池的 5 倍多（2bb 開池擠到 11–12bb，每多一個跟注者 +2bb；池子全棄率 >5 倍 63%／≤4 倍 33%）。價值 99+/AJs+/AQo+；被 4-bet 除 QQ+/AK 全棄。BB 面對開池＋跟注不要平跟中等牌（KJo/QJo/ATo/同花連張），擠壓或棄。",
    },
    "vs_early": {  # 開池者 UTG/MP ＋ ≥1 跟注，我在任何位置
        "3bet": "QQ+, AKs, AKo, AQs",
        "note": "早位開池者面對 3-bet 只棄 44–48%，擠壓純價值，不加詐唬；【2026-11-20】尺寸同樣至少 5 倍多（全棄率 >5 倍 49%／≤4 倍 23%）。CO 擠壓實測 5 手 −20 bb，樣本小。",
    },
}


def squeeze_tier(opener_pos):
    return "vs_early" if opener_pos in ("UTG", "MP") else "vs_late"


def squeeze_chart(opener_pos):
    tier = squeeze_tier(opener_pos)
    t = SQUEEZE_TIERS[tier]
    three = parse_range(t["3bet"])
    act = {h: ("3bet" if h in three else "fold") for h in all169()}
    n3 = sum(combos(h) for h in three)
    return {"opener": opener_pos, "tier": tier, "note": t["note"],
            "three_pct": round(100.0 * n3 / 1326, 1), "fold_pct": round(100.0 * (1326 - n3) / 1326, 1), "action": act}


POS_ORDER = ["UTG", "MP", "CO", "BTN", "SB", "BB"]


def vs3b_tier(hero_pos, villain_pos):
    """Return tier key for hero opening at hero_pos and being 3-bet by villain_pos."""
    if hero_pos == "SB":
        return "sb_vs_bb"
    if villain_pos == "BB":
        return "ip_bb_early" if hero_pos in ("UTG", "MP") else "ip_bb_late"
    if villain_pos == "SB":
        return "ip_blinds_early" if hero_pos in ("UTG", "MP") else "ip_blinds_late"
    if villain_pos == "BTN":
        return "oop_btn" if hero_pos == "CO" else "oop_tight"  # 2026-11-20：MP 被 BTN 3-bet 改用緊的那張
    return "oop_tight"


def vs3b_pairs():
    """All (hero_pos, villain_pos) combos where villain acts after hero."""
    out = []
    for i, hp in enumerate(POS_ORDER[:-1]):
        for vp in POS_ORDER[i + 1:]:
            out.append((hp, vp))
    return out


def open_chart(pos):
    hands = parse_range(OPEN[pos])
    return {"pos": pos, "range": sorted(hands, key=lambda h: (RANKS.index(h[0]), RANKS.index(h[1]))),
            "pct": range_pct(hands), "note": OPEN_NOTES[pos],
            "action": {h: ("open" if h in hands else "fold") for h in all169()}}


def vs3b_chart(hero_pos, villain_pos):
    tier = vs3b_tier(hero_pos, villain_pos)
    t = VS3B_TIERS[tier]
    four = parse_range(t["4bet"])
    call = parse_range(t["call"]) - four
    opn = parse_range(OPEN[hero_pos])
    act = {}
    for h in all169():
        if h not in opn:
            act[h] = "na"  # 不在開池範圍內，不會遇到這個情境
        elif h in four:
            act[h] = "4bet"
        elif h in call:
            act[h] = "call"
        else:
            act[h] = "fold"
    n_open = sum(combos(h) for h in opn)
    n_cont = sum(combos(h) for h in opn if h in four or h in call)
    return {"hero": hero_pos, "villain": villain_pos, "tier": tier, "note": t["note"],
            "four_pct": round(100.0 * sum(combos(h) for h in opn if h in four) / n_open, 1),
            "call_pct": round(100.0 * sum(combos(h) for h in opn if h in call) / n_open, 1),
            "fold_pct": round(100.0 * (n_open - n_cont) / n_open, 1),
            "action": act}


# ---------------------------------------------------------------------------
# 面對開池（前面剛好一次加注、中間沒人跟注）的決策表：3-bet / call / fold
#   池子特性：面對 3-bet 棄牌 63%，所以盲注位的詐唬 3-bet（A5s-A2s 這類）是有利的；
#   對手 c-bet 過高但轉牌棄牌多 → 有位置跟注（IP）比 OOP 跟注值錢很多；
#   SB 不要平跟（OOP + 後面還有 BB），3-bet 或棄；BB 面對後位開池要多守。
# ---------------------------------------------------------------------------
VSOPEN_TIERS = {
    'btn_vs_utg': {
        "3bet": '99+, AQs+, AJs, ATs, KQs, KJs, KTs, QJs, AQo+',
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。【2026-10-23】22–44 跟 UTG 16 次 −2.87±1.56，暫拿掉觀察；與 10/17 實測（22–66 +0.5）衝突，累積 50 次再評估。 【2026-10-17 BTN 專用表】依 solver（BTN vs UTG 防守 16%、vs MP 21%、vs CO 25%）折衷到約三分之二，加的牌全是同花、能成 set／順／花的：22-44 靠 set（實測 22-66 +0.5/手、33 +2.7，有效 ≥100bb 才跟）、A5s-A2s 堅果花＋輪子、T9s/98s（T9s +8.6、98s +0.7）；不加 65s/54s（−1.5）、非同花高張（10/11、10/12 實測表外非同花是負的）。3-bet 不變、不加詐唬（CO 開池被 3-bet 只棄 60%）。打 5,000 手後檢視新加的牌，再決定要不要走完到 solver 寬度。 BTN 面對 UTG 開池：原 ip_vs_utg 跟注加 44-22、T9s、98s、A5s-A4s。',
    },
    'btn_vs_mp': {
        "3bet": '88+, AQs+, AJs, ATs, KQs, KJs, KTs, QJs, QTs, JTs, AQo+',
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。【2026-10-17 BTN 專用表】依 solver（BTN vs UTG 防守 16%、vs MP 21%、vs CO 25%）折衷到約三分之二，加的牌全是同花、能成 set／順／花的：22-44 靠 set（實測 22-66 +0.5/手、33 +2.7，有效 ≥100bb 才跟）、A5s-A2s 堅果花＋輪子、T9s/98s（T9s +8.6、98s +0.7）；不加 65s/54s（−1.5）、非同花高張（10/11、10/12 實測表外非同花是負的）。3-bet 不變、不加詐唬（CO 開池被 3-bet 只棄 60%）。打 5,000 手後檢視新加的牌，再決定要不要走完到 solver 寬度。 BTN 面對 MP 開池：原 ip_vs_mp 跟注加 33-22、A9s、A5s-A2s、98s、87s。',
    },
    'btn_vs_co': {
        "3bet": '77+, AQs+, AJs-A8s, A5s, KQs, KJs, KTs, K9s, QJs, QTs, JTs, AQo+, AJo, KQo',  # 【2026-11-03】加 QJs（QTs/JTs 已在 3-bet、QJs 漏掉；實測 3-bet 5 手 +27.6 vs 跟 9 手 −20.8）與 A5s–A2s 詐唬（實測 56 手幾乎全 3-bet，約打平）  # 【2026-10-28】QTs、JTs 由棄改 3-bet（Q9s/J9s 跟注，QTs 3-bet +6.2 vs 跟 −5.8）
        #  # 【2026-10-27】加 ATs、KJs；【2026-10-25 v1】舊 KJs+
        "call": '',  # 【2026-10-27】拿掉 QTs、JTs，ATs 改 3-bet
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。【2026-10-27】BTN 平跟 CO 的同花高張全庫 69 手 −2.6±1.3（QTs −5.8、ATs −4.6、JTs −2.8），同樣牌 3-bet 83 手 +1.1；solver 也是 BTN 對 CO 以 3-bet 為主（約 12% vs 平跟 5%）、高張 3-bet、小對子與同花連張平跟；BTN vs CO 被 3-bet 棄 60%、4-bet 0%。ATs、KJs 改 3-bet，QTs、JTs 改棄。 【2026-10-17 BTN 專用表】依 solver（BTN vs UTG 防守 16%、vs MP 21%、vs CO 25%）折衷到約三分之二，加的牌全是同花、能成 set／順／花的：22-44 靠 set（實測 22-66 +0.5/手、33 +2.7，有效 ≥100bb 才跟）、A5s-A2s 堅果花＋輪子、T9s/98s（T9s +8.6、98s +0.7）；不加 65s/54s（−1.5）、非同花高張（10/11、10/12 實測表外非同花是負的）。3-bet 不變、不加詐唬（CO 開池被 3-bet 只棄 60%）。打 5,000 手後檢視新加的牌，再決定要不要走完到 solver 寬度。 BTN 面對 CO 開池（池子約 26%，寬）：原 ip_vs_co 跟注加 A5s-A2s、K9s、Q9s、J9s、87s、76s、KJo。',
    },
    'mp_vs_utg': {
        "3bet": 'TT+, AQs+, AJs, ATs, KQs, KJs, AQo+',
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。【2026-10-27 MP 專用表】MP 平跟 UTG 的同花高張全庫 50 手 −3.5±2.3（QJs −12.3、KQs −6.1、KTs −3.2），被 squeeze 32%（後面還有 4 人）；對子 44 手 +0.9；理論：後面有人會 squeeze 時平跟是死的，抽水高時面對前位開池入池少 25–35%、少的是平跟。只平跟 JJ-77、AJs；CO 對 UTG 繼續用 ip_vs_utg（同花高張 +2.9）。',
    },
    'ip_vs_utg': {
        "3bet": '99+, AQs+, AJs, ATs, KQs, KJs, KTs, QJs, AQo+',
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。我在 MP/CO/BTN 面對 UTG 開池（池子約 12%）：純價值 3-bet，中對子與同花大牌跟注。原 ip_vs_early：2026-10-11 AQo 改成 3-bet：有位置對 UTG/MP 實測 AQo 3-bet 88 手 ±0.0/手（平跟只有 1 手樣本），池子 UTG/MP 面對 3-bet 棄 46%，AQo 壓制其跟注範圍的 AJ/KQ/AT；被 4-bet 一律棄。TT 平跟 +2.2 vs 3-bet −6.2、KQs 平跟 +7.1 vs 3-bet +2.6，維持平跟。2026-10-11 實測：CO/BTN 平跟早位開池，同花大牌 +5.8/手、77–99 +3.0/手、22–66 +0.5/手；同花連張是輸的（54s–87s −2.6/手、98s–JTs −5.6/手），T9s/98s 移出跟注。池子早位開池者面對 3-bet 只棄 44–48%（CO 56%、BTN 67%），詐唬 3-bet 無效，純價值。早位開池範圍緊（約 13–19%），3-bet 只用 QQ+/AK/AQs 打價值；有位置可以用中對子與同花大牌跟注看翻牌（對手 c-bet 多、轉牌棄得多，浮動一次有利）。AJo/KQo 直接棄。實測 BTN 面對早位開池，表外 3-bet（AQo/KQo/AJo/KJo/QJo、99、A5s 等）162 手共 −215 bb，表內 85 手 +532 bb；這些牌要嘛跟注、要嘛棄，不 3-bet，99 一律跟注。',
    },
    'ip_vs_mp': {
        "3bet": '99+, AQs+, AJs, ATs, KQs, KJs, KTs, QJs, AQo+',
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開池者被有位置 3-bet 只棄 40–50%，詐唬牌≈0，加中對子與同花大牌；跟注每手都低於 3-bet）。解編號檔 2026-11-20。舊註：【2026-11-03】有位置改成 3-bet or fold（刪掉平跟）：TT/JJ 平跟 +3.1 vs 3-bet +7.6；66–99 對前位 3-bet −1.55 改棄；AJs/ATs 3-bet −0.78 改棄；22–55 平跟 −0.7、同花連張 −0.04 改棄；改表前估計影響 0～+0.7 bb/100。舊表見 ranges.py.pre_3bfold1103。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。我在 CO/BTN 面對 MP 開池（池子約 19%）：比對 UTG 多 JJ 進 3-bet，跟注加 KTs/QTs/T9s/44 與 AJo/KQo。原 ip_vs_early：2026-10-11 AQo 改成 3-bet：有位置對 UTG/MP 實測 AQo 3-bet 88 手 ±0.0/手（平跟只有 1 手樣本），池子 UTG/MP 面對 3-bet 棄 46%，AQo 壓制其跟注範圍的 AJ/KQ/AT；被 4-bet 一律棄。TT 平跟 +2.2 vs 3-bet −6.2、KQs 平跟 +7.1 vs 3-bet +2.6，維持平跟。2026-10-11 實測：CO/BTN 平跟早位開池，同花大牌 +5.8/手、77–99 +3.0/手、22–66 +0.5/手；同花連張是輸的（54s–87s −2.6/手、98s–JTs −5.6/手），T9s/98s 移出跟注。池子早位開池者面對 3-bet 只棄 44–48%（CO 56%、BTN 67%），詐唬 3-bet 無效，純價值。早位開池範圍緊（約 13–19%），3-bet 只用 QQ+/AK/AQs 打價值；有位置可以用中對子與同花大牌跟注看翻牌（對手 c-bet 多、轉牌棄得多，浮動一次有利）。AJo/KQo 直接棄。實測 BTN 面對早位開池，表外 3-bet（AQo/KQo/AJo/KJo/QJo、99、A5s 等）162 手共 −215 bb，表內 85 手 +532 bb；這些牌要嘛跟注、要嘛棄，不 3-bet，99 一律跟注。',
    },
    'ip_vs_co': {
        "3bet": '99+, AQs+, AJs, KQs, AQo+',  # 【2026-10-25 v1】舊 KJs+
        "call": '88-22, ATs-A6s, KTs, QJs, QTs, JTs, T9s, 98s, AJo, KQo',
        "note": '2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。我在 BTN 面對 CO 開池（池子約 26%）。原 ip_vs_late：2026-10-11 依 GTO 對照：3-bet 價值加 99、KJs（6.0%），仍不加詐唬；跟注移除 87s/76s（CO/BTN 平跟小同花連張實測 64 手 −2.5/手），98s–JTs 對 CO 開池 14 手 +5.2 保留。後位開池範圍寬，3-bet 價值範圍放寬到 99+/AJs+/KJs+/AQo+，不做詐唬 3-bet（IP 詐唬 3-bet 實測是輸的，用跟注代替）。有位置可以跟很多牌，但翻後沒中就放棄。實測 BTN 面對 CO，表外 3-bet（KJo/AJo/ATo/KTs 等）110 手共 −69 bb，表內 103 手 +191 bb；對手棄牌率沒有因此變高，邊緣牌請跟注或棄牌。',
    },
    'sb_vs_utg': {
        "3bet": '99+, ATs+, KJs+, QJs, AQo+',  # 【2026-10-25 v1】舊含 A5s-A4s
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開 2bb 被 SB 3-bet 9–10bb：BTN 棄 71%、CO／MP 棄 60%；跟注每手都低於 3-bet；對手開 >2bb 要收緊）。解編號檔 2026-11-20。舊註：【2026-10-17】加 A5s-A4s 當少量詐唬 3-bet（盲注 OOP 兩極化，與 sb_vs_mp 一致；實測 SB A5s/A4s 3-bet 26 手 ±0，樣本少，打 5,000 手後檢視）。IP（BTN/CO/MP）維持不詐唬：IP A5s 3-bet 實測 33 手為負（CO −131bb）。以下為舊註： 2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。SB 面對 UTG：純價值，不放 A5s/A4s 詐唬（UTG 範圍緊、面對 3-bet 只棄 46%）。原 sb_vs_early：SB 面對早位開池：3-bet 或棄，不要平跟（OOP 而且後面還有 BB 可能 squeeze）。價值 TT+/AJs+/AQo+，A5s/A4s 少量詐唬。',
    },
    'sb_vs_mp': {
        "3bet": '88+, ATs+, KTs+, QTs+, JTs, AQo+, KQo',  # 【2026-10-25 v1】舊含 A5s-A4s
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開 2bb 被 SB 3-bet 9–10bb：BTN 棄 71%、CO／MP 棄 60%；跟注每手都低於 3-bet；對手開 >2bb 要收緊）。解編號檔 2026-11-20。舊註：2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。SB 面對 MP：價值同 UTG，加 A5s/A4s 少量詐唬。原 sb_vs_early：SB 面對早位開池：3-bet 或棄，不要平跟（OOP 而且後面還有 BB 可能 squeeze）。價值 TT+/AJs+/AQo+，A5s/A4s 少量詐唬。',
    },
    'sb_vs_co': {
        "3bet": '88+, ATs+, KTs+, QTs+, JTs, AQo+, KQo',  # 【2026-10-25 v1】舊含 A5s-A4s
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開 2bb 被 SB 3-bet 9–10bb：BTN 棄 71%、CO／MP 棄 60%；跟注每手都低於 3-bet；對手開 >2bb 要收緊）。解編號檔 2026-11-20。舊註：【2026-10-16】詐唬 3-bet 只留 A5s-A4s，拿掉 A3s-A2s（實測 SB/BB 用 A2s 3-bet 共 17 手平均為負，A2s–A5s 整體 −0.8～−1.2 bb/手）。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。SB 面對 CO（池子約 26%，面對 3-bet 棄 64%）：價值 88+/ATs+/AQo+，A5s-A2s 詐唬。原 sb_vs_late：2026-10-11 依 GTO 對照放寬到 9%（原 7.4%：加 77、A9s-A6s）。實測 SB 3-bet BTN 336 手 +1.4/手（對手棄 71%）、3-bet CO 185 手 +0.2/手（棄 64%），對 CO 偏價值。SB 對後位偷盲：3-bet 或棄。對手偷盲寬、棄 3-bet 高，但實測 77/ATs/KJs/QJs/JTs/AJo/KQo 這些邊緣牌 3-bet 是輸的，價值只用 88+/AJs+/AQo+，A5s-A2s 當詐唬。被 4-bet 時除了 QQ+/AK 全棄。對 HUD 4-bet ≥ 8% 的對手不做詐唬 3-bet。',
    },
    'sb_vs_btn': {
        "3bet": '77+, A2s+, K5s+, Q9s+, J9s+, T9s, ATo+, KTo+, QJo',  # 【2026-11-03】A5s–A2s 加回（SB 3-bet BTN 實測 +2.16/手，50 手）  # 【2026-10-25 v1】舊 A2s+
        "call": '',
        "note": '【2026-11-20 池子重鎖】3-bet 改用鎖定解 EV≥0.05 的牌（開 2bb 被 SB 3-bet 9–10bb：BTN 棄 71%、CO／MP 棄 60%；跟注每手都低於 3-bet；對手開 >2bb 要收緊）。解編號檔 2026-11-20。舊註：【2026-11-11 GTO Wizard＋池子鎖定】情境 1：鎖池子 BTN 反應（被 3-bet 棄 65／跟 26／4-bet 9）後 SB 3-bet 15.5%、跟 1.4%、棄 83%。中對子 55–99 與同花大牌（ATs、KTs、QTs、JTs）由棄改 3-bet；22–44 棄（EV −0.04～−0.08）；KJo、ATo EV≈0 不做。BTN 開 2.5bb 以上收回 TT+、AQ+、AJs、KQs。舊表：77+, ATs+, A5s-A2s, KQs, KJs, AQo+, KQo。 2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。SB 面對 BTN（池子約 49%，面對 3-bet 棄 71%）：價值放寬到 77+/KJs+/KQo，A2s+ 全部 3-bet。AJo/KJo/KTo 實測 3-bet 是輸的，仍棄。原 sb_vs_late：2026-10-11 依 GTO 對照放寬到 9%（原 7.4%：加 77、A9s-A6s）。實測 SB 3-bet BTN 336 手 +1.4/手（對手棄 71%）、3-bet CO 185 手 +0.2/手（棄 64%），對 CO 偏價值。SB 對後位偷盲：3-bet 或棄。對手偷盲寬、棄 3-bet 高，但實測 77/ATs/KJs/QJs/JTs/AJo/KQo 這些邊緣牌 3-bet 是輸的，價值只用 88+/AJs+/AQo+，A5s-A2s 當詐唬。被 4-bet 時除了 QQ+/AK 全棄。對 HUD 4-bet ≥ 8% 的對手不做詐唬 3-bet。',
    },
    'bb_vs_utg': {
        "3bet": 'QQ+, AKs, AKo',  # 【2026-10-25 v1】舊含 A5s-A4s（改跟）
        "call": 'JJ-22, AQs-A2s, K2s+, Q8s+, J7s+, T7s+, 96s+, 85s+, 75s+, 65s, 64s, 63s, 54s, 53s, 43s, AQo, AJo, ATo, KQo, KJo',
        "note": '【2026-11-20 鎖池子（解 704b2189）】池子 UTG 開 18%、面對大盲 3-bet 只棄 47% → 3-bet 只用 QQ+、AK（JJ、AQo 改跟），防守加寬到 26%（EV≥0.05）。 【2026-10-17】3-bet 加 A5s-A4s 詐唬（從跟注移出），盲注 OOP 兩極化；樣本少，打 5,000 手後檢視，IP 不跟進。以下為舊註： 2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。BB 面對 UTG（池子約 12%）：守約 18%。原 bb_vs_early：2026-10-12 跟注收緊：拿掉 66–22 與 86s/75s/65s/54s（BB 跟 UTG 開池實測 −1.34/手比棄還差，表內跟注 −1.13/手，55 −15.8/手、86s −9.2、76s −2.4；池子 UTG/MP 開池範圍緊，小對子和小同花連張沒有隱含賠率）。2026-10-11 3-bet 加 JJ/AQo（約 4.4%）：池子 UTG 開 18%/MP 21%、面對 3-bet 只棄 44–48%，JJ/AQo 對其開池範圍仍是價值 3-bet；被 4-bet 一律棄。GTO 對照：GTO 守 50–54%，表維持 19% 不追，因為跟 UTG 開池實測 −1.4/手、MP −0.7/手，而且 NL5 抽水重。BB 已經投了 1bb，面對早位 2.5bb 開池只要再補 1.5bb 就能看翻牌，整體守約 19%（3-bet 2.6% + 跟注 16%）；但 3-bet 只用 QQ+/AK，因為早位開池不會棄什麼。',
    },
    'bb_vs_mp': {
        "3bet": 'JJ+, AKs, AQs, AKo, AQo, KQs, KJs',  # 【2026-10-25 v1】舊含 A5s-A4s（改跟）
        "call": 'TT-22, AJs-A2s, KTs-K2s, QJs-Q2s, JTs-J8s, T9s-T8s, 98s-97s, 87s-85s, 76s-75s, 65s-64s, 54s-53s, 43s, AJo-A8o, KQo-KTo, QJo-QTo, JTo, 98o',  # 【2026-11-18b】KTs K9s 65s 54s 由 3-bet 移到跟注（池子 MP 面對 3-bet 只棄 43%，詐唬 3-bet 約 −1.5bb、跟注 0～+0.3；實戰本來就都跟）；3-bet 只留價值  # 【2026-11-18】拿掉 T7s T6s J7s J6s 96s 95s 84s 74s 63s 52s 42s 32s（池子鎖定 8 牌面解算器 EV＋自己資料兩邊都負，402→354 組）；Q5s-Q2s、QJo/QTo/JTo 等邊緣留  # 【2026-10-28】A8s、QJs、44 加回（A7s/A6s、QTs、33/22 都跟，較強的牌不該棄）。【2026-10-26 掃描】表內跟注 316 手 −2.07±0.93 比棄 −1 差：拿掉 KQo（25 手 −4.1）、A8s（−2.2）、64s（−2.1）、44（12 手 −2.3±0.7；22/33 留作 set-mine 觀察）；ATs −2.0±1.6 先留  # 【2026-10-25 BB】舊 ATo+, KJo+, JTo：表內 offsuit 高牌 vs MP 跟注每手 −1.3，拿掉 ATo、KJo、JTo
        "note": '【2026-11-11 GTO Wizard＋池子鎖定】情境 3：鎖池子 MP（開 22%、被 3-bet 11bb 棄 61／跟 30／4-bet 10）後 BB 3-bet 10%／跟 29%／棄 61%（GTO 棄 55%、你實際棄 75%）。舊表 3-bet TT+, AQs+, AQo+；跟 99-22, AJs-A2s, K9s+, QTs+, J9s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, AJo+（棄 82%）。 【2026-10-22】依實測收緊跟注（CO+MP 合計相對棄牌）：拿掉 Q9s（−105bb/18 手）、A3s-A2s（A3s −93bb/18 手）、QJo（−49bb/39 手），跟注 17.5%→15.4%；KTs、KQo 雖負但樣本未夠先不動。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。BB 面對 MP（池子約 19%）：3-bet 加 TT/AQs/A5s-A4s，跟注加 ATo/KJo/QJo/JTo 與 86s/75s/64s，守約 24%。原 bb_vs_early：2026-10-12 跟注收緊：拿掉 66–22 與 86s/75s/65s/54s（BB 跟 UTG 開池實測 −1.34/手比棄還差，表內跟注 −1.13/手，55 −15.8/手、86s −9.2、76s −2.4；池子 UTG/MP 開池範圍緊，小對子和小同花連張沒有隱含賠率）。2026-10-11 3-bet 加 JJ/AQo（約 4.4%）：池子 UTG 開 18%/MP 21%、面對 3-bet 只棄 44–48%，JJ/AQo 對其開池範圍仍是價值 3-bet；被 4-bet 一律棄。GTO 對照：GTO 守 50–54%，表維持 19% 不追，因為跟 UTG 開池實測 −1.4/手、MP −0.7/手，而且 NL5 抽水重。BB 已經投了 1bb，面對早位 2.5bb 開池只要再補 1.5bb 就能看翻牌，整體守約 19%（3-bet 2.6% + 跟注 16%）；但 3-bet 只用 QQ+/AK，因為早位開池不會棄什麼。',
    },
    'bb_vs_co': {
        "3bet": 'JJ+, AKs, AQs, AKo, AQo, KQs, KTs',  # 【2026-11-19 鎖定（解 2e6c112f）】詐唬 3-bet 與跟注 EV 相同（差 ≤0.02bb），A2s、K9s、K8s、JTs、T9s、76s、65s、54s 改跟，3-bet 只留價值。舊：JJ+, AKs, AQs, AKo, AQo, KQs, KTs, K9s, K8s, A2s, JTs, T9s, 76s, 65s, 54s　# 【2026-10-25 v1】舊含 A5s-A4s（改跟）
        "call": 'TT-22, AJs-A2s, KJs, K9s-K2s, QJs-Q2s, JTs-J2s, T9s-T6s, 98s-95s, 87s-84s, 76s-73s, 65s-62s, 54s-52s, 43s-42s, 32s, AJo-A9o, KQo-KTo, QJo-QTo, JTo',  # 【2026-11-19 鎖定（解 2e6c112f）】拿掉 EV 0～0.05 的不同花 K9o、Q9o、T9o、A8o、A5o、A4o、98o、87o、76o、65o、54o（守 46%→約 37%）；同花 EV 0～0.09 保留。舊跟：TT-22, AJs-A3s, KJs, K7s-K2s, QJs-Q2s, J9s-J2s, T8s-T6s, 98s-95s, 87s-84s, 75s-73s, 64s-62s, 53s-52s, 43s-42s, 32s, AJo-A8o, A5o-A4o, KQo-K9o, QJo-Q9o, JTo, T9o, 98o, 87o, 76o, 65o, 54o  # 【2026-10-26 掃描】拿掉 QJo（23 手 −2.8±1.8）、KJo（21 手 −1.2±1.1）
        "note": '【2026-11-11 GTO Wizard＋池子鎖定】情境 2：鎖池子 CO（開 27%、被 3-bet 11bb 棄 62／跟 30／4-bet 8）後 BB 3-bet 11%／跟 36%／棄 53%（GTO 棄 48%、你實際棄 72%）。10/22–10/26 依 NL5 實測收緊的跟注全部放回：你翻後比池子好（SRP 跟注 −0.20／手 vs 池子 −0.81）。舊表 3-bet 99+, ATs+, KQs, KJs, AJo+, KQo；跟 88-22, A9s-A2s, K6s+, Q8s+, J8s+, T7s+, 96s+, 86s+, 75s+, 64s+, 54s, A8o+, JTo, T9o（棄 74%）。 【2026-10-22】依實測收緊跟注（CO+MP 合計相對棄牌）：拿掉 A9s（−54bb/13 手）、KTo（−54bb/30 手）、QTo（−34bb/37 手），跟注 20.1%→17.9%。【2026-10-16】詐唬 3-bet 只留 A5s-A4s（拿掉 A3s-A2s）；跟注拿掉 98o（BB 面對後位開池用非同花邊緣牌跟注 292 手平均 −1.14 bb，和棄牌的 −1.00 bb 沒差，只是多了翻後難打的局面）。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。BB 面對 CO（池子約 26%）：比對 BTN 少跟最弱的一截（K2s-K5s、Q5s-Q7s、J6s-J7s、T6s、95s、A5o-A7o、K8o-K9o、Q8o-Q9o、J8o、T8o），守約 36%。原 bb_vs_late：2026-10-11 第二次調整：3-bet 加 AJo/KJo/88（實測 3-bet 分別 +1.1/+1.9/+2.5 bb/手，均優於平跟），3-bet 約 10%、守約 43%；KQo/99/ATs/KJs/KTs/QJs 3-bet 實測皆負，留在跟注。同日稍早依 GTO 對照放寬：守約 43%（3-bet 7.9% + 跟注 35%）。同花連張不當 3-bet 詐唬：實測 T9s 3-bet 23 手 −5.2/手、Q9s 11 手 −8.0、J9s 8 手 −5.6，盲注詐唬 3-bet 後位開池 80 手 −3.6/手（對手雖棄 62% 但被跟後沒位置打不動）；同花 A 接近打平（A5s/A4s/A2s 小正）才保留。實測改表前你實際棄 80%（和面對 UTG 的 83% 幾乎一樣），跟 BTN 開池 +0.7/手、3-bet BTN +4.5/手、3-bet CO +4.6/手；池子 BTN 面對 3-bet 棄 66–73%，所以同花 Ax 加進 3-bet 詐唬（K9s–T9s 曾加入，2026-10-11 依實測移除）。GTO（NL100–500 抽水）守 58–65%，NL5 抽水重不追到那裡。原表：守約 33%（3-bet 6.5% + 跟注 26%）：TT+/AQ+ 3-bet 價值、A5s-A2s 詐唬 3-bet，其他同花牌與 ATo+/K9o+ 跟注。對 HUD 4-bet ≥ 8% 的對手不做詐唬 3-bet。【2026-11-03 修正】翻牌面對 ≤40% c-bet：中小對、卡順、空氣帶後門同花（有一張高張）都跟一槍（實測跟注 +0.9～+3.9/手，你棄 50–70% 太多）；轉牌再收緊（中小對只跟 ≤50%、3BP 一律棄）。空氣、聽牌不 check-raise（147 手 −1.03）。舊註：翻後沒中頂對或聽牌就 check-fold。',
    },
    'bb_vs_btn': {
        "3bet": '99+, ATs+, KQs, AJo+, KQo, KJo, A4o-A2o, K6o-K3o, 76o, 65o, 54o',  # 【2026-11-19 鎖定重做 B 版】加不同花詐唬 3-bet（3-bet +0.12～0.29 vs 跟 0～0.07；池子 BTN 被 3-bet 棄 67%，純詐唬打平要 72%）。對綠、淺綠、橘不用這些詐唬，改棄；被 4-bet 棄。舊：99+, ATs+, KQs, AJo+, KQo, KJo　# 【2026-10-25 v1】舊 A2s+（A9s-A2s 改跟）
        "call": '99-22, ATs-A2s, K2s+, Q2s+, J2s+, T2s+, 95s+, 84s+, 74s+, 63s+, 52s+, 42s+, 32s, A5o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o',  # 【2026-11-19 鎖定重做 B 版】守約 60%（3-bet 18／跟 42）；鎖定 3-bet 79%。舊跟：99-22, ATs-A2s, K2s+, Q5s+, J6s+, T6s+, 95s+, 85s+, 74s+, 64s+, 54s, A5o+, K9o+, Q9o+, J9o+, T9o
        "note": '【2026-10-16】跟注拿掉 K8o、Q8o、J8o、T8o、98o：BB 面對後位開池用非同花邊緣牌跟注 292 手平均 −1.14 bb，和棄牌的 −1.00 bb 沒差，只是多了翻後難打的局面。2026-10-12 依對手位置拆表（原本 UTG/MP 共用、CO/BTN 共用）。BB 面對 BTN（池子約 49%）：守約 43%。原 bb_vs_late：2026-10-11 第二次調整：3-bet 加 AJo/KJo/88（實測 3-bet 分別 +1.1/+1.9/+2.5 bb/手，均優於平跟），3-bet 約 10%、守約 43%；KQo/99/ATs/KJs/KTs/QJs 3-bet 實測皆負，留在跟注。同日稍早依 GTO 對照放寬：守約 43%（3-bet 7.9% + 跟注 35%）。同花連張不當 3-bet 詐唬：實測 T9s 3-bet 23 手 −5.2/手、Q9s 11 手 −8.0、J9s 8 手 −5.6，盲注詐唬 3-bet 後位開池 80 手 −3.6/手（對手雖棄 62% 但被跟後沒位置打不動）；同花 A 接近打平（A5s/A4s/A2s 小正）才保留。實測改表前你實際棄 80%（和面對 UTG 的 83% 幾乎一樣），跟 BTN 開池 +0.7/手、3-bet BTN +4.5/手、3-bet CO +4.6/手；池子 BTN 面對 3-bet 棄 66–73%，所以同花 Ax 加進 3-bet 詐唬（K9s–T9s 曾加入，2026-10-11 依實測移除）。GTO（NL100–500 抽水）守 58–65%，NL5 抽水重不追到那裡。原表：守約 33%（3-bet 6.5% + 跟注 26%）：TT+/AQ+ 3-bet 價值、A5s-A2s 詐唬 3-bet，其他同花牌與 ATo+/K9o+ 跟注。對 HUD 4-bet ≥ 8% 的對手不做詐唬 3-bet。【2026-11-03 修正】翻牌面對 ≤40% c-bet：中小對、卡順、空氣帶後門同花（有一張高張）都跟一槍（實測跟注 +0.9～+3.9/手，你棄 50–70% 太多）；轉牌再收緊（中小對只跟 ≤50%、3BP 一律棄）。空氣、聽牌不 check-raise（147 手 −1.03）。舊註：翻後沒中頂對或聽牌就 check-fold。',
    },
    'bb_vs_sb': {
        "3bet": '99+, ATs+, KQs, KJs, AJo+, KQo, KJo, A8o-A2o, K9o-K5o, Q9o-Q8o, Q6s-Q3s, J6s-J4s, Q4o-Q2o, J6o-J4o, T5o-T4o, 95o, 85o, 74o, 63o, 52o, 43o',  # 【2026-11-19 鎖定重做 B 版】守約 86%（3-bet 37／跟 50），多守的不同花爛牌用 3-bet（跟注 EV≈0、3-bet +0.4～0.5）；鎖定是全 3-bet。舊 3-bet：99+, ATs+, KQs, KJs, AJo+, KQo, KJo, A8o-A2o, K9o-K5o, Q9o-Q8o, Q6s-Q3s, J6s-J4s　# 【2026-10-25 v1】舊含 A5s-A4s（改跟）
        "call": '88-22, A9s-A2s, KTs-K2s, QJs-Q7s, Q2s, JTs-J7s, J3s-J2s, T9s-T2s, 98s-92s, 87s-82s, 76s-72s, 65s-62s, 54s-52s, 43s-42s, 32s, ATo-A9o, KTo, K4o-K2o, QJo-QTo, Q7o-Q5o, JTo-J7o, T9o-T6o, 98o-96o, 87o-86o, 76o-75o, 65o-64o, 54o-53o',
        "note": '【2026-11-11 與 SOP 統一】3-bet 改成約 24%（價值＋不同花詐唬 A2o–A8o、K5o–K9o、Q8o–Q9o 與 Q3s–Q6s、J4s–J6s，同 GTO 的詐唬選牌），因為池子 SB 被 3-bet 棄 61%（GTO 48%）；跟注照 Wizard 跟注 EV ≥ 0.05，棄約 26%。SB 被 3-bet 棄 <50% 時回到只 3-bet 價值＋A2s–A5s、同花連張（約 14%）。 【2026-11-11 GTO Wizard＋池子鎖定】情境 8（SB 開 2bb）：GTO 3-bet 15.6／跟 67.2／棄 17.2；你實際棄 57%，棄掉的 142 手有 77 手跟注 EV ≥ +0.1（ATo +1.18、A9o +0.84、A8o +0.69、K9o +0.57）。表改成 3-bet 14／跟 59／棄 26，只棄跟注 EV < 0.05 的爛不同花。SB 開 2.5bb 以上要收緊（未另解，估計拿掉 K2o–K5o、Q5o–Q7o、J7o、T6o、96o、75o、64o、53o）。舊表：3-bet 99+, ATs+, KQs, KJs, AJo+, KQo, KJo；跟 88-22, A9s-A2s, K2s+, Q2s+, J4s+, T6s+, 95s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o。 【2026-10-16】詐唬 3-bet 只留 A5s-A4s（拿掉 A3s-A2s）。SB 開池最寬而且你有位置（翻後 IP），整體守約 40%（3-bet 10% + 跟注 30%）：99+/ATs+/AJo+ 價值、A5s-A2s 詐唬；KJs/QJs 和其他可玩的牌都跟注。對 HUD 4-bet ≥ 8% 的對手不做詐唬 3-bet。',
    },
}

# ---------------------------------------------------------------------------
# 【2026-11-20】對手開大尺寸時的收緊表（大盲對 SB 2.5–3bb；大盲對 BTN／CO、SB 對 BTN 的 2.5bb）。
#   VSOPEN_TIERS['bb_vs_sb'] 只適用 SB 開 2–2.2bb；SB 開 2.5–3bb 用下面這張。
#   依據：池子大盲面對 SB 開池的反應看尺寸（2bb 棄 54、2.6–3bb 棄 61）；SB 開 2.6–3bb 被 3-bet 棄 59／跟 26／4-bet 15。
#   鎖定解 cf6bdfc2（樹 9708b016，SB 開 3bb、大盲 3-bet 9bb）：跟注 EV≥0.1bb 的牌只有 42%，
#   不同花雜牌 3-bet 的 +0.1～+0.4 是「對手不調整」的上限（9bb 3-bet 光靠棄牌打平要 67%），沒放進表。
#   門檻（2026-11-20 定）：EV≥0.05bb 就放進表；只靠「對手不調整」才正的詐唬 3-bet 要 ≥0.3 才放（所以只有 A8o–A2o）。
#   3-bet 15.4%／跟 35.4%／棄 49.2%。逐手 EV：~/w/pf_bb3_1120.txt；解編號檔 2026-11-20 一節。
#   尚未接到策略頁與練習題（它們還是只顯示 2bb 那張）。
# ---------------------------------------------------------------------------
VSOPEN_BIG = {
    'bb_vs_sb': {
        "3bet": '99+, ATs+, KQs, KJs, AJo+, KQo, KJo, A8o-A2o',
        "call": '88-22, A9s-A2s, KTs-K2s, QJs-Q2s, JTs-J2s, T9s-T2s, 98s-95s, 87s-84s, 76s-74s, 65s-63s, 54s-52s, 43s-42s, ATo-A9o, KTo-K8o, QJo-Q8o, JTo-J8o, T9o-T8o, 98o',  # 2026-11-20 門檻改 0.05：加 T3s、T2s、84s、63s、42s、K8o、Q8o、J8o
        "note": '【2026-11-20】SB 開 2.5–3bb 時用。比 2bb 那張拿掉 K8o／Q8o／J8o／T7o／97o／87o 以下的不同花、最爛的同花（T3s、T2s、94s、84s、73s、63s 以下、42s、32s），不同花雜牌詐唬 3-bet 只留 A8o–A2o。',
    },
    # 【2026-11-20】對手開 2.5bb 時（樹 0bd1d4cf，鎖定解 1b8c7206；盲注 3-bet 11.5bb）。
    #   池子開 2.5bb 後面對盲注 3-bet 只棄 62–69%（打平要 72%），不同花詐唬 3-bet 不放。
    #   只有 AA–JJ、AK 是純 3-bet，其餘牌 3-bet 與跟注 EV 相同 → 放跟注。門檻 EV≥0.05bb。逐手 EV 在解編號檔 2026-11-20 一節。
    'bb_vs_btn': {
        "3bet": 'TT+, AQs+, KQs, AQo+',
        "call": '99-22, AJs-A2s, KJs-K2s, QJs-Q6s, JTs-J7s, T9s-T7s, 98s-97s, 87s-86s, 76s-75s, 65s-64s, 54s-53s, 43s, AJo-A9o, KQo-KTo, QJo-QTo, JTo',
        "note": '【2026-11-20】BTN 開 2.5bb 時用。守 30%（2bb 那張 60%）：3-bet 5%／跟 25%。拿掉 K9o、Q9o 以下的不同花和所有不同花詐唬 3-bet。',
    },
    'bb_vs_co': {
        "3bet": 'TT+, AJs+, KTs+, QTs+, JTs, AQo+, KQo',
        "call": '99-22, ATs-A2s, K9s-K6s, Q9s-Q8s, J9s-J8s, T9s-T8s, 98s-97s, 87s-86s, 76s-75s, 65s-64s, 54s-53s, 43s, AJo-ATo, KJo, QJo',
        "note": '【2026-11-20】CO 開 2.5bb 時用。守 24%（2bb 那張 36%）：3-bet 7.7%／跟 16%。',
    },
    'sb_vs_btn': {
        "3bet": '88+, A9s+, K9s+, QTs+, JTs, AJo+, KQo, KJo',
        "call": '',
        "note": '【2026-11-20】BTN 開 2.5bb 時用。3-bet 11.3%（2bb 那張 18.7%）：拿掉 77、A8s–A2s、K8s–K5s、Q9s、J9s、T9s、ATo、KTo、QJo。',
    },
}


def vsopen_tier(hero_pos, villain_pos):
    """hero_pos 面對 villain_pos 的開池，依對手位置各一張表。villain 必須在 hero 前面行動。"""
    v = villain_pos.lower()
    if hero_pos == "BB":
        return "bb_vs_" + v
    if hero_pos == "SB":
        return "sb_vs_" + v
    if hero_pos == "BTN" and v in ("utg", "mp", "co"):
        return "btn_vs_" + v  # 2026-10-17 BTN 專用表
    if hero_pos == "MP" and v == "utg":
        return "mp_vs_utg"  # 2026-10-27 MP 專用表
    return "ip_vs_" + v  # hero 在 MP/CO/BTN，有位置


def vsopen_pairs():
    out = []
    for i, hp in enumerate(POS_ORDER):
        for vp in POS_ORDER[:i]:
            out.append((hp, vp))
    return out


def vsopen_chart(hero_pos, villain_pos, big=False):
    """big=True：對手開 2.5bb 以上時的表（只有 VSOPEN_BIG 裡的幾格有，其他回原表）。"""
    tier = vsopen_tier(hero_pos, villain_pos)
    has_big = tier in VSOPEN_BIG
    use_big = bool(big) and has_big
    t = VSOPEN_BIG[tier] if use_big else VSOPEN_TIERS[tier]
    three = parse_range(t["3bet"])
    call = parse_range(t["call"]) - three if t["call"] else set()
    act = {}
    for h in all169():
        act[h] = "3bet" if h in three else "call" if h in call else "fold"
    n3 = sum(combos(h) for h in three)
    nc = sum(combos(h) for h in call)
    return {"hero": hero_pos, "villain": villain_pos, "tier": tier, "note": t["note"],
            "big": use_big, "has_big": has_big,
            "three_pct": round(100.0 * n3 / 1326, 1), "call_pct": round(100.0 * nc / 1326, 1),
            "fold_pct": round(100.0 * (1326 - n3 - nc) / 1326, 1), "action": act}


# ---------------------------------------------------------------------------
# 我 3-bet 之後被 4-bet：5-bet 全下 / 跟注 / 棄牌
#   2026-10-23 驗算（全庫 531 次 5-bet 全下）：有效 ≤120bb 時 QQ+/AK 5-bet 全下、不跟注；
#   >120bb 只 KK+/AKs；JJ 預設棄（60–120bb 可全下，邊緣）。表格以 100bb 顯示，深籌碼例外看 note。
#   我 4-bet 後面對 5-bet 全下：AA/KK 跟；QQ ≤120bb 跟（對深藍、深綠、黃棄）、>120bb 棄；AK 棄（2026-10-25 全庫驗證：60–120bb QQ 勝率約 43% > 需要 39%）。
#   舊版（2026-10 前）：KK+ 全下、QQ/AK 跟注，依據 AKo IP 跟 12 手 +10.3、全下 15 手 −2.8（樣本小，已被取代）。
# ---------------------------------------------------------------------------
VS4B_TIERS = {
    "ip_vs4b": {
        "5bet": "QQ+, AKs, AKo",  # 【2026-10-31】AK 面對小 4-bet ≤120bb 5-bet 全下；對手 4-bet ≤3% 或 >120bb 棄（v1 曾為 AK 一律棄）
        "call": "",
        "note": "【2026-11-20 統一版（scripts/pf4b_sqz.py）】池子 4-bet 攤牌 775 次：AA/KK 36、AK 23、QQ 11、其他 30；面對 5-bet 推棄 46%（581 次；後位開池者 45–52%）。有效 ≤120bb：QQ+、AK 推，不跟注（AK 有位置可跟：你 11 手 +15.5）；>120bb 只推 KK+、AKs。JJ 以下、AQ 棄。「只對 4-bet 多的人才推」作廢。例外：前位開池者 4-bet 你的盲注 3-bet 另有表（大盲 KK+；小盲 KK+、QQ）。 【2026-11-11 GTO Wizard＋池子鎖定】情境 6（BB 3-bet 10bb 被 BTN 4-bet 25bb）：GTO 全下 23／跟 18.5／棄 58，JJ、TT、A5s 多數全下（因為 GTO 4-bet 有一半詐唬）；鎖池子（4-bet 幾乎都是大牌）後只剩 QQ+／AK 全下、其餘全棄、不跟注：JJ 全下 −4.3、跟 −0.8，AQs 跟 −0.6。對 4-bet 多的橘／紅標，JJ、TT、A5s 回到全下。 你有位置。【2026-10-23 驗算】有效 ≤120bb：QQ+/AK 5-bet 全下，不跟 4-bet。池子 100bb 面對 5-bet 全下棄 46%，全下 EV 相對棄牌 AKs +11.7、AKo +8.1、QQ +6.7；你自己 QQ 跟 4-bet −23.4（16 手）vs 棄 −9.0、AKo 全下 −7.7（31 手）vs 棄 −9.7。>120bb：只 KK+、AKs 全下，AKo/QQ 棄。JJ 預設棄（你棄 19 手 −9.3 最好），60–120bb 可選擇全下（+1.8，邊緣），≤60bb、>120bb 棄。對 HUD 很緊的人（開池率 × 4-bet% ≤2.6%，等於只用 QQ+/AK）AK/QQ 棄；約 3.3% AKs 全下、≥3.8% AK 都全下。我 4-bet 後面對 5-bet 全下仍只跟 AA/KK（未驗證，維持）；KK 有效 >150bb 面對 5-bet／6-bet 全下也放。詳見 tracker memo 20 第十八節。",
    },
    "oop_vs4b": {
        "5bet": "QQ+, AKs, AKo",  # 【2026-10-31】AK 面對小 4-bet ≤120bb 5-bet 全下；對手 4-bet ≤3% 或 >120bb 棄（v1 曾為 AK 一律棄）
        "call": "",
        "note": "【2026-11-20 統一版（scripts/pf4b_sqz.py）】池子 4-bet 攤牌 775 次：AA/KK 36、AK 23、QQ 11、其他 30；面對 5-bet 推棄 46%（581 次；後位開池者 45–52%）。有效 ≤120bb：QQ+、AK 推，不跟注（AK 有位置可跟：你 11 手 +15.5）；>120bb 只推 KK+、AKs。JJ 以下、AQ 棄。「只對 4-bet 多的人才推」作廢。例外：前位開池者 4-bet 你的盲注 3-bet 另有表（大盲 KK+；小盲 KK+、QQ）。 【2026-11-11 GTO Wizard＋池子鎖定】情境 6（BB 3-bet 10bb 被 BTN 4-bet 25bb）：GTO 全下 23／跟 18.5／棄 58，JJ、TT、A5s 多數全下（因為 GTO 4-bet 有一半詐唬）；鎖池子（4-bet 幾乎都是大牌）後只剩 QQ+／AK 全下、其餘全棄、不跟注：JJ 全下 −4.3、跟 −0.8，AQs 跟 −0.6。對 4-bet 多的橘／紅標，JJ、TT、A5s 回到全下。 你沒有位置。【2026-10-23 驗算】有效 ≤120bb：QQ+/AK 5-bet 全下，不跟 4-bet。池子 100bb 面對 5-bet 全下棄 46%，全下 EV 相對棄牌 AKs +11.7、AKo +8.1、QQ +6.7；你自己 QQ 跟 4-bet −23.4（16 手）vs 棄 −9.0、AKo 全下 −7.7（31 手）vs 棄 −9.7。>120bb：只 KK+、AKs 全下，AKo/QQ 棄。JJ 預設棄（你棄 19 手 −9.3 最好），60–120bb 可選擇全下（+1.8，邊緣），≤60bb、>120bb 棄。對 HUD 很緊的人（開池率 × 4-bet% ≤2.6%，等於只用 QQ+/AK）AK/QQ 棄；約 3.3% AKs 全下、≥3.8% AK 都全下。我 4-bet 後面對 5-bet 全下仍只跟 AA/KK（未驗證，維持）；KK 有效 >150bb 面對 5-bet／6-bet 全下也放。詳見 tracker memo 20 第十八節。",
    },
    "bb_vs_ep4b": {"5bet": "KK+", "call": "",
        "note": "【2026-11-20 資料庫】你在大盲 3-bet 前位（UTG／MP）開池者被 4-bet：他面對 5-bet 推只棄 16%（37 次），4-bet 攤牌 54% 是 AA／KK → 只推 KK+，QQ、AK 棄。"},
    "sb_vs_ep4b": {"5bet": "QQ+", "call": "",
        "note": "【2026-11-20 資料庫】你在小盲 3-bet 前位（UTG／MP）開池者被 4-bet：他面對 5-bet 推棄 35%（48 次）→ 推 KK+、QQ；AK 棄（約 −2bb）。"},
}


def vs4b_tier(hero_pos, villain_pos):
    """hero 在 hero_pos 3-bet villain_pos 的開池後被 4-bet；IP＝hero 在 villain 之後行動且不是盲注對後位。"""
    hi, vi = POS_ORDER.index(hero_pos), POS_ORDER.index(villain_pos)
    # 翻後順序：SB、BB 最先，UTG…BTN 依序；BB vs SB 是 hero IP
    if hero_pos in ("SB", "BB"):
        if villain_pos in ("UTG", "MP"):
            return "bb_vs_ep4b" if hero_pos == "BB" else "sb_vs_ep4b"
        return "ip_vs4b" if (hero_pos == "BB" and villain_pos == "SB") else "oop_vs4b"
    return "ip_vs4b" if hi > vi else "oop_vs4b"


def vs4b_chart(hero_pos, villain_pos):
    tier = vs4b_tier(hero_pos, villain_pos)
    t = VS4B_TIERS[tier]
    three = parse_range(VSOPEN_TIERS[vsopen_tier(hero_pos, villain_pos)]["3bet"])
    five = parse_range(t["5bet"])
    call = parse_range(t["call"]) - five
    act = {}
    for h in all169():
        if h not in three:
            act[h] = "na"
        elif h in five:
            act[h] = "5bet"
        elif h in call:
            act[h] = "call"
        else:
            act[h] = "fold"
    n3 = sum(combos(h) for h in three) or 1
    n5 = sum(combos(h) for h in three if h in five)
    nc = sum(combos(h) for h in three if h in call)
    return {"hero": hero_pos, "villain": villain_pos, "tier": tier, "note": t["note"],
            "five_pct": round(100.0 * n5 / n3, 1), "call_pct": round(100.0 * nc / n3, 1),
            "fold_pct": round(100.0 * (n3 - n5 - nc) / n3, 1), "action": act}


def all_charts():
    return {
        "open": {p: open_chart(p) for p in OPEN},
        "vs3b": {f"{h}-{v}": vs3b_chart(h, v) for h, v in vs3b_pairs()},
        "vsopen": {f"{h}-{v}": vsopen_chart(h, v) for h, v in vsopen_pairs()},
        "vsopen_big": {f"{h}-{v}": vsopen_chart(h, v, True) for h, v in vsopen_pairs()
                       if vsopen_tier(h, v) in VSOPEN_BIG},
        "vs4b": {f"{h}-{v}": vs4b_chart(h, v) for h, v in vsopen_pairs()},
        "squeeze": {p: squeeze_chart(p) for p in ["UTG", "MP", "CO", "BTN", "SB"]},
    }


if __name__ == "__main__":
    for p in OPEN:
        print(p, range_pct(parse_range(OPEN[p])), "%")
    for h, v in vs3b_pairs():
        c = vs3b_chart(h, v)
        print(h, "vs", v, c["tier"], "4bet", c["four_pct"], "call", c["call_pct"], "fold", c["fold_pct"])
