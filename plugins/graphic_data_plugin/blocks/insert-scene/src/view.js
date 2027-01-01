import { __ } from '@wordpress/i18n';
import { mountInlineScene } from './inline-scene';
import { addScene, watchSceneHistory } from './scene-history';

/**
 * Render each saved scene with the same content and chart styling as edit.js.
 * @param {*} block
 */
function renderSceneBlock(block) {
	if (block.dataset.initialized === 'true') {
		return;
	}
	const sceneId = Number(block.dataset.sceneId);
	const target = block.querySelector('.graphic-data-block-scene-target');
	if (!sceneId || !target) {
		return;
	}
	const data = block.querySelector('.graphic-data-scene-config');
	if (!data) {
		return;
	}
	let config;
	try {
		config = JSON.parse(data.textContent);
	} catch {
		return;
	}
	block.dataset.initialized = 'true';
	const { openModal, modalHistory } = addScene(config);

	const notice = document.createElement('p');
	notice.className = 'graphic-data-scene-status';
	notice.setAttribute('role', 'status');
	const retry = document.createElement('button');
	retry.type = 'button';
	retry.textContent = __('Try again', 'graphic-data-plugin');
	retry.hidden = true;
	block.prepend(notice, retry);
	let cleanup;

	function render() {
		cleanup?.();
		let failed = false;
		cleanup = mountInlineScene(target, config, {
			height: Math.max(Number(block.dataset.sceneHeight) || 0, 0),
			onOpenModal: (key, children) => openModal(children[key]),
			modalHistory,
			onLoading(loading) {
				block.setAttribute('aria-busy', String(loading));
				if (!failed) {
					notice.setAttribute('role', 'status');
					notice.textContent = '';
					notice.classList.toggle(
						'graphic-data-loading-circle',
						loading
					);
					notice.setAttribute(
						'aria-label',
						__('Loading', 'graphic-data-plugin')
					);
					notice.hidden = !loading;
				}
			},
			onError(message) {
				failed = Boolean(message);
				notice.classList.remove('graphic-data-loading-circle');
				notice.removeAttribute('aria-label');
				if (message) {
					console.error(message);
					notice.setAttribute('role', 'alert');
				}
				notice.textContent = message
					? __(
							'The scene could not be loaded.',
							'graphic-data-plugin'
						)
					: '';
				notice.hidden = !message;
				retry.hidden = !message;
			},
		});
	}

	retry.addEventListener('click', render);
	render();
}

function renderGraphicDataInsertScenes() {
	document
		.querySelectorAll('.graphic-data-frontend-scene[data-scene-id]')
		.forEach(renderSceneBlock);
	watchSceneHistory();
}

if (document.readyState === 'loading') {
	document.addEventListener(
		'DOMContentLoaded',
		renderGraphicDataInsertScenes,
		{ once: true }
	);
} else {
	renderGraphicDataInsertScenes();
}
