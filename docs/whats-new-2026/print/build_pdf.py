#!/usr/bin/env python3
"""Build the PDF edition of the What's new newsletter.

Reads the newsletter text from ../README.md (the same source the web page
uses), lays it out with print.css and the page plan in layout.json, and prints
it to ../<output> with headless Google Chrome or Chromium.

Usage:
    python3 docs/whats-new-2026/print/build_pdf.py            # write the PDF
    python3 docs/whats-new-2026/print/build_pdf.py --html x.html  # also keep the print HTML

Set CHROME to the browser's executable if it isn't found automatically.
Needs Python 3.8+ and nothing outside the standard library.
"""
import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ISSUE_DIR = HERE.parent

CHROME_CANDIDATES = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
]


def find_chrome():
    if os.environ.get('CHROME'):
        return os.environ['CHROME']
    for c in CHROME_CANDIDATES:
        if Path(c).is_file() or shutil.which(c):
            return shutil.which(c) or c
    sys.exit('Google Chrome or Chromium not found. Set CHROME to its executable.')


def slug(s):
    """Heading id, matching the web page's renderer in ../index.html."""
    return re.sub(r'[^a-z0-9 -]', '', s.lower()).replace(' ', '-')


def inline(s):
    """Inline Markdown, matching the web page's renderer in ../index.html."""
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'\*([^*]+)\*', r'<em>\1</em>', s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    s = re.sub(r'\[([^\]]+)\]\((#[\w-]+)\)', r'<a href="\2">\1</a>', s)
    return s


def image(alt, name, layout):
    cap = layout['image_max_height_pt'].get(name)
    style = f' style="max-height:{cap}pt"' if cap else ''
    return f'<img src="{(ISSUE_DIR / name).as_uri()}" alt="{html.escape(alt)}"{style}>'


def block(b, layout):
    """One Markdown block, using the same subset as the web page."""
    lines = b.split('\n')
    m = re.match(r'^(#+) (.+)$', b)
    if m:
        n = len(m.group(1))
        return f'<h{n} id="{slug(m.group(2))}">{inline(m.group(2))}</h{n}>'
    if b.startswith('Sanctuary Watch will use'):
        # Same topic-button example the web page draws after this paragraph.
        return ('<p>' + inline(b) + '</p><div class="example"><span>Coral bleaching ▾</span>'
                '<span>Coral bleaching curves</span></div>')
    m = re.match(r'^!\[([^\]]*)\]\(([\w-]+\.(?:jpg|png|svg))\)$', b)
    if m:
        return image(m.group(1), m.group(2), layout)
    m = re.match(r'^<img src="([\w-]+\.(?:jpg|png|svg))"[^>]*alt="([^"]+)">$', b)
    if m:
        return image(m.group(2), m.group(1), layout)
    if b.startswith('|'):
        rows = []
        for i, row in enumerate(lines):
            if i == 1:
                continue
            tag = 'td' if i else 'th'
            cells = [c.strip() for c in row.split('|')[1:-1]]
            rows.append('<tr>' + ''.join(f'<{tag}>{inline(c)}</{tag}>' for c in cells) + '</tr>')
        return '<table>' + ''.join(rows) + '</table>'
    if b.startswith('- '):
        return '<ul>' + ''.join(f'<li>{inline(l[2:])}</li>' for l in lines) + '</ul>'
    return '<p>' + inline(b) + '</p>'


