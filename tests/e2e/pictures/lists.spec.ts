import { EditForm, type FormType } from '../fixtures/edit-form';
import { picture, test } from '../fixtures/picture';

/** The lists of the plugin's content in the admin area, and its empty forms. */

const TYPES = ['instance', 'scene', 'modal', 'figure', 'about'] satisfies FormType[];

for (const type of TYPES) {
    test(`list: ${type}`, async ({ adminPage: page }) => {
        await page.goto(`/wp-admin/edit.php?post_type=${type}`);
        await picture(page, `list-${type}`);
    });
}

// There is one About page, which the tutorial has already made.
for (const type of TYPES.filter((one) => one !== 'about')) {
    test(`empty form: ${type}`, async ({ adminPage: page }) => {
        await new EditForm(page, type).openNew();
        await picture(page, `new-${type}`);
    });
}
