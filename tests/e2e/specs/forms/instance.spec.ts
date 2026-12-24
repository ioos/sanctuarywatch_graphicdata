import { UNREACHABLE } from '../../fixtures/edit-form';
import { addMedia, png, svg } from '../../fixtures/files';
import { formSuite } from '../../fixtures/form-suite';

/** The Instance form: every field, and every message (FRM-01 to FRM-03). */

const title = (i: number) => `instance_footer_column${i}[instance_footer_column_title${i}]`;
const content = (i: number) => `instance_footer_column${i}[instance_footer_column_content${i}]`;
const NO_SCENE = 'No overview scene is set. This will cause several issues with the display of the instance until it is corrected.';
const NO_TILE = 'No tile image is set. This will cause an issue with the display of the front page of the site until it is corrected.';
const TILE = "The image specified by the 'Tile image' field";

formSuite({
    type: 'instance',
    setup: async (php, tutorial) => {
        const files = { 'tile.svg': svg([]), 'square.png': png(400, 400), 'small.png': png(200, 160), 'big.png': png(1250, 1000), 'good.png': png(500, 400) };
        const setup: Record<string, string> = { edit: (await tutorial('instance', 3)).editUrl };
        for (const [name, file] of Object.entries(files)) setup[name] = await addMedia(php, name, file);
        setup['gone.png'] = setup['good.png'].replace('good', 'gone');
        // It has no scenes, so none can be chosen.
        setup.empty = await php(`
            $id = wp_insert_post(array('post_type' => 'instance', 'post_status' => 'publish', 'post_title' => 'Without scenes'));
            foreach (array('instance_short_title' => 'Bare', 'instance_slug' => 'bare', 'instance_status' => 'Draft', 'instance_type' => get_post_meta(${(await tutorial('instance', 3)).id}, 'instance_type', true), 'instance_legacy_content' => 'no', 'instance_footer_columns' => 0) as $key => $value) update_post_meta($id, $key, $value);
            return get_edit_post_link($id, 'raw');`);
        return setup;
    },
    open: (setup, name = 'edit') => setup[name],
    states: [
        { what: 'three footer columns and older content', first: () => ({ instance_footer_columns: '3', instance_legacy_content: 'yes' }) },
        { what: 'one footer column', first: () => ({ instance_footer_columns: '1', instance_legacy_content: 'no' }) },
    ],
    special: (setup) => ({ instance_slug: 'another-slug', instance_tile: setup['good.png'] }),
    textField: 'instance_short_title',
    image: (setup) => ({ instance_tile: setup['good.png'] }),
    richText: content(1),
    ranges: [{ name: 'instance_footer_columns', item: title }],
    refusal: () => ({ instance_footer_columns: '2', instance_short_title: '' }),
    cases: [
        {
            what: 'everything that is required left blank',
            change: () => ({ instance_footer_columns: '3', instance_legacy_content: 'yes', post_title: '', instance_short_title: '', instance_slug: '', instance_legacy_content_url: '', [title(1)]: '', [content(2)]: '', [title(3)]: '', [content(3)]: '' }),
            errors: [
                'There is no instance title.',
                'The short title field cannot be left blank.',
                'The URL component field cannot be left blank.',
                "If Legacy content is set to 'yes', then the Legacy content URL field cannot be left blank.",
                ...[1, 2, 3].map((i) => `The Header and Content fields in Footer column ${i} cannot be blank.`),
            ],
        },
        { what: 'an address that is not one', change: () => ({ instance_legacy_content: 'yes', instance_legacy_content_url: 'not an address' }), errors: ['The Legacy content URL is not valid'] },
        { what: 'a tile that is gone', change: (setup) => ({ instance_tile: setup['gone.png'] }), errors: [`${TILE} does not exist.`] },
        { what: 'an SVG tile', change: (setup) => ({ instance_tile: setup['tile.svg'] }), errors: [`${TILE} has a SVG format. Only pixel-based formats like jpeg or png are allowed.`] },
        { what: 'a square tile', change: (setup) => ({ instance_tile: setup['square.png'] }), errors: [`${TILE} does not have the correct aspect ratio. The image must be exactly 25% wider than it is tall.`] },
        { what: 'a small tile', change: (setup) => ({ instance_tile: setup['small.png'] }), errors: [`${TILE} is too small. The image must be, at the minimum, 250 pixels wide by 200 pixels tall.`] },
        { what: 'a big tile', change: (setup) => ({ instance_tile: setup['big.png'] }), errors: [`${TILE} is too big. The image must be, at the maximum, 1000 pixels wide by 800 pixels tall.`] },
        { what: 'a warning with an error', change: () => ({ post_title: '', instance_tile: '' }), errors: ['There is no instance title.'], warnings: [NO_TILE] },
        { what: 'no scene to choose', open: 'empty', change: (setup) => ({ instance_tile: setup['good.png'] }), warnings: [NO_SCENE], knownBug: 'B21: without scenes, the form sends no overview scene, and that is not noticed' },
        {
            what: 'no tile and an unreachable address',
            change: () => ({ instance_tile: '', instance_legacy_content: 'yes', instance_legacy_content_url: UNREACHABLE }),
            warnings: [NO_TILE, "The 'Legacy content URL' field cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case."],
        },
    ],
});
