"""Shorten the failures in logs of Playwright's list reporter: python3 scripts/failures.py <log>..."""
import re
import sys

for path in sys.argv[1:]:
    text = re.sub(r'\x1b\[[0-9;]*m', '', open(path).read())
    seen = set()
    for part in re.split(r'\n  (?=\d+\) \[)', text)[1:]:
        lines = part.split('\n')
        title = lines[0].split('›')[-1][:100]
        if title in seen:
            continue
        seen.add(title)
        kept = []
        for line in lines[1:]:
            if 'attachment #' in line:
                break
            if re.match(r'\s+(Error|TimeoutError|- |\+ |Expected|Received|Warning|pageerror|console\.error|Call log|PHP|at .*js)', line) or re.match(r'\s+>\s*\d+ \|', line):
                kept.append(line[:330])
        print('##', path.split('/')[-1], title)
        print('\n'.join(kept[:14]))
