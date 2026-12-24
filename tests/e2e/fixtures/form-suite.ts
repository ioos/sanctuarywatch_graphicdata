import type { Page } from '@playwright/test';
import { EditForm, failUnreachableLinks, fieldsOf, keepPost, restorePost, richText, storedFields, storedTitle, trickyText, type Field, type FormType, type Values } from './edit-form';
import { test, expect } from './playground';

type Php = (code: string) => Promise<any>;
/** What a spec prepares on its site: files, and posts to choose. */
export type Setup = Record<string, string>;

/** A form in a certain state. Together, the states of a form show all its fields. */
export type State = {
    what: string;
    /** Set first, in this order, since other fields depend on these. The rest of the visible fields get a value of their own. */
    first: (setup: Setup) => Values;
    open?: string;
    knownBug?: string;
};

/** A slider for how many of something there are, and a field that each of them has. */
export type Range = { name: string; item: (i: number) => string; first?: Values; min?: number; knownBug?: string };

/** One way to fill in the form, and everything the editor should be told about it. */
export type Case = {
    what: string;
    change: (setup: Setup) => Values;
    errors?: string[];
    warnings?: string[];
    /** Fields that rightly show something else than what was entered afterwards. */
    afterwards?: Values;
    open?: string;
    knownBug?: string;
};

export type FormSpec = {
    type: FormType;
    /** The edit screen to start each test from. `name` is a case's `open`. */
    open: (setup: Setup, name?: string) => string;
    setup: (php: Php, tutorial: (type: any, id: number) => Promise<{ id: number; editUrl: string }>) => Promise<Setup>;
    states: State[];
    /** Fields that no state fills in, with the reason. */
    skipped?: Record<string, string>;
    /** Values that only make sense for these fields. */
    special?: (setup: Setup) => Values;
    cases: Case[];
    /** A change that the form refuses, for the tests of what is left on screen. */
    refusal: (setup: Setup) => Values;
    /** A plain text field and an image field that are always there. */
    textField?: string;
    image?: (setup: Setup) => Values;
    richText?: string;
    ranges?: Range[];
    /** The form has no title field. */
    noTitle?: boolean;
};

/** A new value for a field, which differs from the one it has. */
async function newValue(form: EditForm, field: Field, index: number): Promise<string> {
    const current = await form.control(field.name).inputValue();
    switch (field.type) {
        case 'text':
            return /_url\d*$/.test(field.id) ? `https://example.com/${field.id}?a=1&b=${index}` : trickyText(field.id);
        case 'editor':
            return richText(field.id);
        case 'color':
            return `#${(0x102030 + index * 0x010305).toString(16).padStart(6, '0')}`;
        case 'number': {
            const most = Number((await form.control(field.name).getAttribute('max')) ?? 7);
            return current === String(most) ? String(most - 1) : String(most);
        }
        case 'checkbox':
            return (await form.control(field.name).isChecked()) ? '' : 'yes';
        case 'range':
            return current === String(field.max) ? String(field.max! - 1) : String(field.max);
        case 'select':
            return (await form.options(field.name)).filter((option) => option !== current).at(-1) ?? current;
        default:
            throw new Error(`Give ${field.name}, of type ${field.type}, a value in the spec.`);
    }
}

