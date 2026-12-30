import { EditForm, UNREACHABLE, type Values } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { addMedia, png } from '../../fixtures/files';
import { formSuite, type Setup } from '../../fixtures/form-suite';

/** The Figure form: every field, and every message (FIG-01 to FIG-03). Interactive figures: specs/figures. */

const NO_ACCESS = "cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case.";
const link = (kind: 'science' | 'data', text: string, url: string): Values => ({ [`figure_${kind}_info[figure_${kind}_link_text]`]: text, [`figure_${kind}_info[figure_${kind}_link_url]`]: url });
const CODE = '<div id="mine" title="a & b">Code \'single\' é 日本</div>\n<script>window.mine = 1 < 2 && "yes";</script>';
/** Another place, to go through the lists from the instance to the tab. */
const elsewhere = (setup: Setup): Values => ({ location: setup.instance, figure_scene: setup.scene, figure_modal: setup.modal, figure_tab: '2' });

/** Saving a figure without its image looks up the alt text of the page itself. No one notices but the console. */
test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/alt-text-by-url\?image_url=[^ ]*\/wp-admin\/post/]));

formSuite({
    type: 'figure',
    setup: async (php, tutorial) => ({
        edit: (await tutorial('figure', 45)).editUrl,
        instance: String((await tutorial('instance', 5)).id),
        scene: String((await tutorial('scene', 11)).id),
        modal: String((await tutorial('modal', 44)).id),
        'picture.png': await addMedia(php, 'picture.png', png(600, 400)),
    }),
    open: (setup) => setup.edit,
    states: [
        { what: 'an image of the site that links to a page', first: (setup) => ({ ...elsewhere(setup), figure_path: 'Internal', figure_internal_url_checkbox: 'yes' }) },
        { what: 'an image of another site', first: () => ({ figure_path: 'External' }) },
        { what: 'code', first: () => ({ figure_path: 'Code', figure_code: CODE }) },
        { what: 'a draft', first: () => ({ figure_published: 'draft', figure_path: 'Internal' }) },
    ],
    skipped: {
        figure_upload_file: 'specs/figures',
        figure_interactive_args_rendered: 'Hidden; the preview fills it in: specs/figures',
        figure_iframe_code: 'Hidden; filled in while saving: specs/figures',
        figure_interactive_arguments: 'Hidden; the settings fill it in: specs/figures',
    },
    special: (setup) => ({
        figure_published: 'published',
        figure_image: setup['picture.png'],
        figure_external_url: setup['picture.png'],
    }),
    textField: 'figure_title',
    image: (setup) => ({ figure_path: 'Internal', figure_image: setup['picture.png'] }),
    richText: 'figure_caption_short',
    refusal: () => link('science', 'Text only', ''),
    cases: [
        { what: 'no title', change: () => ({ post_title: '' }), errors: ['There is no figure title.'] },
        { what: 'code, but no title', change: () => ({ figure_path: 'Code', figure_code: CODE, post_title: '' }), errors: ['There is no figure title.'] },
        { what: 'another place, but no title', change: (setup) => ({ ...elsewhere(setup), post_title: '' }), errors: ['There is no figure title.'] },
        {
            what: 'no place',
            change: () => ({ location: '', figure_scene: '', figure_modal: '', figure_tab: '' }),
            errors: ['Instance', 'Scene', 'Icon', 'Tab'].map((field) => `The ${field} field cannot be left blank.`),
        },
        { what: 'no image', change: () => ({ figure_path: 'Internal', figure_image: '' }), errors: ["If the Figure Type is set to 'Internal image', then the 'Figure image' field cannot be left blank."] },
        {
            what: 'no address and description of an image of another site',
            change: () => ({ figure_path: 'External', figure_external_url: '', figure_external_alt: '' }),
            errors: ["If the Figure Type is set to 'External image', then the External URL field cannot be left blank.", "If the Figure Type is set to 'External image', then the 'Alt text for external image' field cannot be left blank."],
        },
        { what: 'an address of an image that is not one', change: () => ({ figure_path: 'External', figure_external_url: 'not an address', figure_external_alt: 'Text' }), errors: ['The External URL is not a valid URL.'] },
        { what: 'links with only a text, or only an address', change: () => ({ ...link('science', 'Text', ''), ...link('data', '', 'https://example.com/a') }), errors: ['Monitoring program', 'Data'].map((name) => `The URL or Text is blank for the ${name} link.`) },
        { what: 'links that are not an address', change: () => ({ ...link('science', 'Text', 'not an address'), ...link('data', 'Text', 'example.com/no-scheme') }), errors: ['Monitoring program', 'Data'].map((name) => `The URL for the ${name} link is not valid`) },
        { what: 'unreachable links', change: () => ({ ...link('science', 'Text', UNREACHABLE), ...link('data', 'Text', UNREACHABLE) }), warnings: ['Monitoring program', 'Data'].map((name) => `The URL for the ${name} link ${NO_ACCESS}`) },
        { what: 'an unreachable image', change: () => ({ figure_path: 'External', figure_external_url: UNREACHABLE, figure_external_alt: 'Text' }), warnings: [`The 'External URL' field ${NO_ACCESS}`] },
    ],
});

test('code keeps its HTML entities when the form is saved again', async ({ adminPage, tutorial }) => {
    const code = '<p>Write &lt;b&gt; for bold, &amp;amp; for &amp;</p><textarea>Mine</textarea><script>window.hacked = 1;</script>';
    const form = await new EditForm(adminPage, 'figure').open((await tutorial('figure', 95)).editUrl);
    await form.set('figure_code', code);
    expect((await form.save()).saved).toBe(true);
    expect(await form.values(['figure_code'])).toEqual({ figure_code: code });
    // The end of a text box in the code does not end the box of the form.
    expect(await adminPage.evaluate(() => (window as any).hacked)).toBeUndefined();
});

test('a figure without code can be previewed: it asks for the code', async ({ adminPage, tutorial }) => {
    test.fail(true, 'B37: a JavaScript error, as the empty code window is not on the page yet when it is taken away');
    const form = await new EditForm(adminPage, 'figure').open((await tutorial('figure', 95)).editUrl);
    await form.set('figure_code', '');
    const errors: string[] = [];
    adminPage.on('pageerror', (error) => errors.push(error.message));
    await adminPage.locator('[data-depend-id="figure_preview"]').click();
    await expect(adminPage.locator('#myModal')).toContainText('input code to preview your figure');
    await adminPage.waitForTimeout(500);
    expect(errors).toEqual([]);
});

test('a figure can be in a scene and modal that are still drafts', async ({ adminPage: page, php, tutorial }) => {
    const [instance, scene, modal] = [await tutorial('instance', 5), await tutorial('scene', 11), await tutorial('modal', 44)].map(({ id }) => String(id));
    await php(`foreach (array(${scene}, ${modal}) as $id) wp_update_post(array('ID' => $id, 'post_status' => 'draft')); return null;`);
    const form = await new EditForm(page, 'figure').open((await tutorial('figure', 45)).editUrl);
    await form.setAll({ location: instance, figure_scene: scene, figure_modal: modal, figure_tab: '2' });
    expect(await form.save()).toMatchObject({ errors: [], saved: true });
    expect(await form.values(['figure_scene', 'figure_modal', 'figure_tab'])).toEqual({ figure_scene: scene, figure_modal: modal, figure_tab: '2' });
});
