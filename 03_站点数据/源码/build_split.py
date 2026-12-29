# -*- coding: utf-8 -*-
"""
方案一构建脚本：把单文件站点拆成
  index.html                      轻量页面壳（仅几 KB）
  05_站点资源/styles.<hash>.css    外置样式（内容哈希，长缓存）
  05_站点资源/app.<hash>.js        外置脚本（内容哈希，长缓存）
  05_数据/catalog.<hash>.js        首屏目录索引（2059 部作品，简介截断 200 字）
  05_数据/details-NNN.<hash>.js    每 50 部一块的详情分片（完整简介 + 章节元数据 + 正文分片地址），按需加载
所有运行时文件仍用 <script> 加载，因此 file:// 双击与托管环境都能直接工作。
用法：python build_split.py
"""
import os, re, json, hashlib, gzip, shutil, csv

ROOT = r"D:\pictures\ceshi\LIBRARY"
SRC = os.path.join(ROOT, "03_站点数据", "源码")
DATA_DIR = os.path.join(ROOT, "05_数据")
ASSET_DIR = os.path.join(ROOT, "05_站点资源")
CHUNK_SIZE = 50
SUMMARY_EXCERPT = 200

def sha10(s):
    if isinstance(s, str): s = s.encode("utf-8")
    return hashlib.sha1(s).hexdigest()[:10]

