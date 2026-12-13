"""Preview changed canonical URLs. --submit notifies IndexNow only after verifying production."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
HOST = 'www.yucheckmate.com'
BASE = 'https://' + HOST + '/'


def load_live(url):
    with urlopen(url, timeout=12) as r:
        if r.status != 200 or r.url != url:
            raise ValueError('Unexpected response for ' + url)
        return r.read().decode('utf-8').replace('\r\n', '\n').strip()


def submit(changes):
    keyfile, = [p for p in ROOT.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', p.stem)]
    key = keyfile.stem
    if load_live(BASE + keyfile.name) != key:
        raise ValueError('Live IndexNow key mismatch')
    for url, page in changes.items():
        if load_live(url) != page.read_text(encoding='utf-8').strip():
            raise ValueError('Live page differs from local page: ' + url)
    data = {'host': HOST, 'key': key, 'keyLocation': BASE + keyfile.name, 'urlList': list(changes)}
    request = Request('https://api.indexnow.org/indexnow', json.dumps(data).encode(),
                      {'Content-Type': 'application/json; charset=utf-8'}, method='POST')
    with urlopen(request, timeout=20) as response:
        print('IndexNow HTTP', response.status, '(receipt only, not confirmation of indexing)')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pages', nargs='+', help='Changed HTML files, e.g. index.html column-kakao-evidence.html')
    parser.add_argument('--submit', action='store_true')
    args = parser.parse_args()
    public = {loc.text for loc in ET.parse(ROOT / 'sitemap.xml').findall('.//{*}loc')}
    changes = {}
    for file in args.pages:
        if not re.fullmatch(r'[a-z0-9_-]+\.html', file):
            parser.error('Expected a page in the site root')
        url = BASE + ('' if file == 'index.html' else Path(file).stem)
        if url not in public or urlsplit(url).hostname != HOST or not (ROOT / file).is_file():
            parser.error('Not a public page in sitemap.xml: ' + file)
        changes[url] = ROOT / file
    if args.submit:
        submit(changes)
    else:
        print('Preview only, no requests sent')
        print(*changes, sep='\n')


if __name__ == '__main__':
    main()
