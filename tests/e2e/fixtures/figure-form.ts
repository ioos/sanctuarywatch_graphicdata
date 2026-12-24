import { expect, type Page } from '@playwright/test';
import { EditForm, type Values } from './edit-form';

export type DataFile = { name: string; content: string };

/** The Figure form with its settings for interactive figures, which file-upload.js and others draw. */
export class FigureForm extends EditForm {
    /** What the form said in alerts. All are accepted. */
    readonly alerts: string[] = [];

    constructor(page: Page) {
        super(page, 'figure');
        page.on('dialog', (dialog) => {
            this.alerts.push(dialog.message());
            void dialog.accept().catch(() => {});
        });
    }

    /** A new figure in a modal, filled in but not saved. */
    async start(place: Values, values: Values): Promise<this> {
        await this.openNew();
        await this.setAll({ figure_published: 'published', ...place, ...values });
        return this;
    }

    async chooseGraph(type: string): Promise<void> {
        await this.page.locator('#graphType').selectOption(type);
        await this.quiet();
    }

    /** Pick a data file and click Upload, which also saves the figure. */
    async upload({ name, content }: DataFile): Promise<void> {
        await this.page.locator('#uploaded-file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
        await this.saving(() => this.page.locator('#upload-btn').click());
        await expect(this.page.locator('#existing-file-name')).not.toHaveValue('');
    }

    /** Change settings, by the ID of their controls. Checkboxes take 'on' and ''. */
    async settings(values: Values): Promise<void> {
        for (const [id, value] of Object.entries(values)) {
            const control = this.page.locator(`#graphGUI [id="${id}"]`);
            const kind = await control.evaluate((el) => (el as HTMLInputElement).type);
            if (kind === 'checkbox') await control.setChecked(value === 'on');
            else if (kind === 'select-one') await control.selectOption(value);
            else {
                await control.fill(value);
                await control.blur();
            }
        }
    }

    /** The settings that a save would store. */
    async storedSettings(): Promise<Values> {
        return Object.fromEntries(JSON.parse(await this.control('figure_interactive_arguments').inputValue()));
    }

    /** Choose a picture from the Media Library for a slider or carousel. */
    async pickImage(button: string, title: string): Promise<void> {
        await this.page.getByRole('button', { name: button, exact: true }).click();
        const library = this.page.locator('.media-modal').filter({ visible: true });
        await library.getByRole('tab', { name: 'Media Library' }).click();
        await library.locator(`li.attachment[aria-label="${title}"]`).first().click();
        await library.locator('.media-button-select').click();
        await expect(this.page.getByRole('button', { name: button, exact: true }).locator('xpath=following-sibling::p[@role="status"][1]')).toContainText('Display size');
    }

    /** What Preview draws, as it would be saved. */
    async preview(button: 'figure_preview' | 'figure_preview_mobile' = 'figure_preview'): Promise<any> {
        const drawn = this.control('figure_interactive_args_rendered');
        await drawn.evaluate((field) => ((field as HTMLTextAreaElement).value = ''));
        await this.page.locator(`[data-depend-id="${button}"]`).click();
        await expect(this.page.locator('#myModal')).toBeVisible();
        await expect(drawn).not.toHaveValue('', { timeout: 20_000 });
        return JSON.parse(await drawn.inputValue());
    }

    async closePreview(): Promise<void> {
        await this.page.locator('#myModal #close1').click();
        await expect(this.page.locator('#myModal')).toBeHidden();
    }
}

/** The addresses of a figure's standalone pages: with its title and captions, and the figure alone. */
export const standalonePages = (id: number) => ({ full: `/wp-content/data/figure_${id}/figure-${id}.html`, only: `/wp-content/data/figure_${id}/figure-${id}_figure_only.html` });
