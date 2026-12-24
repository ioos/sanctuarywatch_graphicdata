import type { Values } from '../../fixtures/edit-form';
import { formSuite } from '../../fixtures/form-suite';

/** The About form: every field, and every message (FRM-01 to FRM-03). */

const box = (i: number, title: string, main: string): Values => ({ [`aboutBox${i}[aboutBoxTitle${i}]`]: title, [`aboutBox${i}[aboutBoxMain${i}]`]: main });
const incomplete = (i: number) => `In About Box ${i} , the title and "content: main" fields cannot be left blank.`;

formSuite({
    type: 'about',
    setup: async (_php, tutorial) => ({ edit: (await tutorial('about', 1000)).editUrl }),
    open: (setup) => setup.edit,
    states: [
        { what: 'ten boxes', first: () => ({ numberAboutBoxes: '10' }) },
        { what: 'one box', first: () => ({ numberAboutBoxes: '1' }) },
    ],
    textField: 'aboutBox1[aboutBoxTitle1]',
    richText: 'centralAbout[aboutDetail]',
    ranges: [{ name: 'numberAboutBoxes', item: (i) => `aboutBox${i}[aboutBoxTitle${i}]`, knownBug: 'B23: the boxes only follow the slider, not a number that is typed' }],
    noTitle: true,
    refusal: () => ({ numberAboutBoxes: '1', 'aboutBox1[aboutBoxTitle1]': '' }),
    cases: [
        {
            what: 'everything that is required left blank',
            change: () => ({ numberAboutBoxes: '4', 'centralAbout[aboutMain]': '', ...box(1, '', '<p>Text</p>'), ...box(2, 'Title', ''), ...box(3, '', ''), ...box(4, 'Title', '<p>Text</p>') }),
            errors: ['The "Central content: main" field cannot be left blank.', incomplete(1), incomplete(2), incomplete(3)],
        },
        { what: 'no boxes', change: () => ({ numberAboutBoxes: '0' }) },
    ],
});
