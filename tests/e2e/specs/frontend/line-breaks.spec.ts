import type { Locator } from '@playwright/test';
import { standalonePages } from '../../fixtures/figure-form';
import { pageWith } from '../../fixtures/page-with';
import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/**
 * Enter and Shift+Enter in the text editors, as visitors see them. WordPress
 * stores both as line ends, without <p> and <br>: \r\n from an edit form, and \n
 * from Content Transfer and in previews.
 */

const TEXT = ['Alpha one', 'Beta two', '', 'Gamma three'];

/** Beta is on the line below Alpha, and Gamma further down, in a new paragraph. */
async function expectBreaks(text: Locator, where: string): Promise<void> {
    const steps = () => text.evaluate((el) => {
        const tops = ['Alpha', 'Beta', 'Gamma'].map((word) => {
            const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                const at = walker.currentNode.textContent!.indexOf(word);
                if (at < 0) continue;
                const range = el.ownerDocument.createRange();
                range.setStart(walker.currentNode, at);
                range.setEnd(walker.currentNode, at + word.length);
                return range.getBoundingClientRect();
            }
            return new DOMRect();
        });
        const line = tops[0].height;
        const step = tops[1].top - tops[0].top;
        return { shown: line > 0, 'new line': step >= line, 'new paragraph': tops[2].top - tops[1].top > step + 5 };
    });
    const right = { shown: true, 'new line': true, 'new paragraph': true };
    // Sections unfold slowly. The places after this one are checked too if it is wrong.
    let seen = await steps();
    await expect(async () => expect((seen = await steps())).toEqual(right)).toPass({ timeout: 5_000 }).catch(() => {});
    expect.soft(seen, where).toEqual(right);
}

for (const [name, end] of [['an edit form', '\\r\\n'], ['Content Transfer', '\\n']]) {
    test(`line breaks and paragraphs from ${name} are shown`, async ({ scene, visitorPage: page, php, tutorial }) => {
        test.slow();
        const figure = await tutorial('figure', 65);
        const { url, id } = await tutorial('scene', 7);
        const modal = await php(`
            $text = "${TEXT.join(end)}";
            $modal = (int) get_post_meta(${figure.id}, 'figure_modal', true);
            foreach (array(array(${figure.id}, 'figure_caption_short'), array(${figure.id}, 'figure_caption_long'), array($modal, 'modal_tagline'), array(${id}, 'scene_tagline')) as $field) update_post_meta($field[0], $field[1], $text);
            wp_update_post(array('ID' => ${figure.id}));
            return get_the_title($modal);`);
        expect(modal).toBe('Bar Chart');
        const phone = scene.layout === 'phone';

        const checkFigure = async (figureOnPage: Locator, where: string) => {
            const details = figureOnPage.locator('details').filter({ hasText: 'Alpha' });
            await expect(details).toBeAttached();
            await expectBreaks(figureOnPage.locator('.caption').first(), `${where}, short caption`);
            await details.evaluate((el: HTMLDetailsElement) => (el.open = true));
            await expectBreaks(details, `${where}, long caption`);
        };

        await scene.open(url);
        const title = page.locator('#title-container');
        if (phone) await title.getByRole('button', { name: 'Tagline' }).tap();
        await expectBreaks(title, 'scene, tagline');
        await scene.openModal('Interactive-Bar-Chart');
        if (phone) await scene.modal.getByRole('button', { name: 'Tagline' }).tap();
        await expectBreaks(scene.modal.locator(phone ? '#accordion-container' : '#tagline-container'), 'modal, tagline');
        await checkFigure(scene.pane.locator('.figure').filter({ hasText: 'Alpha' }), 'modal');
        await settle(page);

        await page.goto(standalonePages(figure.id).full);
        await checkFigure(page.locator('body'), 'its own page');
        await settle(page);

        await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-figure {"figureId":${figure.id},"instanceId":"a"} /-->`));
        await checkFigure(page.locator('.figure').filter({ hasText: 'Alpha' }), 'figure block');
        await settle(page);

        await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-scene {"sceneId":${id}} /-->`));
        const frame = page.frameLocator('.graphic-data-frontend-scene iframe').first();
        await (phone ? frame.locator('[id="interactive-bar-chart-container"]') : frame.locator('#toc-container').getByRole('link', { name: modal, exact: true })).click();
        const dialog = page.locator('dialog.graphic-data-scene-root-modal');
        await expect(dialog.locator('.figure').filter({ hasText: 'Alpha' })).toBeVisible();
        const tagline = dialog.getByRole('button', { name: 'Tagline' });
        if (await tagline.isVisible()) await tagline.click();
        await expectBreaks(dialog.locator('.row').filter({ has: page.locator('.graphic-data-modal-tagline') }), 'scene block, modal tagline');
        await checkFigure(dialog.locator('.figure').filter({ hasText: 'Alpha' }), 'scene block');
        await settle(page);
    });
}
