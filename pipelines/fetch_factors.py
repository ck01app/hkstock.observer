#!/usr/bin/env python3
"""
fetch_factors.py — Tab 2: 五因子五角雷達 → DATA_PATH/factors.json
設計沿用 main.py 四層因子系統: 信號→加權→決策流程,
輸出 schema (signals/summary/decision_emoji/decision_label) 與連續日判決規則亦保持一致;
升級為五因子, 完全自包含 (pipelines/ 扁平結構)
運行: python fetch_factors.py     # 收市後 16:30
"""
import sys, os, time, inspect, datetime as dt
from collections import Counter
import numpy as np
from futu import OpenQuoteContext, KLType, AuType, RET_OK

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (DATA_PATH, FUTU_HOST, FUTU_PORT, get_hsi_constituents, get_sector,
                    read_json, write_json, now_hkt_iso, NAME_MAP)

W = {"cf": .30, "bq": .20, "fn": .20, "tc": .20, "vp": .10}
DECISIONS = {"bullish": ("🟢", "看好", "Bullish"), "bearish": ("🔴", "看淡", "Bearish"),
             "neutral": ("🟡", "中性", "Neutral")}
TOP_BROKERS = ["MORGAN STANLEY", "GOLDMAN", "JPMORGAN", "UBS", "CLSA", "MACQUARIE",
               "DEUTSCHE", "BNP PARIBAS", "CITI", "MERRILL", "BARCLAYS", "HSBC",
               "CICC", "BOFA", "GUOTAI JUNAN", "HAITONG", "CITIC", "CHINA TONGHAI"]
clamp = lambda v: max(-1.0, min(1.0, float(v or 0)))
r10 = lambda v: round((v + 1) * 5, 1)                    # [-1,+1] → 雷達 [0,10]

BUSY = ("频率", "频繁", "限制", "freq", "limit")

def call(fn, *args, retries=3, wait=2, **kw):
    """API 調用; 撞頻率/配額限制時自動重試"""
    r = fn(*args, **kw)
    for _ in range(retries):
        if r[0] == RET_OK or not any(k in str(r[1]).lower() for k in BUSY): break
        time.sleep(wait); r = fn(*args, **kw)
    return r

def sig(lst, msg, pts):
    """記錄一條信號並回傳分數 (沿用 main.py signals 概念)"""
    lst.append((msg, pts)); return pts

# ---------- L1 資金流向 ----------
def score_cf(ctx, code, flow_kw):
    s, sigs = 0.0, []
    ret, dist = call(ctx.get_capital_distribution, code)
    if ret == RET_OK and len(dist):
        d = dist.iloc[-1]
        g = lambda *n: next((float(d[x]) for x in n if x in d.index), 0.0)   # 兼容新舊欄位名
        sup = g("capital_in_super", "in_super") - g("capital_out_super", "out_super")
        big = g("capital_in_big",   "in_big")   - g("capital_out_big",   "out_big")
        mid = g("capital_in_mid",   "in_mid")   - g("capital_out_mid",   "out_mid")
        sml = g("capital_in_small", "in_small") - g("capital_out_small", "out_small")
        if sup > 0 and sml < 0: s += sig(sigs, "特大單流入+散戶流出(大戶收集)", .4)
        if sup < 0 and sml > 0: s += sig(sigs, "特大單流出+散戶流入(大戶派發)", -.4)
        if sup + big > 0 and mid + sml < 0: s += sig(sigs, "主力大單主導淨流入", .2)
    end, start = dt.date.today(), dt.date.today() - dt.timedelta(days=12)
    ret, flow = call(ctx.get_capital_flow, code, start=start.strftime("%Y-%m-%d"),
                     end=end.strftime("%Y-%m-%d"), **flow_kw)
    if ret == RET_OK and len(flow) >= 5:
        fc = next((c for c in ("capital_flow", "flow") if c in flow.columns), None)
        if fc is None and "in_capital" in flow.columns:
            flow, fc = flow.assign(capital_flow=flow["in_capital"] - flow["out_capital"]), "capital_flow"
        if fc:
            last5 = flow[fc].tail(5)
            if (last5 > 0).all():   s += sig(sigs, "連續5日主力淨流入", .3)
            elif (last5 < 0).all(): s += sig(sigs, "連續5日主力淨流出", -.3)
    return clamp(s), sigs