def jdump(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"), sort_keys=False)

def gz_len(b):
    return len(gzip.compress(b, 9))

data = json.load(open(os.path.join(SRC, "site_data.json"), encoding="utf-8"))
assert len(data["novels"]) == 2059, len(data["novels"])
assert data["stats"]["mainBooks"] == 716 and data["stats"]["pendingBooks"] == 1343

# ---------- 1. 目录索引 ----------
lite_novels = []
truncated = 0
for n in data["novels"]:
    sm = n.get("summary", "") or ""
    sc = 0
    if len(sm) > SUMMARY_EXCERPT:
        sm = sm[:SUMMARY_EXCERPT] + "…"
        sc = 1
        truncated += 1
    cv = n["cover"].rsplit("/", 1)[-1]
    item = {
        "i": n["id"], "c": n["code"], "t": n["title"], "e": n.get("en", ""), "r": n.get("rawTitle", ""),
        "a": n["author"], "s": n["status"], "l": n["length"], "w": n.get("words", 0), "m": n.get("imgsCount", 0),
        "cv": cv, "sm": sm, "tg": n["tags"], "pd": 1 if n.get("pending") else 0,
        "cn": len(n.get("chapters", [])), "tc": n.get("totalChars", 0),
        "hz": 1 if n.get("hasZhuyu") else 0, "hy": 1 if n.get("hasYinshao") else 0,
    }
    if sc: item["sc"] = 1
    lite_novels.append(item)

meta_keys = ["tags", "kindOrder", "generatedAt", "stats", "sensitiveTagStats", "logo", "ageGate", "bios", "avatars"]
catalog = {k: data[k] for k in meta_keys if k in data}
catalog["novels"] = lite_novels
catalog_js = "window.__CATALOG_DATA__=" + jdump(catalog).replace("</", "<\\/") + ";\n"

# ---------- 2. 详情分片（每 50 部一块） ----------
detail_chunks = {}
for n in data["novels"]:
    key = "%03d" % ((n["id"] - 1) // CHUNK_SIZE + 1)
    detail = {
        "s": n.get("summary", "") or "",
        "src": n.get("source", "") or "",
        "du": n.get("dataUrl", "") or "",
        "rm": 1 if n.get("remote") else 0,
        "tw": n.get("totalWeight", 0),
        "c": [[c.get("label", ""), c.get("title", ""), c.get("rawTitle", ""), c.get("chars", 0), c.get("imgs", 0), c.get("weight", 0), 1 if c.get("preface") else 0] for c in n.get("chapters", [])],
    }
    if n.get("related"):
        detail["rel"] = n["related"]
    detail_chunks.setdefault(key, {})[str(n["id"])] = detail

# ---------- 3. 清理并写入生成目录 ----------
for d in (DATA_DIR, ASSET_DIR):
    if os.path.isdir(d): shutil.rmtree(d)
    os.makedirs(d, exist_ok=True)

manifest = {"chunks": {}, "assets": {}, "catalog": {}, "summary_truncated": truncated, "chunk_size": CHUNK_SIZE, "summary_excerpt": SUMMARY_EXCERPT}

chunk_paths = {}
for key in sorted(detail_chunks):
    payload = "window.__BOOK_DETAILS__=Object.assign(window.__BOOK_DETAILS__||{}," + jdump(detail_chunks[key]).replace("</", "<\\/") + ");\n"
    b = payload.encode("utf-8")
    fname = "details-%s.%s.js" % (key, sha10(b))
    rel = "05_数据/" + fname
    with open(os.path.join(DATA_DIR, fname), "wb") as f: f.write(b)
    chunk_paths[key] = rel
    manifest["chunks"][key] = {"file": rel, "books": len(detail_chunks[key]), "raw_bytes": len(b), "gzip_bytes": gz_len(b)}

cat_bytes = catalog_js.encode("utf-8")
cat_name = "catalog.%s.js" % sha10(cat_bytes)
with open(os.path.join(DATA_DIR, cat_name), "wb") as f: f.write(cat_bytes)
manifest["catalog"] = {"file": "05_数据/" + cat_name, "raw_bytes": len(cat_bytes), "gzip_bytes": gz_len(cat_bytes)}

# ---------- 4. 外置 CSS / JS ----------
css_src = open(os.path.join(SRC, "styles.css"), encoding="utf-8").read().strip() + "\n"
css_bytes = css_src.encode("utf-8")
css_name = "styles.%s.css" % sha10(css_bytes)
with open(os.path.join(ASSET_DIR, css_name), "wb") as f: f.write(css_bytes)
manifest["assets"]["css"] = {"file": "05_站点资源/" + css_name, "raw_bytes": len(css_bytes), "gzip_bytes": gz_len(css_bytes)}

app_src = open(os.path.join(SRC, "app.js"), encoding="utf-8").read()
marker = "/*__DETAIL_CHUNKS__*/{}"
assert app_src.count(marker) == 1, "DETAIL_CHUNKS 标记数量不为 1"
app_built = app_src.replace(marker, jdump(chunk_paths))
assert "__DETAIL_CHUNKS__" not in app_built
app_bytes = (app_built.strip() + "\n").encode("utf-8")
app_name = "app.%s.js" % sha10(app_bytes)
with open(os.path.join(ASSET_DIR, app_name), "wb") as f: f.write(app_bytes)
manifest["assets"]["js"] = {"file": "05_站点资源/" + app_name, "raw_bytes": len(app_bytes), "gzip_bytes": gz_len(app_bytes)}

# ---------- 5. 轻量 index.html ----------
tpl = open(os.path.join(SRC, "template_split.html"), encoding="utf-8").read()
html = (tpl.replace("__LOGO_URL__", data["logo"])
           .replace("__CSS_URL__", manifest["assets"]["css"]["file"])
           .replace("__CATALOG_URL__", manifest["catalog"]["file"])
           .replace("__APP_URL__", manifest["assets"]["js"]["file"]))
for ph in ("__LOGO_URL__", "__CSS_URL__", "__CATALOG_URL__", "__APP_URL__"):
    assert ph not in html, ph
html_bytes = html.encode("utf-8")
with open(os.path.join(ROOT, "index.html"), "wb") as f: f.write(html_bytes)
manifest["index"] = {"file": "index.html", "raw_bytes": len(html_bytes), "gzip_bytes": gz_len(html_bytes)}

with open(os.path.join(SRC, "split_manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=1)

print("chunks:", len(detail_chunks), "books:", sum(len(v) for v in detail_chunks.values()))
print("index: raw %d B (gzip %d B)" % (len(html_bytes), gz_len(html_bytes)))
print("catalog: %s raw %.1f KB (gzip %.1f KB), summaries truncated %d" % (manifest["catalog"]["file"], len(cat_bytes) / 1024, gz_len(cat_bytes) / 1024, truncated))
print("css: %s raw %.1f KB (gzip %.1f KB)" % (manifest["assets"]["css"]["file"], len(css_bytes) / 1024, gz_len(css_bytes) / 1024))
print("js: %s raw %.1f KB (gzip %.1f KB)" % (manifest["assets"]["js"]["file"], len(app_bytes) / 1024, gz_len(app_bytes) / 1024))
chunk_raw = [v["raw_bytes"] for v in manifest["chunks"].values()]
chunk_gz = [v["gzip_bytes"] for v in manifest["chunks"].values()]
print("detail chunks raw %.1f-%.1f KB (gzip %.1f-%.1f KB), total raw %.1f KB" % (min(chunk_raw) / 1024, max(chunk_raw) / 1024, min(chunk_gz) / 1024, max(chunk_gz) / 1024, sum(chunk_raw) / 1024))
first_raw = len(html_bytes) + len(cat_bytes) + len(css_bytes) + len(app_bytes)
first_gz = gz_len(html_bytes) + gz_len(cat_bytes) + gz_len(css_bytes) + gz_len(app_bytes)
print("first-load core raw %.2f MB (gzip ~%.1f KB)" % (first_raw / 1048576, first_gz / 1024))
print("manifest ->", os.path.join(SRC, "split_manifest.json"))