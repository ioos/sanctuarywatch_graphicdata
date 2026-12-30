import { test, expect } from '../../fixtures/playground';

/**
 * A modal requests its figures once, however many tabs it has, and shows all
 * of them. It used to make two requests per tab, one tab after another, each
 * limited to the first 24 figures of the whole modal.
 */
test('a modal with more than 24 figures shows them all, and loads them in one go', async ({ visitorPage: page, tutorial, php }, testInfo) => {
    test.skip(testInfo.project.name === 'phone', 'Phones have no scene to click.');
    const scene = await tutorial('scene', 9);
    const { id } = await tutorial('modal', 32);
    // Two tabs: the figures of the second come after more than 24 in the first.
    await php(`
        update_post_meta(${id}, 'modal_tab_number', 2);
        update_post_meta(${id}, 'modal_tab_title1', 'First tab');
        update_post_meta(${id}, 'modal_tab_title2', 'Second tab');
        delete_post_meta(${id}, 'modal_tab_order');
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'figure_modal', 'meta_value' => ${id})) as $figure) {
            update_post_meta($figure->ID, 'figure_published', 'draft');
        }
        for ($i = 1; $i <= 26; $i++) {
            $figure = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => 'Request figure ' . $i, 'post_date' => sprintf('2025-01-01 00:%02d:00', $i)));
            foreach (array('figure_published' => 'published', 'figure_modal' => ${id}, 'figure_tab' => $i > 25 ? 2 : 1, 'figure_order' => $i, 'figure_path' => 'Code', 'figure_code' => '<p>Code ' . $i . '</p>', 'figure_title' => 'Request figure ' . $i, 'figure_science_info' => array('figure_science_link_text' => '', 'figure_science_link_url' => ''), 'figure_data_info' => array('figure_data_link_text' => '', 'figure_data_link_url' => '')) as $key => $value) {
                update_post_meta($figure, $key, $value);
            }
        }
        return true;
    `);

    const requests: string[] = [];
    page.on('request', (request) => {
        if (/\/wp\/v2\/figure\?/.test(request.url())) requests.push(request.url());
    });

    await page.goto(scene.url);
    const modal = page.locator('#myModal');
    await expect(page.locator('#Interactive-Bar-Chart')).toBeAttached();
    await expect(async () => {
        // A second click would open the modal, and request its figures, again.
        if ((await modal.evaluate((el) => getComputedStyle(el).display)) !== 'block') {
            await page.locator('#Interactive-Bar-Chart').dispatchEvent('click');
        }
        await expect(modal).toHaveCSS('display', 'block', { timeout: 1_000 });
    }).toPass();

    const tabs = modal.locator('#myTab button.tab-title');
    await expect(tabs).toHaveText(['First tab', 'Second tab']);
    await expect(modal.getByText('Request figure 25', { exact: true })).toBeVisible();
    // Tablets have a list of topics in place of the tabs.
    if (testInfo.project.name === 'tablet') {
        await modal.getByRole('combobox', { name: /Select a Topic/ }).selectOption({ label: 'Second tab' });
    } else {
        await tabs.nth(1).click();
    }
    await expect(modal.getByText('Request figure 26', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
});