# ---------- L2 經紀掛單 ----------
def _names(df, limit=None):
    if df is None or len(df) == 0: return []
    nc = next((c for c in df.columns if "name" in c.lower()), None)
    pc = next((c for c in df.columns if "pos" in c.lower()), None)
    d = df.sort_values(pc) if pc else df
    return [str(x).upper() for x in (d[nc].head(limit) if limit else d[nc])] if nc else []

def score_bq(ctx, code):
    s, sigs = 0.0, []
    r = call(ctx.get_broker_queue, code)
    if r[0] != RET_OK: return 0.0, []
    buys, sells = _names(r[1], 5), _names(r[2], 5)
    bt = sum(any(t in b for t in TOP_BROKERS) for b in buys)
    st = sum(any(t in n for t in TOP_BROKERS) for n in sells)
    if bt >= 3:   s += sig(sigs, f"買盤前5有{bt}家大行(機構支撐)", .5)
    elif bt == 2: s += sig(sigs, f"買盤前5有{bt}家大行", .2)
    if st >= 3:   s += sig(sigs, f"賣盤前5有{st}家大行(機構出貨)", -.5)
    elif st == 2: s += sig(sigs, f"賣盤前5有{st}家大行", -.2)
    all_bids = _names(r[1])
    if all_bids:
        share = Counter(all_bids).most_common(1)[0][1] / len(all_bids)
        if share > .5: s += sig(sigs, f"買盤集中({share:.0%})", .2)
    return clamp(s), sigs

# ---------- L3 基本面: PE/PB 相對板塊中位數 ----------
def sector_medians(snap):
    med = {}
    for sec, g in snap.assign(sec=snap["code"].map(get_sector)).groupby("sec"):
        pe, pb = g["pe"][g["pe"] > 0], g["pb"][g["pb"] > 0]
        med[sec] = (float(pe.median()) if len(pe) else 0, float(pb.median()) if len(pb) else 0)
    return med

def score_fn(pe, pb, mpe, mpb):
    s, sigs = 0.0, []
    if pe > 0 and mpe > 0:
        if pe < mpe * .8:    s += sig(sigs, f"PE {pe:.1f} 低於板塊中位 {mpe:.1f}", .5)
        elif pe > mpe * 1.2: s += sig(sigs, f"PE {pe:.1f} 高於板塊中位 {mpe:.1f}", -.5)
    if pb > 0 and mpb > 0:
        if pb < mpb * .8:    s += sig(sigs, f"PB {pb:.2f} 低於板塊中位 {mpb:.2f}", .5)
        elif pb > mpb * 1.2: s += sig(sigs, f"PB {pb:.2f} 高於板塊中位 {mpb:.2f}", -.5)
    return clamp(s), sigs

# ---------- L4 技術面 ----------
def score_tc(c):
    s, sigs = 0.0, []
    ma = lambda n: c[-n:].mean()
    ma5, ma10, ma20 = ma(5), ma(10), ma(20)
    d = np.diff(c)
    g, l = np.clip(d, 0, None)[-14:].mean(), np.clip(-d, 0, None)[-14:].mean()
    rsi = 100.0 if l == 0 else 100 - 100 / (1 + g / l)
    mid, sd = c[-20:].mean(), c[-20:].std()
    if ma5 > ma10 > ma20:     s += sig(sigs, "均線多頭排列(MA5>MA10>MA20)", .5)
    elif ma5 < ma10 < ma20:   s += sig(sigs, "均線空頭排列", -.5)
    if rsi < 30:              s += sig(sigs, f"RSI 超賣({rsi:.0f})", .5)
    elif rsi > 70:            s += sig(sigs, f"RSI 超買({rsi:.0f})", -.5)
    if c[-1] <= mid - 2*sd:   s += sig(sigs, "觸布林下軌", .3)
    elif c[-1] >= mid + 2*sd: s += sig(sigs, "觸布林上軌", -.3)
    return clamp(s), sigs

