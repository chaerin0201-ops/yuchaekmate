"""Run python -X utf8 search_pages.py to build local feeds or add --check to verify."""
import argparse
import html
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parent
BASE = 'https://www.yucheckmate.com/'
LIBRARY = 'yuchaekmate_column'
ZONE = timezone(timedelta(hours=9))
# Keep private pages and ad landings out. Change dates only on substantive revisions.
PAGES = ['index', *('yuchaekmate_' + key for key in (
    'report writing court settle evidence notice criminal plaintiff defendant brand '
    'expert faq success column pricing consult apply_consult apply_report calculator'
).split())]
UPDATED = dict.fromkeys(PAGES, '2026-12-13')


def extract(pattern, source):
    match = re.search(pattern, source, re.S)
    if not match:
        raise ValueError('Missing field: ' + pattern)
    return match[1]


def read(slug):
    return (ROOT / (slug + '.html')).read_text(encoding='utf-8')


def checked_url(slug):
    source = read(slug)
    url = BASE + (slug if slug != 'index' else '')
    if extract(r'rel="canonical" href="([^"]+)"', source) != url or 'noindex' in source:
        raise ValueError('Check indexing policy: ' + slug)
    if extract(r'property="og:url" content="([^"]+)"', source) != url:
        raise ValueError('Unexpected og:url: ' + slug)
    return url


def article(slug):
    s = read(slug)
    url = checked_url(slug)
    graph = json.loads(extract(r'<script type="application/ld\+json">(.*?)</script>', s))['@graph']
    info = next(obj for obj in graph if obj['@type'] == 'Article')
    if info['mainEntityOfPage'] != url:
        raise ValueError('Article URL mismatch: ' + slug)
    body = extract(r'<main id="article" class="article">(.*?)</main>', s).strip()
    body = re.sub(r'href="(/[^"]*)"', lambda m: 'href="' + urljoin(BASE, m[1]) + '"', body)
    return dict(url=url, title=info['headline'], body=body, updated=info['dateModified'],
                date=info['datePublished'], desc=extract(r'<p class="dek">(.*?)</p>', s),
                topic=extract(r'<div class="category">([^<]+)<', s))


def catalog(articles):
    cards, entries = [], []
    for i, a in enumerate(articles, 1):
        title = html.escape(a['title'])
        desc = html.escape(html.unescape(re.sub('<[^>]*>', ' ', a['desc'])))
        topic = html.escape(a['topic'])
        path = urlsplit(a['url']).path
        date = datetime.fromisoformat(a['date']).strftime('%Y. %m. %d.')
        cards.append(f'    <a href="{path}" data-topic="{topic}"><span>{topic}</span>'
                     f'<h3>{title}</h3><p>{desc}</p><small>{date}</small></a>')
        entries.append({'@type': 'ListItem', 'position': i, 'name': a['title'], 'url': a['url']})
    data = {'@context': 'https://schema.org', '@type': 'CollectionPage',
            'url': BASE + LIBRARY, 'name': '상간소송 칼럼',
            'mainEntity': {'@type': 'ItemList', 'itemListElement': entries}}
    schema = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    result = read(LIBRARY)
    for tag, text in [('guides:start', '\n'.join(cards)),
                      ('library:begin', f'<script type="application/ld+json">{schema}</script>')]:
        start = '<!-- ' + tag + ' -->'
        end = '<!-- ' + tag.split(':')[0] + ':end -->'
        first, rest = result.split(start)
        result = first + start + '\n' + text + '\n' + end + rest.split(end)[1]
    return result


def xml(tree):
    ET.indent(tree)
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(tree, encoding='unicode') + '\n'


def rss(articles):
    root = ET.Element('rss', version='2.0', attrib={'xmlns:atom': 'http://www.w3.org/2005/Atom'})
    channel = ET.SubElement(root, 'channel')
    ET.SubElement(channel, 'title').text = '유책메이트 상간소송 칼럼'
    ET.SubElement(channel, 'link').text = BASE + LIBRARY
    ET.SubElement(channel, 'description').text = '증거, 위자료, 피고 대응, 합의와 변호사 비용에 관한 상담 준비 자료'
    ET.SubElement(channel, 'language').text = 'ko-KR'
    ET.SubElement(channel, 'atom:link', href=BASE + 'rss.xml', rel='self', type='application/rss+xml')
    for a in articles:
        item = ET.SubElement(channel, 'item')
        ET.SubElement(item, 'title').text = a['title']
        ET.SubElement(item, 'link').text = a['url']
        ET.SubElement(item, 'guid', isPermaLink='true').text = a['url']
        ET.SubElement(item, 'category').text = a['topic']
        date = datetime.fromisoformat(a['date']).replace(tzinfo=ZONE)
        ET.SubElement(item, 'pubDate').text = format_datetime(date)
        ET.SubElement(item, 'description').text = a['body']
    return xml(root)


def sitemap(articles):
    root = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    pages = [(checked_url(slug), UPDATED[slug]) for slug in PAGES]
    for url, updated in pages + [(a['url'], a['updated']) for a in articles]:
        row = ET.SubElement(root, 'url')
        ET.SubElement(row, 'loc').text = url
        ET.SubElement(row, 'lastmod').text = updated
    return xml(root)


def check_links(catalog_html, articles):
    """Follow static links from home only, even if a page is in the sitemap."""
    urls = {checked_url(slug) for slug in PAGES} | {a['url'] for a in articles}
    titles, descriptions, visited = set(), set(), set()
    pending = {BASE}
    while pending:
        url = pending.pop()
        visited.add(url)
        slug = urlsplit(url).path[1:] or 'index'
        source = catalog_html if slug == LIBRARY else read(slug)
        title = extract(r'<title>(.*?)</title>', source)
        desc = extract(r'name="description" content="([^"]+)"', source)
        if title in titles or desc in descriptions:
            raise ValueError('Duplicate title or description: ' + url)
        titles.add(title)
        descriptions.add(desc)
        for schema in re.findall(r'<script type="application/ld\+json">(.*?)</script>', source, re.S):
            json.loads(schema)
        markup = re.sub(r'<script\b.*?</script>|<!--.*?-->', '', source, flags=re.S)
        if len(re.findall(r'<h1\b', markup)) != 1:
            raise ValueError('Expected one H1: ' + url)
        for href in re.findall(r'<a\s[^>]*?href="([^"]+)"', markup):
            dest = urljoin(url, href).split('#')[0].split('?')[0]
            if dest in urls and dest not in visited:
                pending.add(dest)
    if urls - visited:
        raise ValueError('Missing static links to ' + ', '.join(sorted(urls - visited)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    articles = [article(p.stem) for p in sorted(ROOT.glob('column-*.html'))]
    articles.sort(key=lambda a: a['date'], reverse=True)
    outputs = {LIBRARY + '.html': catalog(articles), 'rss.xml': rss(articles), 'sitemap.xml': sitemap(articles)}
    check_links(outputs[LIBRARY + '.html'], articles)
    for name, content in outputs.items():
        path = ROOT / name
        if name.endswith('.xml'):
            ET.fromstring(content)
        if path.exists() and path.read_text(encoding='utf-8') == content:
            continue
        if args.check:
            raise SystemExit('Regenerate ' + name + ' with search_pages.py')
        path.write_bytes(content.encode('utf-8'))
    print(f'OK: {len(PAGES) + len(articles)} sitemap pages, {len(articles)} full RSS items')


if __name__ == '__main__':
    main()
