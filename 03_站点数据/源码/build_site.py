# -*- coding: utf-8 -*-
import os, json, re

WORK = os.path.dirname(os.path.abspath(__file__))
OUT = r"C:\Users\adzdhh\Doubao\chats\2026-12-24\new-chat-3"

data = json.load(open(os.path.join(WORK, "site_data.json"), encoding="utf-8"))
url_map = json.load(open(os.path.join(WORK, "url_map.json"), encoding="utf-8"))
storage_map = json.load(open(os.path.join(WORK, "storage_map_new.json"), encoding="utf-8"))
pending_map_path = os.path.join(WORK, "storage_map_pending.json")
if os.path.exists(pending_map_path):
    storage_map.update(json.load(open(pending_map_path, encoding="utf-8")))
    print("Pending storage assets:", len(storage_map))

def resolve_old(asset):
    if asset not in url_map:
        raise KeyError("missing asset url: " + asset)
    return url_map[asset]

def resolve_new(key):
    if key not in storage_map:
        raise KeyError("missing storage url: " + key)
    return storage_map[key]

for n in data["novels"]:
    if n.get("pending"):
        n["cover"] = resolve_new(n["coverKey"])
        n.pop("coverKey", None)
        if n.get("remote"):
            n["dataUrl"] = resolve_new(n["dataKey"])
            n.pop("dataKey", None)
            for ch in n["chapters"]:
                ch.pop("blocks", None)
            n["remote"] = True
        else:
            n["remote"] = False
        continue
    if n.get("remote"):
        n["cover"] = resolve_new(n["coverKey"])
        n["dataUrl"] = resolve_new(n["dataKey"])
        n.pop("coverKey", None)
        n.pop("dataKey", None)
        # 新书正文按需从分片加载，目录只保留章节元数据
        for ch in n["chapters"]:
            ch.pop("blocks", None)
    else:
        n["cover"] = resolve_old(n["cover"])
        for ch in n["chapters"]:
            for b in ch["blocks"]:
                if isinstance(b, dict) and b.get("t") == "img":
                    b["src"] = resolve_old(b["src"])
    n["remote"] = bool(n.get("remote"))

data["logo"] = resolve_old("assets/logo.png")
data["ageGate"] = resolve_old("assets/age_gate.webp")
bios_path = os.path.join(WORK, "character_bios.json")
if os.path.exists(bios_path):
    data["bios"] = json.load(open(bios_path, encoding="utf-8"))
    print("Character bios:", len(data["bios"]))
else:
    data["bios"] = {}
    print("WARNING: character_bios.json missing")
avatars_path = os.path.join(WORK, "avatars_map.json")
if os.path.exists(avatars_path):
    avatars = json.load(open(avatars_path, encoding="utf-8"))
    data["avatars"] = avatars
    print("Avatars:", len(avatars))
else:
    data["avatars"] = {}
    print("WARNING: avatars_map.json missing")

data_js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
css = open(os.path.join(WORK, "styles.css"), encoding="utf-8").read()
js = open(os.path.join(WORK, "app.js"), encoding="utf-8").read()
tpl = open(os.path.join(WORK, "template.html"), encoding="utf-8").read()

html = tpl.replace("__CSS__", css).replace("__JS__", js).replace("__SITE_DATA_JSON__", data_js).replace("__LOGO_URL__", data["logo"])
out_path = os.path.join(OUT, "银勺小说站.html")
with open(out_path, "w", encoding="utf-8", newline="\n") as f:
    f.write(html)
print("Wrote", out_path, round(os.path.getsize(out_path) / 1024 / 1024, 2), "MiB")
print("Old assets:", len(url_map), "Storage assets:", len(storage_map), "Novels:", len(data["novels"]))