/** The tests that every form gets (FRM-01 to FRM-03). Each starts from what is stored, and stores it again at the end. */
export function formSuite(spec: FormSpec): void {
    const { type } = spec;
    const filled = new Set<string>();
    const kept = new Set<number>();
    let prepared: Setup | undefined;

    test.describe(`${type} form`, () => {
        test.setTimeout(150_000);
        // Cases with an image that does not exist: B22, which has a test in specs/forms/effects.spec.ts.
        test.beforeEach(({ allowPhpErrors, allowConsoleErrors }) => {
            allowPhpErrors([/fields\/image\.php:84/]);
            allowConsoleErrors([/unreachable\.example\.com/]);
        });

        const start = async (page: Page, php: Php, tutorial: any, name?: string) => {
            if (!prepared) {
                await failUnreachableLinks(php);
                prepared = await spec.setup(php, tutorial);
            }
            const url = spec.open(prepared, name);
            const id = Number(new URL(url, 'http://site').searchParams.get('post'));
            await (kept.has(id) ? restorePost : keepPost)(php, id);
            kept.add(id);
            return { form: await new EditForm(page, type).open(url), setup: prepared, id };
        };

        const keeps = ({ what, first, open, knownBug }: State) =>
            test(`every field keeps what is entered: ${what}`, async ({ adminPage: page, php, tutorial }) => {
                if (knownBug) test.fail(true, knownBug);
                const { form, setup } = await start(page, php, tutorial, open);
                const fields = await fieldsOf(php, type);
                const given: Values = { ...first(setup) };
                await form.setAll(given);
                const special = spec.special?.(setup) ?? {};
                const before = await form.values();
                const names = ['post_title', ...fields.map((field) => field.name)].filter((name) => name in before && !(name in given));
                for (const [index, name] of names.entries()) {
                    const field = fields.find((one) => one.name === name) ?? ({ name, id: name, type: 'text' } as Field);
                    given[name] = special[name] ?? (await newValue(form, field, index));
                    await form.set(name, given[name]);
                }
                for (const name of Object.keys(given)) filled.add(name);
                const entered = await form.values(Object.keys(given));
                // The text editors tidy up what they are given; the rest has to hold it as it is.
                for (const field of fields) if (field.name in given && field.type !== 'editor') expect(entered[field.name].trim(), field.name).toBe(given[field.name]);

                const messages = await form.save();
                expect(messages.errors).toEqual([]);
                expect(messages.saved).toBe(true);
                await expect.poll(() => form.values(Object.keys(given))).toEqual(entered);
                await page.reload();
                await form.ready();
                await expect.poll(() => form.values(Object.keys(given))).toEqual(entered);
            });

        spec.states.filter((state) => !state.knownBug).forEach(keeps);

        test('the tests above fill in every field', async ({ php }) => {
            const left = (await fieldsOf(php, type)).map((field) => field.name).filter((name) => !filled.has(name));
            test.skip(!filled.size, 'Only with the tests above');
            expect(left).toEqual(Object.keys(spec.skipped ?? {}));
        });

        // Playwright may go on in a new worker, with a new site, after a test that fails as expected.
        spec.states.filter((state) => state.knownBug).forEach(keeps);

        if (spec.textField) {
            test('double quotes and tags in a text field are kept, and stay text', async ({ adminPage: page, php, tutorial }) => {
                const { form } = await start(page, php, tutorial);
                const text = `The "blue" one" autofocus onfocus="window.hacked=1`;
                await form.set(spec.textField!, text);
                expect((await form.save()).saved).toBe(true);
                expect(await form.control(spec.textField!).inputValue()).toBe(text);
                expect(await page.evaluate(() => (window as any).hacked)).toBeUndefined();
            });
        }

        for (const { name, item, first = {}, min = 0, knownBug } of spec.ranges ?? []) {
            test(`${name} shows as many as are chosen, with the slider or by typing`, async ({ adminPage: page, php, tutorial }) => {
                if (knownBug) test.fail(true, knownBug);
                const { form } = await start(page, php, tutorial);
                await form.setAll(first);
                const max = Number(await form.control(name).getAttribute('max'));
                const box = form.control(name).locator('xpath=following-sibling::input[1]');
                const shown = async () => {
                    const rows: number[] = [];
                    for (let i = 1; i <= max; i++) if (await form.row(item(i)).isVisible()) rows.push(i);
                    return rows;
                };
                const upTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
                for (const count of [max, min, min + 1]) {
                    await form.control(name).fill(String(count));
                    await expect(box).toHaveValue(String(count));
                    expect(await shown()).toEqual(upTo(count));
                }
                for (const count of [max, min]) {
                    await box.fill(String(count));
                    await box.blur();
                    await expect(form.control(name)).toHaveValue(String(count));
                    expect(await shown(), `${count} typed`).toEqual(upTo(count));
                }
            });
        }

        if (!spec.noTitle) {
            test('a refused save leaves the title alone', async ({ adminPage: page, php, tutorial }) => {
                test.fail(true, 'B19: the new title is stored, though the save is refused');
                const { form, setup, id } = await start(page, php, tutorial);
                const title = await storedTitle(php, id);
                await form.setAll({ ...spec.refusal(setup), post_title: 'Another title' });
                expect((await form.save()).saved).toBe(false);
                expect(await storedTitle(php, id)).toBe(title);
            });
        }

        const refused = async (page: Page, php: Php, tutorial: any, extra: (setup: Setup) => Values) => {
            const { form, setup } = await start(page, php, tutorial);
            await form.setAll({ ...extra(setup), ...spec.refusal(setup) });
            const entered = await form.values(Object.keys(extra(setup)));
            expect((await form.save()).saved).toBe(false);
            await expect.poll(() => form.values(Object.keys(entered)), { timeout: 5_000 }).toEqual(entered);
        };
        if (spec.image) {
            test('a chosen image is still there after a refused save', async ({ adminPage: page, php, tutorial }) => {
                test.fail(true, 'B17: the image that was chosen is replaced by the stored one');
                await refused(page, php, tutorial, spec.image!);
            });
        }
        if (spec.richText) {
            test('formatted text is still formatted after a refused save', async ({ adminPage: page, php, tutorial }) => {
                test.fail(true, 'B18: bold, links and paragraphs are taken out of the text');
                await refused(page, php, tutorial, () => ({ [spec.richText!]: richText('Text') }));
            });
        }

        for (const { what, change, errors = [], warnings = [], afterwards = {}, open, knownBug } of spec.cases) {
            test(`${errors.length ? 'refused' : warnings.length ? 'saved with a warning' : 'saved'}: ${what}`, async ({ adminPage: page, php, tutorial }) => {
                if (knownBug) test.fail(true, knownBug);
                const { form, setup, id } = await start(page, php, tutorial, open);
                const fields = await fieldsOf(php, type);
                const stored = await storedFields(php, id);
                await form.setAll(change(setup));
                // Images and formatted text: see the tests above.
                const held = async () => {
                    const values = await form.values();
                    for (const field of fields) if (errors.length && ['image', 'editor'].includes(field.type)) delete values[field.name];
                    return values;
                };
                const entered = { ...(await held()), ...afterwards };
                expect(await form.save()).toEqual({ errors, warnings, saved: !errors.length });
                await expect.poll(held).toEqual(entered);
                const after = await storedFields(php, id);
                if (errors.length) {
                    expect(after).toEqual(stored);
                    // The messages are shown once.
                    await page.reload();
                    await form.ready();
                    expect(await form.messages()).toEqual({ errors: [], warnings: [], saved: false });
                }
            });
        }
    });
}
