import {
	watchModalHistory,
	modalOpened,
	modalClosed,
} from '../../../includes/modals/js/modal-history.js';
import { openSceneModal } from './root-modal';

/*
 * Back and Forward for the scenes in a page. The page has one history, so it is
 * kept here for all of its blocks: for their modals, which open in the page, and
 * for the full scene on phones, which opens in the iframe of its block.
 */

const scenes = [];
let hideOpen;

function opened(step, hide) {
	hideOpen = hide;
	modalOpened(step);
}

function openModal(index, child) {
	const close = openSceneModal(child, scenes[index].config, () => {
		hideOpen = undefined;
		modalClosed();
	});
	if (close) {
		opened(
			{ scene: index, modal_id: child.modal_id, title: child.title },
			close
		);
	}
}

function show(step) {
	const scene = scenes[step?.scene];
	if (step?.fullScene) {
		scene?.fullScene?.show('scene');
	} else if (scene) {
		openModal(step.scene, { ...step, modal: true });
	}
}

/**
 * Follow the modals of a scene in the page.
 *
 * @param {Object} config - The scene's settings.
 * @return {{openModal: Function, modalHistory: Object}} What its iframe calls.
 */
export function addScene(config) {
	const index = scenes.push({ config }) - 1;
	return {
		openModal: (child) => openModal(index, child),
		// Used by modal-history.js in the iframe.
		modalHistory: {
			watch(fullScene) {
				scenes[index].fullScene = fullScene;
			},
			opened() {
				opened(
					{ scene: index, fullScene: true },
					scenes[index].fullScene.hide
				);
			},
			closed() {
				if (hideOpen && hideOpen === scenes[index].fullScene?.hide) {
					hideOpen = undefined;
					modalClosed();
				}
			},
		},
	};
}

/**
 * Start following Back and Forward, once all scenes are added. A page that was
 * reloaded, or returned to, with a modal open shows it again.
 */
export function watchSceneHistory() {
	watchModalHistory({ hide: () => hideOpen?.(), show, addresses: false });
	const step = window.history.state?.graphicDataModal?.modal;
	if (step && !step.fullScene) {
		show(step);
	}
}
