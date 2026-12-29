/** Run: node --experimental-vm-modules tests/editor-text/editor-text.test.cjs
 * How the text of the text editors, as WordPress stores it, becomes HTML.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const file = path.resolve(__dirname, '../../plugins/graphic_data_plugin/includes/figures/js/editor-text.js');

const cases = {
    'no text': [['', null, undefined, ' \r\n \r\n'], ''],
    'one line': [['One'], '<p>One</p>'],
    'Enter': [['One\r\n\r\nTwo', 'One\n\nTwo', 'One\n \n\nTwo\n', '<p>One</p>\n<p>Two</p>'], '<p>One</p><p>Two</p>'],
    'Shift+Enter': [['One\r\nTwo', 'One\nTwo', 'One<br>Two', 'One<br />\nTwo', '<p>One<br />\r\nTwo</p>'], '<p>One<br>Two</p>'],
    'both': [['One\r\nTwo\r\n\r\nThree'], '<p>One<br>Two</p><p>Three</p>'],
    'a list after a line': [['One\r\n<ul>\r\n \t<li>a</li>\r\n \t<li>b\r\nc</li>\r\n</ul>\r\nTwo'], '<p>One</p><ul><li>a</li><li>b<br>c</li></ul><p>Two</p>'],
    'headings and quotes': [['<h3>One</h3>\nTwo\n<blockquote>a\n\nb</blockquote>\n<hr />\nThree'], '<h3>One</h3><p>Two</p><blockquote><p>a</p><p>b</p></blockquote><hr /><p>Three</p>'],
    'links and formatting': [['See <a\nhref="https://example.org/a?b=1&amp;c=2">this</a>\n<em>now</em>'], '<p>See <a href="https://example.org/a?b=1&amp;c=2">this</a><br><em>now</em></p>'],
    'text with its own line ends': [['<pre>a\n\nb</pre>'], '<pre>a\n\nb</pre>'],
    'an alignment': [['<p style="text-align: center;">One\nTwo</p>\nThree'], '<p style="text-align: center;">One<br>Two</p><p>Three</p>'],
};

test('text of the text editors', async (t) => {
    const mod = new vm.SourceTextModule(fs.readFileSync(file, 'utf8'));
    await mod.link(() => assert.fail('no imports expected'));
    await mod.evaluate();
    for (const [name, [texts, html]] of Object.entries(cases)) {
        await t.test(name, () => texts.forEach((text) => assert.equal(mod.namespace.editorTextToHtml(text), html, JSON.stringify(text))));
    }
});
