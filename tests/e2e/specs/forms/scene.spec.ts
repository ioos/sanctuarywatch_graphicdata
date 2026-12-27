import { UNREACHABLE, type Values } from '../../fixtures/edit-form';
import { addMedia, png, svg } from '../../fixtures/files';
import { formSuite, type Case } from '../../fixtures/form-suite';
import { PHP_VERSION } from '../../fixtures/golden-site';

/** The Scene form: every field, and every message (FRM-01 to FRM-03, SCN-08). */

const link = (kind: 'info' | 'photo', i: number, text: string, url: string): Values => ({ [`scene_${kind}${i}[scene_${kind}_text${i}]`]: text, [`scene_${kind}${i}[scene_${kind}_url${i}]`]: url });
const photos = (where: string, count = 6): Values => Object.fromEntries(Array.from({ length: count }, (_, i) => i + 1).map((i) => [`scene_photo${i}[scene_photo_location${i}]`, where]));
const sections = (names: string[]): Values => Object.fromEntries(names.map((name, i) => [`scene_section${i + 1}[scene_section_title${i + 1}]`, name]));

/** Infographics that are refused, and why. */
const BAD_SVGS: Record<string, [content: string, error: string | RegExp]> = {
    'no-icons.svg': [svg([]).replace('id="icons"', 'id="things"'), 'The infographic SVG must contain a layer named "icons".'],
    'unclosed.svg': [svg(['one']).replace('</svg>', ''), 'No closing SVG tag found in the infographic SVG.'],
    'broken.svg': [svg(['one']).replace('</g></svg>', '</svg>').replace('</g>\n</svg>', '\n</svg>'), 'Invalid XML structure in the infographic SVG.: Opening and ending tag mismatch: g line 4 and svg'],
    'infographic.png': [png(500, 400).toString('latin1'), 'The infographic file extension must be .svg.'],
};
// Playground's PHP 7.4 crashes on XML that is not valid, even without the
// plugin, and that stops every test in this file. Newer versions test these two.
if (PHP_VERSION === '7.4') {
    delete BAD_SVGS['unclosed.svg'];
    delete BAD_SVGS['broken.svg'];
}

formSuite({
    type: 'scene',
    setup: async (php, tutorial) => {
        const setup: Record<string, string> = {
            edit: (await tutorial('scene', 10)).editUrl,
            instance: String((await tutorial('instance', 4)).id),
            otherInstance: String((await tutorial('instance', 5)).id),
            'good.svg': await addMedia(php, 'good.svg', svg(['one', 'two'])),
            'photo.png': await addMedia(php, 'photo.png', png(300, 200)),
        };
        for (const [name, [content]] of Object.entries(BAD_SVGS)) setup[name] = await addMedia(php, name, Buffer.from(content, name.endsWith('.png') ? 'latin1' : 'utf8'));
        setup['gone.svg'] = setup['good.svg'].replace('good', 'gone');
        return setup;
    },
    open: (setup) => setup.edit,
    states: [
        {
            what: 'links to other sites, and a colour for each section',
            first: (setup) => ({ scene_location: setup.otherInstance, scene_info_entries: '6', scene_photo_entries: '6', ...photos('External'), scene_orphan_icon_action: 'color', scene_toc_style: 'accordion', scene_same_hover_color_sections: 'no', scene_section_number: '6' }),
        },
        {
            what: 'images of the site, and one colour for all sections',
            first: (setup) => ({ scene_location: setup.instance, scene_info_entries: '1', scene_photo_entries: '6', ...photos('Internal'), scene_orphan_icon_action: 'hide', scene_toc_style: 'sectioned_list', scene_same_hover_color_sections: 'yes', scene_section_number: '2' }),
        },
        { what: 'a plain list', first: (setup) => ({ scene_location: setup.instance, scene_info_entries: '0', scene_photo_entries: '2', ...photos('External', 2), scene_orphan_icon_action: 'translucent', scene_toc_style: 'list' }) },
    ],
    special: (setup) => ({ scene_infographic: setup['good.svg'], ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`scene_photo${i}[scene_photo_internal${i}]`, setup['photo.png']])) }),
    textField: 'scene_info1[scene_info_text1]',
    image: (setup) => ({ scene_infographic: setup['good.svg'] }),
    richText: 'scene_tagline',
    ranges: [
        { name: 'scene_info_entries', item: (i) => `scene_info${i}[scene_info_text${i}]` },
        { name: 'scene_photo_entries', item: (i) => `scene_photo${i}[scene_photo_text${i}]` },
    ],
    refusal: () => ({ scene_info_entries: '1', ...link('info', 1, 'Text', '') }),
    cases: [
        {
            what: 'everything that is required left blank',
            change: () => ({ post_title: '', scene_location: '', scene_infographic: '', scene_info_entries: '3', scene_photo_entries: '3', scene_toc_style: 'accordion', scene_section_number: '3', ...sections(['', 'Named', '']), ...link('info', 1, '', ''), ...link('info', 2, 'Text only', ''), ...link('info', 3, '', 'https://example.com/a'), ...photos('External', 3), ...link('photo', 1, '', ''), ...link('photo', 2, 'Text only', ''), ...link('photo', 3, '', 'https://example.com/a') }),
            errors: [
                'There is no scene title.',
                'The Instance field cannot be left blank.',
                'The Infographic field cannot be left blank.',
                'Scene section title 1 is blank.',
                'Scene section title 3 is blank.',
                ...['Info', 'Photo'].flatMap((kind) => [`The Scene ${kind} Link 1 is blank.`, `Error in Scene ${kind} Link 2`, `Error in Scene ${kind} Link 3`]),
            ],
        },
        { what: 'a table of contents without sections', change: () => ({ scene_toc_style: 'accordion', scene_section_number: '0' }), errors: ["If the field 'Table of contents style' is not set to List, then the 'Number of scene sections' field must be greater than 0."] },
        {
            what: 'addresses that are not one',
            change: () => ({ scene_info_entries: '1', scene_photo_entries: '1', ...link('info', 1, 'Text', 'not an address'), ...link('photo', 1, 'Text', 'example.com/no-scheme') }),
            errors: ['The URL for Scene Info Link 1 is not valid', 'The URL for Scene Photo Link 1 is not valid'],
        },
        { what: 'an infographic on another site', change: () => ({ scene_infographic: 'https://example.com/picture.svg' }), errors: ['The Infographic URL does not appear to reference a file on this site.'] },
        ...Object.entries(BAD_SVGS).map(([name, [, error]]): Case => ({ what: `the infographic ${name}`, change: (setup) => ({ scene_infographic: setup[name] }), errors: [error as string] })),
        {
            what: 'unreachable addresses',
            change: () => ({ scene_info_entries: '1', scene_photo_entries: '1', ...link('info', 1, 'Text', UNREACHABLE), ...link('photo', 1, 'Text', UNREACHABLE) }),
            warnings: ['The URL for Scene Info Link 1 cannot be accessed', 'The URL for Scene Photo Link 1 cannot be accessed'],
        },
    ],
});