# ---------- L5 量價形態 ----------
def score_vp(kl):
    s, sigs = 0.0, []
    row, prev, v = kl.iloc[-1], kl.iloc[-2], kl["volume"].values
    ratio = row["volume"] / max(v[-21:-1].mean(), 1)
    if ratio >= 2: s += sig(sigs, f"成交量放大 {ratio:.1f} 倍", .5)
    rng = row["high"] - row["low"]
    if rng > 0:
        pos = (row["close"] - row["low"]) / rng
        if pos >= .8:   s += sig(sigs, f"收市近全日高位({pos:.0%})", .3)
        elif pos <= .2: s += sig(sigs, f"收市近全日低位({pos:.0%})", -.3)
    if row["open"] > prev["close"] * 1.005: s += sig(sigs, "裂口高開", .2)
    return clamp(s), sigs

# ---------- 主流程 ----------
def main():
    ctx = OpenQuoteContext(host=FUTU_HOST, port=FUTU_PORT)
    try:
        cons = get_hsi_constituents()
        codes, wgt = [c["code"] for c in cons], {c["code"]: c["weight"] for c in cons}
        print(f"📈 五因子分析 | {len(codes)} 隻恒指成分股")

        ret, snap = call(ctx.get_market_snapshot, codes)[0:2]
        if ret != RET_OK: raise RuntimeError(f"get_market_snapshot 失敗: {snap}")
        pe_col = next((c for c in ("pe_ttm_ratio", "pe_ttm_rate", "pe_ratio") if c in snap.columns), None)
        pb_col = next((c for c in ("pb_ratio", "pb_rate") if c in snap.columns), None)
        snap = snap.assign(pe=snap[pe_col].fillna(0) if pe_col else 0,
                           pb=snap[pb_col].fillna(0) if pb_col else 0).set_index("code")
        med = sector_medians(snap.reset_index())
        flow_kw = {k: v for k, v in (("ktype", KLType.K_DAY), ("is_history", True))
                   if k in inspect.signature(ctx.get_capital_flow).parameters}

        stocks, hsi_sum, w_sum = [], 0.0, 0.0
        for i, code in enumerate(codes, 1):
            try:
                s_cf, g1 = score_cf(ctx, code, flow_kw)                    # L1
                s_bq, g2 = score_bq(ctx, code)                             # L2
                ret, kl = call(ctx.request_history_kline, code,
                               start=(dt.date.today() - dt.timedelta(days=100)).strftime("%Y-%m-%d"),
                               end=dt.date.today().strftime("%Y-%m-%d"),
                               ktype=KLType.K_DAY, autype=AuType.QFQ,
                               retries=8, wait=3)[0:2]
                if ret != RET_OK or len(kl) < 25: raise RuntimeError(f"kline 不足: {kl}")
                kl = kl.tail(60)                                     # 只取最近60日
                if ret != RET_OK or len(kl) < 25: raise RuntimeError(f"kline 不足: {kl}")
                s_tc, g3 = score_tc(kl["close"].values)                    # L4
                s_vp, g4 = score_vp(kl)                                    # L5 (共用 kline)
                r = snap.loc[code]
                s_fn, g5 = score_fn(float(r["pe"]), float(r["pb"]),
                                    *med.get(get_sector(code), (0, 0)))    # L3

                sigs = g1 + g2 + g5 + g3 + g4
                comp = W["cf"]*s_cf + W["bq"]*s_bq + W["fn"]*s_fn + W["tc"]*s_tc + W["vp"]*s_vp
                hsi_sum += comp * wgt[code]; w_sum += wgt[code]
                pc = float(r["prev_close_price"])
                zh, en = NAME_MAP.get(code, (str(r["name"]), str(r["name"])))
                stocks.append({
                    "c": code.split(".")[1], "zh": r["name"], "en": r["name"],
                    "px": round(float(r["last_price"]), 2),
                    "chg": round((float(r["last_price"]) / pc - 1) * 100, 2) if pc > 0 else 0.0,
                    "cf": r10(s_cf), "bq": r10(s_bq), "fn": r10(s_fn), "tc": r10(s_tc), "vp": r10(s_vp),
                    "v": r10(s_fn), "m": r10(s_cf), "q": r10(s_bq), "t": r10(s_tc),  # 過渡欄位(現行網站)
                    "comp": round(comp, 2), "weight": wgt[code],
                    "signals": [f"{m} ({p:+.1f})" for m, p in sigs],
                    "summary": f"{len(sigs)} 個信號, 綜合 {comp:+.2f}" if sigs else "無明顯信號",
                    "note": {"zh": "；".join(m for m, _ in sigs)[:140] or "中性訊號",
                             "en": "; ".join(m for m, _ in sigs)[:140] or "Neutral"},
                })
                print(f"  [{i:02d}/{len(codes)}] {code} {r['name']}  comp={comp:+.2f}  ({len(sigs)} sig)")
            except Exception as e:
                print(f"  [{i:02d}/{len(codes)}] {code} ❌ {e}")
                stocks.append({"c": code.split(".")[1], "zh": code, "en": code, "px": 0, "chg": 0,
                               **{k: 5.0 for k in ("cf","bq","fn","tc","vp","v","m","q","t")},
                               "comp": 0.0, "weight": wgt[code], "signals": [],
                               "summary": f"數據缺失: {e}", "note": {"zh": str(e), "en": str(e)}})
            time.sleep(2)

        # ---- HSI Score + 連續日規則 ----
        hsi = hsi_sum / w_sum if w_sum else 0.0
        hist_path = os.path.join(DATA_PATH, "hsi_history.json")
        
        # Type-safe reading (prevents crash if file is empty/corrupted)
        old_hist = read_json(hist_path, [])
        if not isinstance(old_hist, list):
            old_hist = []
            
        today_str = dt.date.today().isoformat()
        hist = [h for h in old_hist if isinstance(h, dict) and h.get("date") != today_str]
        hist.append({"date": today_str, "score": round(hsi, 2)})
        
        write_json(hist_path, hist[-10:])
        
        last3 = [h["score"] for h in hist[-3:]]
        decision = ("bullish" if len(last3) == 3 and all(x > .15 for x in last3) else
                    "bearish" if len(last3) == 3 and all(x < -.15 for x in last3) else "neutral")
        today_dir = "bullish" if hsi > .15 else "bearish" if hsi < -.15 else "neutral"
        de, dz, den = DECISIONS[decision]

        write_json(os.path.join(DATA_PATH, "factors.json"), {
            "asOf": now_hkt_iso(), "hsi_score": round(hsi, 2),
            "decision": decision, "decision_emoji": de, "decision_label": dz, "decision_label_en": den,
            "today_dir": today_dir,
            "overall": f"50 成分股加權 HSI Score {hsi:+.2f}; 近3日: {', '.join(f'{x:+.2f}' for x in last3)}",
            "factors": {"cf": ["資金流向", "Capital Flow"], "bq": ["經紀掛單", "Broker Queue"],
                        "fn": ["基本面", "Fundamentals"], "tc": ["技術面", "Technicals"],
                        "vp": ["量價形態", "Volume-Price"]},
            "stocks": stocks})
        print(f"\n✅ HSI Score: {hsi:+.2f} | 今日方向: {today_dir} | 大市判決: {de} {dz}")
    finally:
        ctx.close()

if __name__ == "__main__":
    main()