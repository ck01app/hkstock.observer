"""Shared helpers for hkstock.observer pipelines."""
import os, json, time, datetime as dt
import requests
import futu as ft

# --- Config ---
DATA_PATH = os.getenv("DATA_PATH", "K:\hkstock.observer\data")
FUTU_HOST = os.getenv("FUTU_HOST", "192.168.11.7")
FUTU_PORT = int(os.getenv("FUTU_PORT", "11111"))
HKT = dt.timezone(dt.timedelta(hours=8))
UA = {"User-Agent": "Mozilla/5.0 (hkstock.observer pipeline)"}

# --- Futu OpenD RSA encryption (must run before any connection) ---
RSA_KEY = os.path.join(DATA_PATH, "rsa_key.txt")
ft.SysConfig.enable_proto_encrypt(True)
ft.SysConfig.set_init_rsa_file(RSA_KEY)

def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except Exception: return default
    
# --- HSI constituents (reads DATA_PATH/hsi_weightings.json) ---
def get_hsi_constituents():
    with open(os.path.join(DATA_PATH, "hsi_weightings.json"), encoding="utf-8") as f:
        raw = json.load(f)
    items = raw.get("constituents ", raw.get("constituents", []))
    return [{"code": c.get("code ", c.get("code", "")).strip(),
             "weight": float(str(c.get("weighting ", c.get("weighting", 0))).strip())}
            for c in items]

# --- Sector map (for relative PE/PB in Factor 3) ---
SECTOR_MAP = {
    "HK.00005":"Financials","HK.00939":"Financials","HK.01398":"Financials","HK.03988":"Financials",
    "HK.02318":"Financials","HK.02628":"Financials","HK.03968":"Financials","HK.00001":"Financials",
    "HK.01299":"Financials","HK.02388":"Financials","HK.00388":"Financials","HK.00998":"Consumer Disc.",
    "HK.00700":"Comm. Services","HK.00941":"Comm. Services","HK.01810":"Info Tech","HK.00883":"Energy",
    "HK.03690":"Consumer Disc.","HK.01211":"Consumer Disc.","HK.09999":"Consumer Disc.","HK.00857":"Energy",
    "HK.02899":"Materials","HK.00016":"Real Estate","HK.00002":"Real Estate","HK.01109":"Real Estate",
    "HK.00823":"Real Estate","HK.01113":"Real Estate","HK.00669":"Industrials","HK.00992":"Info Tech",
    "HK.09888":"Comm. Services","HK.01088":"Energy","HK.01024":"Comm. Services","HK.01801":"Health Care",
    "HK.09992":"Consumer Disc.","HK.00175":"Consumer Disc.","HK.02269":"Health Care","HK.02020":"Consumer Disc.",
    "HK.00386":"Energy","HK.03750":"Industrials","HK.01378":"Materials","HK.09961":"Consumer Disc.",
    "HK.09633":"Consumer Disc.","HK.00006":"Utilities","HK.00003":"Utilities","HK.02015":"Consumer Disc.",
    "HK.00267":"Industrials","HK.00288":"Consumer Staples","HK.02057":"Consumer Disc.","HK.00728":"Comm. Services",
    "HK.00981":"Info Tech","HK.09618":"Consumer Disc.",
}
get_sector = lambda code: SECTOR_MAP.get(code, "Other")

# --- Utilities ---
def http_get(url, params=None, timeout=20, retries=3):
    for i in range(retries):
        try:
            r = requests.get(url, params=params, headers=UA, timeout=timeout)
            if r.status_code == 429: time.sleep(2*(i+1)); continue
            r.raise_for_status(); return r
        except Exception as e:
            if i == retries-1: raise RuntimeError(f"GET failed: {url} ({e})")
            time.sleep(1.5*(i+1))

def write_json(path, obj):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
    try:
        rel = os.path.relpath(path)
    except ValueError:
        rel = path  # Fallback for cross-drive paths on Windows (e.g. C: vs V:)
    print(f"  ✅ wrote {rel}")
    
now_hkt_iso = lambda: dt.datetime.now(HKT).replace(microsecond=0).isoformat()