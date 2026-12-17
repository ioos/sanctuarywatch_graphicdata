/**
 * Finishing the tutorial figures.
 *
 * Loaded on the Graphic Data Settings page while tutorial figures are waiting
 * to be built (see Graphic_Data_Settings_Page::enqueue_tutorial_figure_build()).
 * The tutorial content is created when the settings are saved, with each
 * Figure's fields saved as the Figure edit screen saves them. What the edit
 * screen then builds in the browser, the saved interactive figure of
 * Interactive figures and every Figure's standalone HTML files, is built here
 * with the same code (buildFigureHtml()), so the tutorial figures are what
 * they would be had they been entered by hand.
 *
 * Figures that are not built, because the page was left or a build failed,
 * stay in the queue: they are built the next time this page is opened, or
 * from the Standalone figure HTML section of the Content Transfer page.
 *
 * @module @graphic-data/tutorial-figures
 * @package
 */

import { buildFigureHtml } from '@graphic-data/figure-html-build';

const panel = document.getElementById('graphic-data-tutorial-figures');
if (panel) {
	buildTutorialFigures(panel);
}

/**
 * Build the waiting tutorial figures and report the outcome in the notice.
 *
 * @param {HTMLElement} notice Notice holding the nonce and the figures.
 */
export async function buildTutorialFigures(notice) {
	const figures = JSON.parse(notice.dataset.figures || '[]');
	const status = notice.querySelector(
		'.graphic-data-tutorial-figures__status'
	);
	const progress = notice.querySelector('progress');

	// Ask before leaving while figures are being built.
	const warnBeforeLeaving = (event) => {
		event.preventDefault();
		event.returnValue = '';
	};
	window.addEventListener('beforeunload', warnBeforeLeaving);

	let result;
	try {
		result = await buildFigureHtml(
			notice.dataset.nonce,
			figures,
			(done, total) => {
				status.textContent =
					'Finishing the tutorial figures (' +
					done +
					' of ' +
					total +
					'). Keep this page open until they are done.';
				progress.max = Math.max(total, 1);
				progress.value = done;
			}
		);
	} finally {
		window.removeEventListener('beforeunload', warnBeforeLeaving);
	}

	progress.parentElement.remove();
	if (!result.failed.length) {
		notice.classList.replace('notice-info', 'notice-success');
		status.textContent =
			'The tutorial figures are ready (' + result.built + ').';
		return;
	}

	notice.classList.replace('notice-info', 'notice-error');
	status.textContent =
		result.failed.length +
		' of the ' +
		figures.length +
		' tutorial figures could not be finished. They are tried again the next time this page is opened, and can also be built from the Standalone figure HTML section of the Content Transfer page.';
	const list = document.createElement('ul');
	result.failed.forEach((item) => {
		const li = document.createElement('li');
		li.textContent = item.title + ': ' + item.message;
		list.append(li);
	});
	notice.append(list);
}
