# Portal sürümü için Google yazı tiplerini pakete gömer (CrazyGames dış kaynak istemiyor).
# Kullanım: python3 tools/portal-fonts.py dist/web
import re, sys, os, urllib.request, glob
out = sys.argv[1]; os.makedirs(out + '/fonts', exist_ok=True)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30).read()
links = set()
for f in glob.glob(out + '/*.html'):
    links |= set(re.findall(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/[^"]+)"', open(f).read()))
css_all = ''
for u in links:
    css = get(u.replace('&amp;', '&')).decode()
    blocks = re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', css, re.S)
    for sub, b in blocks:
        if sub not in ('latin', 'latin-ext'): continue
        def fix(m):
            src = m.group(1); name = src.rsplit('/', 1)[1]
            p = out + '/fonts/' + name
            if not os.path.exists(p): open(p, 'wb').write(get(src))
            return 'url(./' + name + ')'
        css_all += re.sub(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', fix, b) + '\n'
open(out + '/fonts/fonts.css', 'w').write(css_all)
for f in glob.glob(out + '/*.html'):
    s = open(f).read()
    s = re.sub(r'<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*>\n?', '', s)
    s = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"]+">', '<link rel="stylesheet" href="./fonts/fonts.css">', s)
    open(f, 'w').write(s)
print('fonts:', len(os.listdir(out + '/fonts')) - 1, 'files')