def build_html(layout):
    text = (ISSUE_DIR / 'README.md').read_text(encoding='utf-8').strip()
    blocks = re.split(r'\n\s*\n+', text)
    title, date, index_title, *rest = blocks
    issue, period = date.replace('**', '').split(' · ')
    first = next(i for i, b in enumerate(rest) if b.startswith('## '))
    contents, stories = rest[:first], rest[first:]

    # Contents: one group per numbered section.
    groups = []
    for b in contents:
        if b.startswith('**['):
            groups.append([b])
        else:
            groups[-1].append(b)

    def group_html(g):
        head = re.match(r'^\*\*\[([^\]]+)\]\((#[\w-]+)\)\*\*$', g[0])
        return (f'<div class="group"><p class="gh"><a href="{head.group(2)}">{inline(head.group(1))}</a></p>'
                + ''.join(block(b, layout) for b in g[1:]) + '</div>')

    left = layout['contents_left_groups']
    href, label = layout['cover_link']
    cover = f'''
<header id="top"><div class="brand"><img src="{(ISSUE_DIR / 'graphic-data-logo.png').as_uri()}" alt="">Graphic Data</div>
<div class="issue">{inline(issue)}<time>{inline(period)}</time></div></header>
<div class="cover" style="background-image:linear-gradient(90deg,#032b37f5 0%,#042f3bd6 32%,#042f3b00 85%),url('{(ISSUE_DIR / 'kelp-cover.jpg').as_uri()}')">
<div class="eyebrow">Sanctuary Watch edition</div>
<h1>{inline(title[2:])}</h1>
<p>{inline(layout['cover_text'])}</p>
<a href="{href}">{inline(label)}</a></div>
<small class="credit">{inline(layout['cover_credit'])}</small>
<nav id="contents"><h2>{inline(index_title.replace('**', ''))}</h2><div class="cols">
<div>{''.join(group_html(g) for g in groups[:left])}</div>
<div>{''.join(group_html(g) for g in groups[left:])}</div></div></nav>'''

    # Stories: a section intro (## heading) or a story (### heading) with the blocks after it.
    units, order, section, key = {}, [], None, None
    for b in stories:
        m = re.match(r'^(#{2,3}) (.+)$', b)
        if m:
            if len(m.group(1)) == 2:
                section = m.group(2)
            key = slug(m.group(2))
            units[key] = {'section': section, 'intro': len(m.group(1)) == 2,
                          'blocks': [] if len(m.group(1)) == 2 else [b]}
            order.append(key)
        else:
            units[key]['blocks'].append(b)

    planned = [k for p in layout['pages'] for k in p]
    unknown = [k for k in planned if k not in units]
    missing = [k for k in order if k not in planned and units[k]['blocks']]
    if unknown or missing:
        sys.exit('layout.json pages do not match README.md headings.\n'
                 f'  Not in README.md: {unknown}\n  Not placed on a page: {missing}')

    pages = []
    for p in layout['pages']:
        body = []
        for k in p:
            u = units[k]
            if u['intro']:
                t = layout['section_intro_titles'].get(k)
                body.append(f'<span id="{k}"></span>' + (f'<h3>{inline(t)}</h3>' if t else ''))
            body.extend(block(b, layout) for b in u['blocks'])
        pages.append(f'<section class="page"><div class="runhead">'
                     f'<span>Graphic Data / {inline(units[p[0]]["section"])}</span>'
                     f'<a href="#contents">Contents ↑</a></div>{"".join(body)}</section>')

    footer = f'Graphic Data · {issue} · {period}'.replace('\\', '\\\\').replace('"', '\\"')
    css = (HERE / 'print.css').read_text(encoding='utf-8').replace('__FOOTER__', footer)
    doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>{inline(issue)} · What’s new in Graphic Data</title><style>{css}</style></head>
<body><main>{cover}{''.join(pages)}</main></body></html>'''
    return doc, 1 + len(pages)


def page_count(pdf):
    return len(re.findall(rb'/Type\s*/Page(?![s\w])', pdf.read_bytes()))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--html', type=Path, help='also save the print HTML here, for checking in a browser')
    args = ap.parse_args()

    layout = json.loads((HERE / 'layout.json').read_text(encoding='utf-8'))
    doc, planned = build_html(layout)
    out = ISSUE_DIR / layout['output']

    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / 'print.html'
        page.write_text(doc, encoding='utf-8')
        if args.html:
            args.html.write_text(doc, encoding='utf-8')
        pdf = Path(tmp) / 'out.pdf'
        subprocess.run([find_chrome(), '--headless', '--disable-gpu', '--allow-file-access-from-files',
                        '--no-pdf-header-footer', '--virtual-time-budget=5000',
                        f'--print-to-pdf={pdf}', page.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        printed = page_count(pdf)
        shutil.copyfile(pdf, out)

    print(f'Wrote {out} ({printed} pages)')
    if printed != planned:
        print(f'Warning: layout.json plans {planned} pages but {printed} were printed, so a page '
              'overflowed. Lower image_max_height_pt for images on the long page, or move a story '
              'to its own page.', file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
