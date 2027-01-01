import { EditForm, UNREACHABLE, type Values } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { addMedia, png } from '../../fixtures/files';
import { formSuite, type Setup } from '../../fixtures/form-suite';

/** The Modal form: every field, and every message (FRM-01 to FRM-03). */

const link = (kind: 'info' | 'photo', i: number, text: string, url: string): Values => ({ [`modal_${kind}${i}[modal_${kind}_text${i}]`]: text, [`modal_${kind}${i}[modal_${kind}_url${i}]`]: url });
const photos = (where: string, count = 6): Values => Object.fromEntries(Array.from({ length: count }, (_, i) => i + 1).map((i) => [`modal_photo${i}[modal_photo_location${i}]`, where]));
const NO_ACCESS = "cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case.";
/** Its place, which has sections. */
const home = (setup: Setup): Values => ({ modal_location: setup.homeInstance, modal_scene: setup.homeScene, modal_icons: 'Image', icon_toc_section: '2' });
const CLAIMED = 'This icon has already been claimed by one or more other modals.';

formSuite({
    type: 'modal',
    setup: async (php, tutorial) => ({
        edit: (await tutorial('modal', 37)).editUrl,
        // Its instance has other scenes to open.
        first: (await tutorial('modal', 16)).editUrl,
        instance: String((await tutorial('instance', 5)).id),
        scene: String((await tutorial('scene', 11)).id),
        firstInstance: String((await tutorial('instance', 3)).id),
        firstScene: String((await tutorial('scene', 7)).id),
        homeInstance: String((await tutorial('instance', 4)).id),
        homeScene: String((await tutorial('scene', 10)).id),
        'photo.png': await addMedia(php, 'photo.png', png(300, 200)),
    }),
    open: (setup, name = 'edit') => setup[name],
    states: [
        {
            what: 'another scene, with links to other sites and six tabs',
            first: (setup) => ({ modal_location: setup.instance, modal_scene: setup.scene, modal_icons: 'Map', icon_toc_section: '2', icon_function: 'Modal', modal_info_entries: '6', modal_photo_entries: '6', ...photos('External'), modal_tab_number: '6' }),
        },
        { what: 'images of the site', first: (setup) => ({ ...home(setup), icon_function: 'Modal', modal_info_entries: '1', modal_photo_entries: '6', ...photos('Internal'), modal_tab_number: '1' }) },
        { what: 'an icon that opens an address', first: (setup) => ({ ...home(setup), icon_function: 'External URL' }) },
        { what: 'an icon that opens a page', first: (setup) => ({ ...home(setup), icon_function: 'Page' }) },
        { what: 'an icon that opens a scene', open: 'first', first: (setup) => ({ modal_location: setup.firstInstance, modal_scene: setup.firstScene, modal_icons: 'Image', icon_function: 'Scene' }) },
        { what: 'a draft', first: (setup) => ({ ...home(setup), modal_published: 'draft', icon_function: 'Page' }) },
    ],
    skipped: { modal_tab_order: 'Set with the Move Up and Move Down buttons: specs/admin-js' },
    special: (setup) => ({ modal_published: 'published', ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`modal_photo${i}[modal_photo_internal${i}]`, setup['photo.png']])) }),
    textField: 'modal_tab_title1',
    image: (setup) => ({ icon_function: 'Modal', modal_photo_entries: '1', ...photos('Internal', 1), 'modal_photo1[modal_photo_text1]': 'Photo', 'modal_photo1[modal_photo_internal1]': setup['photo.png'] }),
    richText: 'modal_tagline',
    ranges: [
        { name: 'modal_info_entries', item: (i) => `modal_info${i}[modal_info_text${i}]` },
        { name: 'modal_photo_entries', item: (i) => `modal_photo${i}[modal_photo_text${i}]` },
        { name: 'modal_tab_number', item: (i) => `modal_tab_title${i}`, min: 1 },
    ],
    refusal: () => ({ modal_tab_title1: '' }),
    cases: [
        {
            what: 'everything that is required left blank',
            change: () => ({ icon_function: 'Modal', post_title: '', modal_info_entries: '3', modal_photo_entries: '3', modal_tab_number: '2', modal_tab_title1: '', modal_tab_title2: '', ...link('info', 1, '', ''), ...link('info', 2, 'Text only', ''), ...link('info', 3, '', 'https://example.com/a'), ...photos('External', 3), ...link('photo', 1, '', ''), ...link('photo', 2, 'Text only', ''), ...link('photo', 3, '', 'https://example.com/a') }),
            errors: [
                'There is no modal title.',
                'The Modal Tab Title 1 is blank.',
                'The Modal Tab Title 2 is blank.',
                ...['Info', 'Photo'].flatMap((kind) => [`The Modal ${kind} Link 1 is blank.`, `Error in Modal ${kind} Link 2`, `Error in Modal ${kind} Link 3`]),
            ],
        },
        { what: 'no section', change: () => ({ icon_toc_section: '' }), errors: ['The Icon Section field cannot be left blank.'] },
        // Without a scene there are no icons to choose from.
        { what: 'no instance and scene', change: () => ({ modal_location: '', modal_scene: '' }), errors: ['The Instance field cannot be left blank.', 'The Scene field cannot be left blank.'], afterwards: { modal_icons: '' } },
        {
            what: 'another place, but no title',
            change: (setup) => ({ modal_location: setup.instance, modal_scene: setup.scene, modal_icons: 'Map', icon_toc_section: '1', post_title: '' }),
            errors: ['There is no modal title.'],
            warnings: [CLAIMED],
        },
        { what: 'no icon', change: () => ({ modal_icons: '' }), errors: ['The Icons field cannot be left blank.'] },
        { what: 'no address to open', change: () => ({ icon_function: 'External URL', icon_external_url: '' }), errors: ['The Icon External URL field is blank.'] },
        { what: 'an address that is not one', change: () => ({ icon_function: 'External URL', icon_external_url: 'not an address' }), errors: ['The Icon External URL is not valid'] },
        { what: 'no scene to open', change: () => ({ icon_function: 'Scene', icon_scene_out: '' }), errors: ['The Icon Scene Out field is blank.'] },
        { what: 'no page to open', change: () => ({ icon_function: 'Page', icon_page_out: '' }), errors: ['The Icon Page Out field is blank.'] },
        {
            what: 'links that are not an address',
            change: () => ({ icon_function: 'Modal', modal_info_entries: '1', modal_photo_entries: '1', ...photos('External', 1), ...link('info', 1, 'Text', 'not an address'), ...link('photo', 1, 'Text', 'example.com/no-scheme'), modal_tab_number: '1', modal_tab_title1: 'Tab' }),
            errors: ['The URL for Modal Info Link 1 is not valid', 'The URL for Modal Photo Link 1 is not valid'],
        },
        {
            what: 'unreachable links',
            change: () => ({ icon_function: 'Modal', modal_info_entries: '1', modal_photo_entries: '1', ...photos('External', 1), ...link('info', 1, 'Text', UNREACHABLE), ...link('photo', 1, 'Text', UNREACHABLE), modal_tab_number: '1', modal_tab_title1: 'Tab' }),
            warnings: ['Info', 'Photo'].map((kind) => `The URL for Modal ${kind} Link 1 ${NO_ACCESS}`),
        },
        { what: 'an unreachable address to open', change: () => ({ icon_function: 'External URL', icon_external_url: UNREACHABLE }), warnings: [`The 'Icon External URL' field ${NO_ACCESS}`] },
        {
            what: 'a long title, with a long word',
            change: () => ({ post_title: `Extraordinarily ${'long '.repeat(12)}title` }),
            warnings: ["The word 'Extraordinarily' in the modal title is longer than 14 characters, which may cause issues in mobile view.", 'The title length is 81 characters long, which exceeds the 70 character limit recommendation for proper layout.'],
        },
        { what: 'a word of 14 letters in a title of 70, with accents', change: () => ({ post_title: 'Äääääääääääää' + ' ñandúes'.repeat(7) }) },
        { what: 'an icon that another modal has', change: () => ({ modal_icons: 'Video' }), warnings: [CLAIMED] },
    ],
});

