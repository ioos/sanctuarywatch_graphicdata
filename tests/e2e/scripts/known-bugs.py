"""Show why each test marked with test.fail() fails, to check that it is because of the bug it names.

    PLAYWRIGHT_JSON_OUTPUT_NAME=known.json npx playwright test specs/forms --project=desktop --reporter=json > /dev/null
    python3 scripts/known-bugs.py known.json
"""
import json
import re
import sys


def walk(suite, file):
    for spec in suite.get('specs', []):
        for test in spec['tests']:
            marks = [a.get('description', '') for a in test.get('annotations', []) if a['type'] == 'fail']
            if not marks:
                continue
            result = test['results'][-1] if test['results'] else {}
            print('##', file, '|', spec['title'], '|', result.get('status'), '|', marks[0])
            for error in result.get('errors', [])[:3]:
                message = re.sub(r'\x1b\[[0-9;]*m', '', error.get('message', ''))
                print('    ', ' / '.join(line.strip() for line in message.splitlines() if line.strip())[:420])
    for child in suite.get('suites', []):
        walk(child, file)


for suite in json.load(open(sys.argv[1]))['suites']:
    walk(suite, suite['file'])
