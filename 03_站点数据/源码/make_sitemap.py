import json, os
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = r'D:\pictures\ceshi\LIBRARY'
SRC = os.path.join(ROOT, '03_站点数据', '源码')
DATA = json.load(open(os.path.join(SRC, 'site_data.json'), encoding='utf-8'))
BASE = 'https://silspoon.github.io/LIBRARY/'
LASTMOD = DATA.get('generatedAt') or '2026-12-29'

urls = []
# 主要静态页面
for path in ['', '#/pending', '#/characters', '#/tags', '#/work', '#/submit']:
    urls.append((BASE + path, LASTMOD))

# 作品详情页（排除默认隐藏的 sex / gore 内容）
hidden_tags = {'sex', 'gore'}
books = [n for n in DATA['novels'] if not (set(n.get('tags', [])) & hidden_tags)]
for n in sorted(books, key=lambda x: x['id']):
    urls.append((BASE + '#/book/' + str(n['id']), LASTMOD))

# 标签页（排除 sensitive 分类标签本身）
for t in DATA['tags']:
    if t.get('kind') == 'sensitive' or t.get('name') in hidden_tags:
        continue
    urls.append((BASE + '#/tag/' + quote(t['name'], safe=''), LASTMOD))

xml_lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
]
for loc, mod in urls:
    xml_lines.append('  <url>')
    xml_lines.append('    <loc>' + escape(loc) + '</loc>')
    xml_lines.append('    <lastmod>' + mod + '</lastmod>')
    xml_lines.append('  </url>')
xml_lines.append('</urlset>')
open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write('\n'.join(xml_lines) + '\n')

robots = """# 银勺小说站 robots.txt
User-agent: *
Allow: /
Disallow: /03_站点数据/
Disallow: /03_%E7%AB%99%E7%82%B9%E6%95%B0%E6%8D%AE/
Disallow: /%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.txt
Disallow: /wrangler.jsonc
Disallow: /README.md

Sitemap: {base}sitemap.xml
""".format(base=BASE)
open(os.path.join(ROOT, 'robots.txt'), 'w', encoding='utf-8', newline='\n').write(robots)

print('sitemap urls:', len(urls), '| books:', len(books), '| tags:', len(urls) - len(books) - 6)
print('sitemap bytes:', os.path.getsize(os.path.join(ROOT, 'sitemap.xml')))
print('robots bytes:', os.path.getsize(os.path.join(ROOT, 'robots.txt')))