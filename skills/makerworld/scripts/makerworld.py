import argparse
import html
import json
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def get(path):
    request = Request('https://api.bambulab.com/v1/' + path, headers={'User-Agent': 'Mozilla/5.0'})
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def model(item):
    return {
        'id': item['id'], 'title': item['title'], 'designer': item['designCreator']['name'],
        'url': f"https://makerworld.com/en/models/{item['id']}-{item['slug']}",
        'cover': item.get('cover') or item.get('coverUrl'), 'license': item.get('license'),
        'prints': item.get('printCount'), 'downloads': item.get('downloadCount'),
        'likes': item.get('likeCount'), 'tags': item.get('tags'),
    }


def plain(value):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', value or '')).split())


def profile(item, url):
    info = item.get('extention', {}).get('modelInfo', {})
    printers = [info.get('compatibility'), *(info.get('otherCompatibility') or [])]
    return {
        'title': item['title'], 'url': f"{url}#profileId-{item['id']}",
        'a1Nozzles': [p.get('nozzleDiameter') for p in printers if p and p.get('devProductName') == 'A1'],
        'settings': info.get('projectSettings'), 'plates': len(info.get('plates') or []),
        'seconds': item.get('prediction'), 'grams': item.get('weight'), 'ams': item.get('needAms'),
        'materials': sorted({f['type'] for f in item.get('instanceFilaments') or []}),
        'notes': plain(item.get('summary')),
    }


parser = argparse.ArgumentParser()
commands = parser.add_subparsers(required=True, dest='command')
search = commands.add_parser('search')
search.add_argument('keyword')
search.add_argument('--sort', default='score', choices=['score', 'hotScore', 'newUploads', 'downloadCount'])
search.add_argument('--limit', type=int, default=10)
search.add_argument('--offset', type=int, default=0)
commands.add_parser('details').add_argument('id', type=int)
args = parser.parse_args()

if args.command == 'search':
    query = urlencode(dict(keyword=args.keyword, limit=args.limit, offset=args.offset, orderBy=args.sort, designType=0))
    data = get('search-service/select/design2?' + query)
    result = {'total': data['total'], 'hits': [model(hit) for hit in data['hits']]}
else:
    data = get(f'design-service/design/{args.id}')
    result = model(data)
    result['description'] = plain(data.get('summary'))
    result['profiles'] = [profile(p, result['url']) for p in data.get('instances') or []]

print(json.dumps(result, ensure_ascii=False))