test('a modal can be in a scene that is still a draft', async ({ adminPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 37);
    const scene = await tutorial('scene', 10);
    const home = String((await tutorial('instance', 4)).id);
    await php(`wp_update_post(array('ID' => ${scene.id}, 'post_status' => 'draft')); return null;`);
    const form = await new EditForm(page, 'modal').open(modal.editUrl);
    const names = ['modal_location', 'modal_scene', 'icon_toc_section'];
    const opened = await form.values(names);
    expect(opened).toEqual({ modal_location: home, modal_scene: String(scene.id), icon_toc_section: await php(`return get_post_meta(${modal.id}, 'icon_toc_section', true);`) });
    await expect(page.locator('#preview_window svg')).toBeVisible();

    // Another place, and back again.
    await form.set('modal_location', String((await tutorial('instance', 5)).id));
    await form.set('modal_location', home);
    await form.set('modal_scene', String(scene.id));
    expect(await form.values(names)).toEqual(opened);
    expect(await form.options('icon_toc_section')).toEqual(['1', '2']);
    await form.set('modal_icons', 'Image');
    expect(await form.save()).toMatchObject({ errors: [], saved: true });
});

test('the chosen icon is marked in the drawing of the scene, also if that arrives late (B90)', async ({ adminPage: page, tutorial }) => {
    let arrive = () => {};
    const late = new Promise<void>((resolve) => (arrive = resolve));
    await page.clock.install();
    await page.route(/\/uploads\/.*\.svg/, async (route) => {
        await late;
        await route.continue();
    });
    await page.goto((await tutorial('modal', 18)).editUrl);
    await page.clock.runFor(2_000);
    arrive();
    await expect(page.locator('#preview_window svg')).toBeVisible();
    await expect(page.locator('#preview_window [id="icon_highlight"]').first()).toBeAttached({ timeout: 5_000 });
});
