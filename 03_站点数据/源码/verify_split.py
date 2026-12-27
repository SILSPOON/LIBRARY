# -*- coding: utf-8 -*-
"""校验拆分版 05_数据 + 05_站点资源 能无损还原 site_data.json（目录字段、封面路径、简介截断还原、章节元数据）。"""
import os, json, glob, sys, gzip

ROOT = r"D:\pictures\ceshi\LIBRARY"
SRC = os.path.join(ROOT, "03_站点数据", "源码")
MAIN_BASE = "02_%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2/%E4%B8%BB%E7%AB%99/"
PEND_BASE = "02_%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2/%E5%BE%85%E7%BF%BB%E8%AF%91/"

def load_js_var(path, prefix, var):
    txt = open(path, encoding="utf-8").read().strip()
    assert txt.startswith(prefix), (path, txt[:60])
    assert txt.endswith(";")
    return json.loads(txt[len(prefix):-1])

data = json.load(open(os.path.join(SRC, "site_data.json"), encoding="utf-8"))
manifest = json.load(open(os.path.join(SRC, "split_manifest.json"), encoding="utf-8"))
cat_path = os.path.join(ROOT, manifest["catalog"]["file"])
catalog = load_js_var(cat_path, "window.__CATALOG_DATA__=", "")
details = {}
for key, info in manifest["chunks"].items():
    path = os.path.join(ROOT, info["file"])
    txt = open(path, encoding="utf-8").read().strip()
    prefix = "window.__BOOK_DETAILS__=Object.assign(window.__BOOK_DETAILS__||{},"
    assert txt.startswith(prefix) and txt.endswith(");"), path
    details.update(json.loads(txt[len(prefix):-2]))

errs = []
if catalog["novels"].__len__() != len(data["novels"]): errs.append("catalog count")
if details.__len__() != len(data["novels"]): errs.append("details count %d" % len(details))
for k in ("tags", "kindOrder", "generatedAt", "stats", "sensitiveTagStats", "logo", "ageGate", "bios", "avatars"):
    if k in data and catalog.get(k) != data[k]: errs.append("meta mismatch " + k)

by_id = {x["i"]: x for x in catalog["novels"]}
cover_base_ok = 0
for n in data["novels"]:
    i = n["id"]; c = by_id.get(i); d = details.get(str(i))
    if c is None or d is None: errs.append("missing %d" % i); continue
    expected = {"c": n["code"], "t": n["title"], "e": n.get("en", ""), "r": n.get("rawTitle", ""), "a": n["author"], "s": n["status"], "l": n["length"], "w": n.get("words", 0), "m": n.get("imgsCount", 0), "tg": n["tags"], "pd": 1 if n.get("pending") else 0, "cn": len(n.get("chapters", [])), "tc": n.get("totalChars", 0), "hz": 1 if n.get("hasZhuyu") else 0, "hy": 1 if n.get("hasYinshao") else 0}
    for k, v in expected.items():
        if c.get(k) != v: errs.append("item %d field %s mismatch" % (i, k)); break
    # 封面路径还原校验
    cv = c["cv"]
    orig_cover = n["cover"]
    ok_base = (orig_cover == MAIN_BASE + cv) or (orig_cover == PEND_BASE + cv) or (orig_cover == cv)
    if not ok_base:
        errs.append("cover base mismatch %d: %s" % (i, orig_cover)); break
    # 实际页面还原规则：pending-* 用待翻译，其余主站/占位用主站；仅当原封面确实符合时才算无损
    restored = (PEND_BASE if cv.startswith("pending-") else MAIN_BASE) + cv
    if restored != orig_cover:
        errs.append("cover hydrate mismatch %d: %s -> %s" % (i, orig_cover, restored)); break
    cover_base_ok += 1
    sm = n.get("summary", "") or ""
    if len(sm) > 200:
        if c.get("sm") != sm[:200] + "…" or c.get("sc") != 1 or not c["sm"].startswith(sm[:50]):
            errs.append("summary trunc mismatch %d" % i); break
    else:
        if c.get("sm") != sm or c.get("sc"):
            errs.append("summary exact mismatch %d" % i); break
    # 详情
    if d["s"] != sm or d["src"] != (n.get("source", "") or "") or d["du"] != (n.get("dataUrl", "") or "") or bool(d["rm"]) != bool(n.get("remote")) or d["tw"] != n.get("totalWeight", 0):
        errs.append("detail meta mismatch %d" % i); break
    if len(d["c"]) != len(n.get("chapters", [])):
        errs.append("detail chapter count mismatch %d" % i); break
    for j, ch in enumerate(n.get("chapters", [])):
        row = [ch.get("label", ""), ch.get("title", ""), ch.get("rawTitle", ""), ch.get("chars", 0), ch.get("imgs", 0), ch.get("weight", 0), 1 if ch.get("preface") else 0]
        if d["c"][j] != row:
            errs.append("detail chapter mismatch %d/%d" % (i, j)); break

# 旧版 index gzip 大小对比
old_index = r"D:\pictures\ceshi\LIBRARY_原版存档_2026-12-27\index.html"
old_raw = os.path.getsize(old_index)
old_gz = len(gzip.compress(open(old_index, "rb").read(), 9))
print("books=%d details=%d cover_ok=%d" % (len(catalog["novels"]), len(details), cover_base_ok))
print("old index raw=%.2f MB gzip=%.2f MB" % (old_raw / 1048576, old_gz / 1048576))
print("errors=%d" % len(errs))
for e in errs[:20]: print("ERR", e)
sys.exit(1 if errs else 0)