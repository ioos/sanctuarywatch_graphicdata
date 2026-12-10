import { COMPARISON_TYPE } from '../../includes/figures/js/interactive/image-comparison.js';
import { CAROUSEL_TYPE } from '../../includes/figures/js/interactive/image-carousel.js';
import { renderModal } from '@graphic-data/modal-render';
import {
	renderInteractivePlots,
	renderTabInfo,
} from '@graphic-data/figure-render';
import { makeTitle, loadSVG } from '@graphic-data/scene-render';
import { TABULATOR_GRAPH_TYPE } from '@graphic-data/tabulator-table';
import { LEAFLET_MAP_GRAPH_TYPE } from '../../includes/figures/js/interactive/leaflet-map.js';
import { createFigureHtml } from '@graphic-data/figure-html';
import { clickUpdateButton } from '@graphic-data/admin-utility';

// graphicDataSceneData is used by the preview handlers to pass form data to
// make_title() / scene-render.js. Keep on window so scene-render can read it.
if (typeof window.graphicDataSceneData === 'undefined') {
	window.graphicDataSceneData = {};
}
const graphicDataSceneData = window.graphicDataSceneData;

// FIGURES Admin error handling for missing figure data in preview mode. Operates in figure-render.js
document.addEventListener('graphic-data:figurePreviewError', (e) => {
	const { tabContentElement: divID, figureType } = e.detail;
	if (figureType === 'Interactive') {
		if (
			[CAROUSEL_TYPE, COMPARISON_TYPE].includes(
				document.getElementById('graphType')?.value
			)
		) {
			return;
		}
		//Preview error message in admin

		let fileInputElement;
		let graphTypeInputElement;
		let lineTypeInputElement;
		let barTypeInputElement;
		let existingFileInputElement;

		try {
			fileInputElement = document.getElementById('file-label').value;
		} catch {}
		try {
			existingFileInputElement =
				document.getElementById('existing-file-name').value;
		} catch {}
		try {
			graphTypeInputElement = document.getElementById('graphType').value;
		} catch {}
		try {
			lineTypeInputElement = document.getElementById('Line1').value;
		} catch {}
		try {
			barTypeInputElement = document.getElementById('Bar1').value;
		} catch {}

		if (
			((window.location.href.includes('post.php') ||
				window.location.href.includes('post-new.php')) &&
				(fileInputElement === '' ||
					graphTypeInputElement === 'None')) ||
			lineTypeInputElement === 'None' ||
			barTypeInputElement === 'None' ||
			existingFileInputElement === ''
		) {
			const errorMessageSummary = document.createElement('div');
			errorMessageSummary.id = 'errorMessageSummary';
			errorMessageSummary.style.textAlign = 'center';
			errorMessageSummary.style.color = 'red';
			errorMessageSummary.style.fontWeight = 'bold';
			errorMessageSummary.style.margin = '5%';
			// Clear any previous error messages if necessary
			errorMessageSummary.textContent =
				'Please upload a file, choose an interactive type, and make data selections to preview an interactive figure. Be sure to check all options.';

			// Avoid appending multiple error messages repeatedly
			if (!divID.contains(errorMessageSummary)) {
				divID.appendChild(errorMessageSummary);
			}
		}
	} else if (
		window.location.href.includes('post.php') ||
		window.location.href.includes('post-new.php')
	) {
		setTimeout(() => {
			const figure = document.querySelector('#myTabContent .figure');
			figure.remove();
		}, 50);

		const errorMessageSummary = document.createElement('div');
		errorMessageSummary.style.textAlign = 'center';
		errorMessageSummary.style.color = 'red';
		errorMessageSummary.style.fontWeight = 'bold';
		errorMessageSummary.style.margin = '5%';
		// Clear any previous error messages if necessary
		errorMessageSummary.textContent =
			'Please make an image selection or input code to preview your figure.  Be sure to check all options.';
		// Avoid appending multiple error messages repeatedly
		if (!divID.contains(errorMessageSummary)) {
			divID.appendChild(errorMessageSummary);
		}
		if (figureType === 'Code') {
			const codeDiv = document.getElementById('code_display_window');
			codeDiv.remove();
		}
	}
});

/**
 * Waits for a Plotly graph to finish rendering in the WordPress admin.
 *
 * The promise resolves with the Plotly element when the
 * `plotly_afterplot` event fires.
 *
 * The promise rejects when:
 * - The figure validation error appears.
 * - Plotly does not finish rendering before the timeout expires.
 *
 * @param {number} timeoutMs Maximum time to wait in milliseconds.
 * @return {Promise<HTMLElement>} Resolves with the rendered Plotly element.
 */
function waitForPlotlyToFinish(timeoutMs = 10000) {
	return new Promise((resolve, reject) => {
		const expectedErrorMessage =
			'Please upload a file, choose an interactive type, and make data selections to preview an interactive figure. Be sure to check all options.';

		let observer = null;
		let plotDiv = null;
		let plotListenerAdded = false;
		let settled = false;

		const cleanup = () => {
			if (observer) {
				observer.disconnect();
			}

			clearTimeout(timeoutId);
		};

		const finishWithError = (message) => {
			if (settled) {
				return;
			}

			settled = true;
			cleanup();
			reject(new Error(message));
		};

		const handleAfterPlot = () => {
			if (settled) {
				return;
			}

			settled = true;
			cleanup();
			resolve(plotDiv);
		};

		const checkForErrorMessage = () => {
			const errorMessageSummary = document.querySelector(
				'#errorMessageSummary'
			);

			if (
				errorMessageSummary &&
				errorMessageSummary.textContent.trim() === expectedErrorMessage
			) {
				finishWithError(expectedErrorMessage);
				return true;
			}

			return false;
		};

		const checkForPlot = () => {
			if (plotListenerAdded) {
				return;
			}

			plotDiv = document.querySelector('.js-plotly-plot');

			if (!plotDiv) {
				return;
			}

			plotListenerAdded = true;
			plotDiv.once('plotly_afterplot', handleAfterPlot);
		};

		const timeoutId = setTimeout(() => {
			finishWithError(
				`Plotly did not finish rendering within ${timeoutMs}ms.`
			);
		}, timeoutMs);

		// Check whether either element already exists.
		if (checkForErrorMessage()) {
			return;
		}

		checkForPlot();

		// Continue watching for either the plot or the error message.
		observer = new MutationObserver(() => {
			if (checkForErrorMessage()) {
				return;
			}

			checkForPlot();
		});

		observer.observe(document.body, {
			childList: true,
			subtree: true,
			characterData: true,
		});
	});
}

//PREVIEW BUTTON LOGIC FOR MODALS AND FIGURES
/**
 * Handles the click event for the modal preview button, generating a live preview of the modal.
 *
 * - Removes any existing preview window.
 * - Gathers info and photo entries to display as accordions if present.
 * - Displays the tagline and tab navigation if configured.
 * - Appends the constructed preview to the DOM.
 *
 * @modifies
 * - The DOM by removing and creating the modal preview window.
 */
// let previewFigureOrModalElements = document.querySelectorAll(
// 	'[data-depend-id="modal_preview"], [data-depend-id="modal_preview_mobile"],[data-depend-id="figure_preview_mobile"],[data-depend-id="figure_preview"]'
// );

// We're going to iterate through all the types of buttons (preview and save) on the admin screen and have different behaviors when a button is clicked
const postID = document.querySelector(
	'[name="post_id"], [name="post_ID"]'
).value;
const postType = document.querySelector('[name="post_type"]').value;

// Reuse the existing preview handlers so toolbar previews include unsaved fields.
document.addEventListener('click', (event) => {
	const toolbarLink = event.target.closest(
		'#wp-admin-bar-graphic-data-preview a, #wp-admin-bar-graphic-data-preview-mobile a'
	);
	if (!toolbarLink) {
		return;
	}
	event.preventDefault();
	if (!['scene', 'modal', 'figure'].includes(postType)) {
		return;
	}
	const suffix = toolbarLink.closest(
		'#wp-admin-bar-graphic-data-preview-mobile'
	)
		? '_mobile'
		: '';
	const previewButton = document.querySelector(
		`[data-depend-id="${postType}_preview${suffix}"]`
	);
	if (previewButton) {
		previewButton.click();
	}
});
let previewFigureOrModalElements;

//Define our post type and the id so we can use it later in the save process for the html
if (postType === 'figure') {
	//with publish included in the list for saving graphs.
	previewFigureOrModalElements = document.querySelectorAll(
		'[data-depend-id="modal_preview"], [data-depend-id="modal_preview_mobile"],[data-depend-id="figure_preview_mobile"],[data-depend-id="figure_preview"],[id="publish"]'
	);
}
if (postType === 'modal') {
	previewFigureOrModalElements = document.querySelectorAll(
		'[data-depend-id="modal_preview"], [data-depend-id="modal_preview_mobile"]'
	);
}
// If no button exist then previewFigureOrModalElements is an empty list.
if (!previewFigureOrModalElements) {
	previewFigureOrModalElements = [];
}

//console.log('previewFigureOrModalElements', previewFigureOrModalElements);

// Preview replacement is synchronous: these preview shells omit Bootstrap's
// fade transition so hide() finishes restoring scroll/focus before disposal.
let previewShowTimer;
function removeExistingPreviews() {
	clearTimeout(previewShowTimer);
	['myModal', 'mobileModal', 'sceneModal'].forEach((id) => {
		const modal = document.getElementById(id);
		if (!modal) {
			return;
		}
		const instance = window.bootstrap?.Modal.getInstance(modal);
		instance?.hide();
		instance?.dispose();
		modal.remove();
	});
	// Recover orphan backdrops left by older preview instances as well.
	if (!document.querySelector('.modal.show')) {
		document
			.querySelectorAll('.modal-backdrop')
			.forEach((backdrop) => backdrop.remove());
		document.body.classList.remove('modal-open');
	}
}

// If the number of elements in previewFigureOrModalElements list is greater than 0, let's iterate through these options.
if (previewFigureOrModalElements.length > 0) {
	previewFigureOrModalElements.forEach((el) => {
		el.addEventListener('click', async function (event) {
			removeExistingPreviews();
			window.mobileBool = false;

			// --- INJECT MODAL HTML MARKUP to wpcontent---
			const markup = `
                    <!-- for the mobile image stuff -->
                    <div class="modal" id="mobileModal" tabindex="-1">
                    <div class="modal-dialog modal-lg" style="margin-top: 5%; max-width: 95%;">
                        <div class="modal-content">
                        <div class="modal-header">
                            <h4 id="modal-title1" class="modal-title"> Full Scene Image</h4>
                            <button id="close1" type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body"></div>
                        </div>
                    </div>
                    </div>

                    <div class="modal" id="myModal" tabindex="-1">
                    <div class="modal-dialog modal-lg" style="margin: 5% auto;">
                        <div class="modal-content" aria-labelledby="modal-title">
                        <div class="modal-header">
                            <h4 id="modal-title" class="modal-title"></h4>
                            <button id="close1" type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>

                        <div class="modal-body">
                            <div class="row">
                            <div id="tagline-container"></div>
                            <div id="accordion-container"></div>
                            </div>
                        </div>

                        <ul class="nav nav-tabs" id="myTab" role="tablist" style="margin-left: 1%;"></ul>
                        <div class="tab-content" id="myTabContent" style="margin-top: 2%; margin-left: 1%; margin-right: 1%;"></div>
                        </div>
                    </div>
                    </div>`;

			document.body.insertAdjacentHTML('beforeend', markup);

			const modalEl2 = document.getElementById('myModal');
			const dialog2 = modalEl2?.querySelector('.modal-dialog');

			//if we hit the save button, we do not want to show the modal window with the graph.
			if (el.id === 'publish') {
				dialog2.style.setProperty('visibility', 'hidden', 'important');
			}

			// Apply mobile preview sizing ONLY for mobile preview trigger
			if (
				el.getAttribute('data-depend-id') === 'modal_preview_mobile' ||
				el.getAttribute('data-depend-id') === 'figure_preview_mobile'
			) {
				window.mobileBool = true; // render_modal() reads layout from is_mobile() → mobileBool
				if (modalEl2) {
					modalEl2.classList.add('gd-mobile-modal-preview');
				}
				if (dialog2) {
					const isFigurePreview =
						el.getAttribute('data-depend-id') ===
						'figure_preview_mobile';
					dialog2.style.minWidth = isFigurePreview ? '0' : '22%';
					dialog2.style.width = '350px';
					if (isFigurePreview) {
						dialog2.style.maxWidth = 'calc(100% - 2rem)';
					}
					dialog2.style.paddingTop = '2%';
				}
			}

			//remove mobile css if present
			if (
				el.getAttribute('data-depend-id') === 'modal_preview' ||
				el.getAttribute('data-depend-id') === 'figure_preview'
			) {
				window.mobileBool = false;
				document.getElementById('sw-modal-accordion-btn-css')?.remove();
			}

			// Wait for DOM update, then show the modal (Bootstrap 5 API)
			previewShowTimer = setTimeout(() => {
				const modalEl = modalEl2;
				if (!modalEl?.isConnected) {
					return;
				}
				if (typeof bootstrap !== 'undefined') {
					const modalInstance =
						bootstrap.Modal.getOrCreateInstance(modalEl);
					modalInstance.show();
				} else {
					console.warn(
						'Bootstrap not found — modal injected but not activated.'
					);
				}
			}, 100);

			const hasModalPreview = document.querySelectorAll(
				'[data-depend-id="modal_preview"],[data-depend-id="modal_preview_mobile"]'
			);
			const hasFigurePreview = document.querySelectorAll(
				'[data-depend-id="figure_preview"],[data-depend-id="figure_preview_mobile"]'
			);

			// --- GATHER MODAL DATA FROM FORM FIELDS AND PRODUCE A MODAL PREVIEW---
			if (hasModalPreview !== null && hasModalPreview.length > 0) {
				// --- ICON + TITLE ---
				const iconSelected =
					document.getElementsByName('modal_icons')[0]?.value ||
					'no_icon_selected';
				const modalTitle = document.getElementById('title').value || '';
				const modalTagline =
					document.getElementsByName('modal_tagline')[0]?.value || '';
				const modalTabNumber = Number(
					document.getElementsByName('modal_tab_number')[0]?.value ||
						0
				);

				// --- COUNT INFO + PHOTO ENTRIES ---
				let modalInfoEntries = 0;
				let modalPhotoEntries = 0;
				const modalInfoElements = [];
				const modalPhotoElements = [];

				for (let i = 1; i < 7; i++) {
					const photoText =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_text${i}]`
						)[0]?.value || '';
					const photoUrl =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_url${i}]`
						)[0]?.value || '';
					const infoText =
						document.getElementsByName(
							`modal_info${i}[modal_info_text${i}]`
						)[0]?.value || '';
					const infoUrl =
						document.getElementsByName(
							`modal_info${i}[modal_info_url${i}]`
						)[0]?.value || '';

					if (photoText !== '' || photoUrl !== '') {
						modalPhotoEntries++;
						modalPhotoElements.push(i);
					}
					if (infoText !== '' || infoUrl !== '') {
						modalInfoEntries++;
						modalInfoElements.push(i);
					}
				}

				// --- BUILD STRUCTURED OBJECT ---
				const modalData = {
					id: 0, // you can fill in dynamically later
					slug: modalTitle.toLowerCase().replace(/\s+/g, '-'),
					type: 'modal',
					title: { rendered: modalTitle },
					modal_tagline: modalTagline,
					modal_info_entries: modalInfoEntries,
					modal_photo_entries: modalPhotoEntries,
					modal_tab_number: modalTabNumber,
					modal_tab_order:
						document.getElementsByName('modal_tab_order')[0]
							?.value || '',
					icon_function: 'Modal',
					modal_icon_order: '1',
					icon_toc_section: '1',
					modal_published: 'published',
					modal_scene: '',
					class_list: [],
					_links: {},
				};

				// --- ADD INFO + PHOTO OBJECTS ---
				for (let i = 1; i <= 6; i++) {
					const infoText =
						document.getElementsByName(
							`modal_info${i}[modal_info_text${i}]`
						)[0]?.value || '';
					const infoUrl =
						document.getElementsByName(
							`modal_info${i}[modal_info_url${i}]`
						)[0]?.value || '';
					modalData[`modal_info${i}`] = {
						[`modal_info_text${i}`]: infoText,
						[`modal_info_url${i}`]: infoUrl,
					};

					const photoText =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_text${i}]`
						)[0]?.value || '';
					const photoUrl =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_url${i}]`
						)[0]?.value || '';
					const photoInternal =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_internal${i}]`
						)[0]?.value || '';
					const photoLoc =
						document.getElementsByName(
							`modal_photo${i}[modal_photo_location${i}]`
						)[0]?.value || 'External';

					modalData[`modal_photo${i}`] = {
						[`modal_photo_location${i}`]: photoLoc,
						[`modal_photo_text${i}`]: photoText,
						[`modal_photo_url${i}`]: photoUrl,
						[`modal_photo_internal${i}`]: photoInternal,
					};
				}

				// --- ADD TAB TITLES ---
				for (let i = 1; i <= modalTabNumber; i++) {
					const tabTitle =
						document.getElementsByName(`modal_tab_title${i}`)[0]
							?.value || '';
					modalData[`modal_tab_title${i}`] = tabTitle;
				}

				// --- WRAP IN OUTER OBJECT USING ICON AS KEY ---
				const childObj = {
					[iconSelected]: {
						title: modalTitle,
						modal: true,
						original_name: iconSelected,
						modal_id: 0,
						modal_data: modalData,
					},
				};

				renderModal(iconSelected, childObj, modalData);
			}

			// --- GATHER FIGURE DATA FROM FORM FIELDS ---
			if (hasFigurePreview !== null && hasFigurePreview.length > 0) {
				document
					.getElementById('secondaryGraphFields')
					?.syncCaptionEditors?.();

				// we're going to pause the save if we're saving a figure to allow for it to load.
				const figureType =
					document.getElementsByName('figure_path')[0]?.value;

				const existingFileName =
					document
						.getElementById('existing-file-name')
						?.value.trim() || '';
				const isImageFigure = [CAROUSEL_TYPE, COMPARISON_TYPE].includes(
					document.getElementById('graphType')?.value
				);
				//console.log('existingFileName', existingFileName);

				const status = document.querySelector(
					'[name="figure_published"]'
				)?.value;

				if (el.id === 'publish') {
					/*
					 * File deletion successfully completed and
					 * deleteUploadedFile() is triggering the Update.
					 * Allow the normal WordPress save to continue.
					 */
					if (window.fileDeleteSaveInProgress === true) {
						return;
					}

					if (
						figureType === 'Interactive' &&
						!isImageFigure &&
						window.location.href.includes('post-new.php')
					) {
						return;
					}

					if (
						figureType === 'Interactive' &&
						window.location.href.includes('post.php') &&
						existingFileName === '' &&
						!isImageFigure
					) {
						if (status === 'draft') {
							event.preventDefault();
							try {
								await deleteFigureHtmlFiles();
							} catch {}
						}
						return;
					}

					if (
						figureType === 'Interactive' &&
						window.location.href.includes('post.php') &&
						existingFileName !== ''
					) {
						const graphType =
							document.getElementById('graphType')?.value;

						if (graphType === 'None') {
							return;
						}
					}

					if (
						figureType === 'Interactive' &&
						window.location.href.includes('post.php') &&
						existingFileName === ''
					) {
						const graphType =
							document.getElementById('graphType')?.value;

						if (graphType === 'None') {
							return;
						}
					}

					if (
						status === 'draft' &&
						!window.location.href.includes('post-new.php')
					) {
						event.preventDefault();

						const protocol = window.location.protocol;
						const host = window.location.host;
						const figureFetchURL =
							protocol +
							'//' +
							host +
							'/wp-json/wp/v2/figure/' +
							postID +
							'?_fields=uploaded_html_file';
						const figureResponse = await fetch(figureFetchURL);
						const figureData = await figureResponse.json();
						const uploadedHtmlFile = figureData.uploaded_html_file;
						// console.log('uploaded_html_file', uploaded_html_file);
						if (
							typeof uploadedHtmlFile === 'string' &&
							uploadedHtmlFile.trim() !== ''
						) {
							await deleteFigureHtmlFiles();
							return;
						}
						// No file to delete, so proceed with the normal save.
						saveWithoutFigureChecks();
						return;
					}

					if (
						status === 'draft' &&
						window.location.href.includes('post-new.php')
					) {
						return;
					}

					console.log('event.preventDefault() triggered');
					event.preventDefault();
				}

				//MODAL PREVIEW LOGIC
				const iconSelected = 'ExampleKey';
				const modalData = {
					id: 0,
					slug: 'Example Modal Title',
					type: 'modal',
					title: { rendered: 'Example Modal Title' },
					modal_tagline: 'Example Tagline',
					modal_info_entries: 1,
					modal_photo_entries: 1,
					modal_tab_number: 1,
					icon_function: 'Modal',
					modal_icon_order: '1',
					icon_toc_section: '1',
					modal_published: 'published',
					modal_scene: '',
					class_list: [],
					_links: {},
					modal_info1: {
						modal_info_text1: 'Example Information Link',
						modal_info_url1: '',
					},
					modal_photo1: {
						modal_photo_location1: 'External',
						modal_photo_text1: 'Example Photo Link',
						modal_photo_url1: '',
						modal_photo_internal1: '',
					},
					modal_info2: { modal_info_text2: '', modal_info_url2: '' },
					modal_photo2: {
						modal_photo_location2: 'External',
						modal_photo_text2: '',
						modal_photo_url2: '',
						modal_photo_internal2: '',
					},
					modal_info3: { modal_info_text3: '', modal_info_url3: '' },
					modal_photo3: {
						modal_photo_location3: 'External',
						modal_photo_text3: '',
						modal_photo_url3: '',
						modal_photo_internal3: '',
					},
					modal_info4: { modal_info_text4: '', modal_info_url4: '' },
					modal_photo4: {
						modal_photo_location4: 'External',
						modal_photo_text4: '',
						modal_photo_url4: '',
						modal_photo_internal4: '',
					},
					modal_info5: { modal_info_text5: '', modal_info_url5: '' },
					modal_photo5: {
						modal_photo_location5: 'External',
						modal_photo_text5: '',
						modal_photo_url5: '',
						modal_photo_internal5: '',
					},
					modal_info6: { modal_info_text6: '', modal_info_url6: '' },
					modal_photo6: {
						modal_photo_location6: 'External',
						modal_photo_text6: '',
						modal_photo_url6: '',
						modal_photo_internal6: '',
					},
					modal_tab_title1: 'Example Modal Tab',
				};

				const childObj = {
					[iconSelected]: {
						title: 'Example Modal Title',
						modal: true,
						original_name: 'Example Modal Title',
						modal_id: 0,
						modal_data: modalData,
					},
				};

				renderModal(iconSelected, childObj, modalData);

				//FIGURE PREVIEW LOGIC
				const infoObj = {
					figure_published:
						document.getElementsByName('figure_published')[0]
							?.value,
					postID: document.getElementsByName('post_ID')[0]?.value,
					status: 'full_figure',
					isFigurePreview: [
						'figure_preview',
						'figure_preview_mobile',
					].includes(el.getAttribute('data-depend-id')),
					scienceLink: document.getElementsByName(
						'figure_science_info[figure_science_link_url]'
					)[0]?.value,
					scienceText: document.getElementsByName(
						'figure_science_info[figure_science_link_text]'
					)[0]?.value,

					dataLink: document.getElementsByName(
						'figure_data_info[figure_data_link_url]'
					)[0]?.value,
					dataText: document.getElementsByName(
						'figure_data_info[figure_data_link_text]'
					)[0]?.value,

					figureInternalUrlCheckbox: document.querySelector(
						'[name="figure_internal_url_checkbox"]'
					)?.checked
						? 'yes'
						: '',
					figureInternalUrl:
						document.querySelector('[name="figure_internal_url"]')
							?.value || '',
					imageLink: (function () {
						const type =
							document.getElementsByName('figure_path')[0]?.value;
						if (type === 'Internal') {
							return document.getElementsByName('figure_image')[0]
								?.value;
						}
						if (type === 'External') {
							return document.getElementsByName(
								'figure_external_url'
							)[0]?.value;
						}
						return ''; // no image for Interactive/Code
					})(),

					code: document.getElementsByName('figure_code')[0]?.value,

					externalAlt:
						document.getElementsByName('figure_external_alt')[0]
							?.value ?? '',

					shortCaption: document.getElementById(
						'figure_caption_short'
					)?.value,
					longCaption: document.getElementById('figure_caption_long')
						?.value,

					figureType:
						document.getElementsByName('figure_path')[0]?.value,
					figureTitle:
						document.getElementsByName('figure_title')[0]?.value,
					figure_title_alignment: document.querySelector(
						'[name="figure_title_alignment"]'
					)?.value,
					figure_title_bold: document.querySelector(
						'[name="figure_title_bold"]:checked'
					)?.value,
					figure_title_large: document.querySelector(
						'[name="figure_title_large"]:checked'
					)?.value,

					figure_interactive_arguments: document.getElementsByName(
						'figure_interactive_arguments'
					)[0]?.value,

					figure_interactive_args_rendered:
						document.getElementsByName(
							'figure_interactive_args_rendered'
						)[0]?.value,
				};

				infoObj.shortCaption = getWordPressEditorContent(
					'figure_caption_short'
				);
				infoObj.longCaption = getWordPressEditorContent(
					'figure_caption_long'
				);

				const infoObjFigureOnly = {
					figure_published:
						document.getElementsByName('figure_published')[0]
							?.value ?? '',

					postID:
						document.getElementsByName('post_ID')[0]?.value ?? '',

					status: 'figure_only',

					scienceLink: '',
					scienceText: '',
					dataLink: '',
					dataText: '',

					figureInternalUrlCheckbox: document.querySelector(
						'[name="figure_internal_url_checkbox"]'
					)?.checked
						? 'yes'
						: '',
					figureInternalUrl:
						document.querySelector('[name="figure_internal_url"]')
							?.value || '',
					imageLink: (function () {
						const type =
							document.getElementsByName('figure_path')[0]
								?.value ?? '';

						if (type === 'Internal') {
							return (
								document.getElementsByName('figure_image')[0]
									?.value ?? ''
							);
						}

						if (type === 'External') {
							return (
								document.getElementsByName(
									'figure_external_url'
								)[0]?.value ?? ''
							);
						}

						return ''; // No image for Interactive or Code
					})(),

					code:
						document.getElementsByName('figure_code')[0]?.value ??
						'',

					externalAlt:
						document.getElementsByName('figure_external_alt')[0]
							?.value ?? '',

					shortCaption: '',
					longCaption: '',

					figureType:
						document.getElementsByName('figure_path')[0]?.value ??
						'',

					figureTitle:
						document.getElementsByName('figure_title')[0]?.value ??
						'',
					figure_title_alignment: document.querySelector(
						'[name="figure_title_alignment"]'
					)?.value,
					figure_title_bold: document.querySelector(
						'[name="figure_title_bold"]:checked'
					)?.value,
					figure_title_large: document.querySelector(
						'[name="figure_title_large"]:checked'
					)?.value,

					figure_interactive_arguments:
						document.getElementsByName(
							'figure_interactive_arguments'
						)[0]?.value ?? '',

					figure_interactive_args_rendered:
						document.getElementsByName(
							'figure_interactive_args_rendered'
						)[0]?.value ?? '',
				};

				const tabContentContainer =
					document.getElementById('myTabContent');
				const tabContentElement = document.getElementById(
					'example-modal-title-1-pane'
				);
				const idx = 0; // Since we are only rendering one figure here, index is 0
				(async () => {
					//When saving a form on the admin side, have the save wait until the graph is loaded.
					const tabInfoResult = await renderTabInfo(
						tabContentElement,
						tabContentContainer,
						infoObj,
						idx
					);

					//Render the interactive plots, this function also saves the figure_interactive_args_rendered to the field
					await renderInteractivePlots(
						tabContentContainer,
						infoObj,
						null,
						tabInfoResult
					);

					if (el.id === 'publish') {
						if (
							figureType === 'Interactive' &&
							!isImageFigure &&
							window.location.href.includes('post-new.php')
						) {
							return;
						}

						if (
							figureType === 'Interactive' &&
							window.location.href.includes('post.php') &&
							existingFileName === '' &&
							!isImageFigure
						) {
							return;
						}

						if (
							figureType === 'Interactive' &&
							window.location.href.includes('post.php') &&
							existingFileName !== ''
						) {
							const graphType =
								document.getElementById('graphType')?.value;

							if (graphType === 'None') {
								return;
							}
						}

						if (
							figureType === 'Interactive' &&
							window.location.href.includes('post.php')
						) {
							const graphType =
								document.getElementById('graphType')?.value;

							if (graphType === 'None') {
								return;
							}
						}

						if (status === 'draft') {
							return;
						}

						//console.log('generateAndSaveFigureFromPreview triggered');
						generateAndSaveFigureFromPreview(
							el,
							infoObj,
							infoObjFigureOnly
						);
					}
				})().catch((error) => {
					console.error('Figure preview failed:', error);
					alert(error.message || 'The figure could not be prepared.');
				});
			}
		});
	});
}

//INJECT CSS FOR THE THEME WHEN MODAL, or FIGURE PREVIEW IS CLICKED
if (previewFigureOrModalElements.length > 0) {
	previewFigureOrModalElements.forEach((el) => {
		el.addEventListener('click', async function () {
			// Only inject CSS if not already loaded
			if (
				!document.getElementById('theme-css1') &&
				!document.getElementById('theme-css2')
			) {
				if (
					el.getAttribute('data-depend-id') === 'modal_preview' ||
					el.getAttribute('data-depend-id') === 'figure_preview'
				) {
					const css1 = document.createElement('link');
					css1.id = 'theme-css1';
					css1.rel = 'stylesheet';
					const config = document.getElementById(
						'wp-script-module-data-@graphic-data/admin-preview-buttons'
					);
					const { desktopModalStylesVersion } = JSON.parse(
						config?.textContent ?? '{}'
					);
					const stylesheet = new URL(
						'../css/modal_desktop_modal-dialog.css',
						import.meta.url
					);
					if (desktopModalStylesVersion) {
						stylesheet.searchParams.set(
							'ver',
							desktopModalStylesVersion
						);
					}
					css1.href = stylesheet.href;
					document.head.appendChild(css1);
				}

				if (
					el.getAttribute('data-depend-id') ===
						'modal_preview_mobile' ||
					el.getAttribute('data-depend-id') ===
						'figure_preview_mobile'
				) {
					const css2 = document.createElement('link');
					css2.id = 'theme-css2';
					css2.rel = 'stylesheet';
					//css2.href = `${window.location.origin}/wp-content/themes/graphic_data_theme/style.css`;
					css2.href = `${window.location.origin}/wp-content/plugins/graphic_data_plugin/admin/css/modal_mobile_modal-dialog.css`;
					document.head.appendChild(css2);
				}
			}
		});
	});
}

//_________________________________________________________________________________________________________________

//LOGIC FOR SCENE PREVIEW MODE
function buildScenePayloadFromForm() {
	// Helpers
	const byIdVal = (id) => document.getElementById(id)?.value ?? '';
	const byNameVal = (name) =>
		document.getElementsByName(name)?.[0]?.value ?? '';

	const payload = {};

	// --- Top-level scene fields from your snippet ---
	payload.post_title = byIdVal('title'); // your h1 uses #title
	payload.scene_tagline = byNameVal('scene_tagline');
	payload.scene_location = byNameVal('scene_location');
	payload.scene_infographic = byNameVal('scene_infographic');
	payload.scene_hover_color = byNameVal('scene_hover_color');
	payload.scene_hover_text_color = byNameVal('scene_hover_text_color');
	payload.scene_text_toggle = byNameVal('scene_text_toggle');
	payload.scene_full_screen_button = byNameVal('scene_full_screen_button');
	payload.scene_toc_style = byNameVal('scene_toc_style');
	payload.scene_toc_style = 'list';

	// --- scene_info_entries + scene_info1..6 (nested objects) ---
	let infoCount = 0;
	for (let i = 1; i < 7; i++) {
		const textName = `scene_info${i}[scene_info_text${i}]`;
		const urlName = `scene_info${i}[scene_info_url${i}]`;

		const textVal = byNameVal(textName);
		const urlVal = byNameVal(urlName);

		// Match your example shape exactly
		payload[`scene_info${i}`] = {
			[`scene_info_text${i}`]: textVal,
			[`scene_info_url${i}`]: urlVal,
		};

		// Count "valid" entries the same way your accordion detection does
		if (textVal !== '' && urlVal !== '') {
			infoCount++;
		}
	}
	payload.scene_info_entries = String(infoCount);

	// --- scene_photo_entries + scene_photo1..6 (nested objects) ---
	let photoCount = 0;
	for (let i = 1; i < 7; i++) {
		const locName = `scene_photo${i}[scene_photo_location${i}]`;
		const textName = `scene_photo${i}[scene_photo_text${i}]`;
		const urlName = `scene_photo${i}[scene_photo_url${i}]`;
		const internalName = `scene_photo${i}[scene_photo_internal${i}]`;

		const locVal = byNameVal(locName) || 'External'; // your example defaults to External
		const textVal = byNameVal(textName);
		const urlVal = byNameVal(urlName);
		const internalVal = byNameVal(internalName);

		payload[`scene_photo${i}`] = {
			[`scene_photo_location${i}`]: locVal,
			[`scene_photo_text${i}`]: textVal,
			[`scene_photo_url${i}`]: urlVal,
			[`scene_photo_internal${i}`]: internalVal,
		};

		if (textVal !== '' && urlVal !== '') {
			photoCount++;
		}
	}
	payload.scene_photo_entries = String(photoCount);

	return payload;
}

function openSceneInModal() {
	// Obtain the modal body element injected by the click handler
	const sceneModalBody = document.getElementById('sceneModalBody');
	if (!sceneModalBody) {
		console.error('openSceneInModal: #sceneModalBody not found in DOM');
		return;
	}

	// -- INJECT MODAL HTML MARKUP to sceneModalBody---
	const markup = `
        <div id="entire_thing">  
        <div id="title-container" ></div>
        <div id="mobile-view-image"></div>
        <div class="container-fluid" id="scene-fluid">
        <div class="row" id="scene-row">
            <div class="col-md-10" >
            <div id="svg1" class="responsive-image-container">
                
            </div>
            </div>

            <div class="col-md-2" id="toc-container" >

                <!-- TABLE OF CONTENTS WILL GO HERE -->

            </div>
        </div>
        </div>
        </div>           
    `;

	// Inject as the first child of #wpcontent
	sceneModalBody.insertAdjacentHTML('afterbegin', markup);
}

/**
 * Handles the click event for the "Scene preview" button, generating a live preview of the scene.
 *
 * This event listener dynamically creates a scene preview window that displays the scene title, tagline,
 * info and photo accordions, and a preview of the SVG infographic with highlighted icons. It ensures that
 * any previous preview is removed before generating a new one. The preview includes:
 * - Scene title (from the "title" field)
 * - Tagline (from the "scene_tagline" field)
 * - Accordions for info and photo links if any are present
 * - SVG infographic preview (if a valid SVG path is provided), with clickable icons highlighted using the scene's hover color
 * - A table of contents (TOC) listing the IDs of the SVG's icon layers, if present
 *
 * @event scene_preview_click
 *
 * @description
 * - Removes any existing preview window.
 * - Collects info and photo entries with both text and URL fields populated.
 * - Builds and appends accordions for info and photo links if present.
 * - Displays the tagline and scene title.
 * - Loads and displays the SVG infographic, highlights icon layers, and lists their IDs in a TOC.
 * - Handles errors in fetching or processing the SVG.
 *
 * @modifies
 * - The DOM by removing and creating the scene preview window, and by updating the SVG preview and TOC.
 *
 * @example
 * // This code is typically run on page load to enable scene preview functionality:
 * document.querySelector('[data-depend-id="scene_preview"]').addEventListener('click', ...);
 *
 * Globals:
 * - Assumes the existence of form fields named "title", "scene_tagline", "scene_info{n}[scene_info_text{n}]", "scene_info{n}[scene_info_url{n}]",
 *   "scene_photo{n}[scene_photo_text{n}]", "scene_photo{n}[scene_photo_url{n}]", "scene_infographic", "scene_hover_color", and "scene_location" in the DOM.
 * - Assumes the existence of the helper functions createAccordion and resizeSvg.
 * - Requires the SVG to have a group with id="icons" for icon highlighting and TOC generation.
 */
// Create scene preview from clicking on the "Scene preview button"
let previewSceneElements = document.querySelectorAll(
	'[data-depend-id="scene_preview"], [data-depend-id="scene_preview_mobile"]'
);
if (!previewSceneElements) {
	previewSceneElements = [];
}
if (previewSceneElements.length > 0) {
	previewSceneElements.forEach((el) => {
		el.addEventListener('click', async function () {
			removeExistingPreviews();
			window.mobileBool =
				el.getAttribute('data-depend-id') === 'scene_preview_mobile';

			// --- INJECT MODAL HTML MARKUP to wpcontent---
			const markup = `
                    <div class="modal" id="sceneModal" tabindex="-1">
                    <div class="modal-dialog modal-xl modal-dialog-scrollable">
                        <div class="modal-content">

                        <div class="modal-header">
                            <h5 class="modal-title1"></h5>
                            <button id="close1" type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>

                        <div class="modal-body" id="sceneModalBody" style="padding: 0%;">
                        </div>

                        </div>
                    </div>
                    </div>
                `;

			document.body.insertAdjacentHTML('beforeend', markup);

			// Scope everything to the newly injected modal (critical)
			const modalEl = document.getElementById('sceneModal');
			const dialog = modalEl?.querySelector('.modal-dialog');

			// Reset inline styles every time (desktop baseline)
			if (dialog) {
				dialog.style.removeProperty('min-width');
				dialog.style.removeProperty('width');
				dialog.style.removeProperty('padding-top');
			}

			// Apply mobile preview sizing ONLY for mobile preview trigger
			if (el.getAttribute('data-depend-id') === 'scene_preview_mobile') {
				if (dialog) {
					dialog.style.minWidth = '27%';
					dialog.style.width = '450px';
					dialog.style.paddingTop = '2%'; // if you need this
				}
			}

			// Wait for DOM update, then show the modal (Bootstrap 5 API)
			previewShowTimer = setTimeout(() => {
				if (!modalEl?.isConnected) {
					return;
				}
				if (typeof bootstrap !== 'undefined') {
					const modalInstance =
						bootstrap.Modal.getOrCreateInstance(modalEl);
					modalInstance.show();
				} else {
					console.warn(
						'Bootstrap not found — modal injected but not activated.'
					);
				}
			}, 0);

			//_____________________________________________________________________________________________________

			let url;
			try {
				openSceneInModal(el);
				graphicDataSceneData.titleArr = buildScenePayloadFromForm();
				if (graphicDataSceneData.titleArr.post_title === '') {
					graphicDataSceneData.titleArr.post_title =
						'No Scene Title Entered.';
				}
				await makeTitle();
				url = graphicDataSceneData.titleArr.scene_infographic;
			} catch (e) {
				console.error('Preview error:', e);
			}

			if (url !== '') {
				loadSVG(url, 'svg1');
			}
			if (url === '') {
				const svgContainer = document.getElementById('svg1');
				svgContainer.innerText =
					"Please select/up an SVG image in the 'Infographic' field to preview the scene.";
				svgContainer.style.textAlign = 'center';
				svgContainer.style.margin = '5%';
				svgContainer.style.fontWeight = 'bold';
				svgContainer.style.color = 'red';
			}
		});
	});
}

//INJECT CSS FOR THE THEME WHEN SCENE IS CLICKED
if (previewSceneElements.length > 0) {
	previewSceneElements.forEach((el) => {
		el.addEventListener('click', async function () {
			// Only inject CSS if not already loaded
			if (
				!document.getElementById('theme-css1') &&
				!document.getElementById('theme-css2')
			) {
				if (el.getAttribute('data-depend-id') === 'scene_preview') {
					const css1 = document.createElement('link');
					css1.id = 'theme-css1';
					css1.rel = 'stylesheet';
					//css1.href = `${window.location.origin}/wp-content/themes/graphic_data_theme/assets/css/bootstrap.css`;
					css1.href = `${window.location.origin}/wp-content/plugins/graphic_data_plugin/admin/css/scene_desktop_entire_thing.css`;
					document.head.appendChild(css1);
				}

				if (
					el.getAttribute('data-depend-id') === 'scene_preview_mobile'
				) {
					const css2 = document.createElement('link');
					css2.id = 'theme-css2';
					css2.rel = 'stylesheet';
					//css2.href = `${window.location.origin}/wp-content/themes/graphic_data_theme/style.css`;
					css2.href = `${window.location.origin}/wp-content/plugins/graphic_data_plugin/admin/css/scene_mobile_title_container.css`;
					document.head.appendChild(css2);
				}
			}
		});
	});
}

//________________________________________________________________________________________

// Keep preview styles tied to the preview lifecycle, regardless of its trigger.
function removePreviewStyles() {
	['theme-css1', 'theme-css2', 'sw-modal-accordion-btn-css'].forEach((id) => {
		document.getElementById(id)?.remove();
	});
}

// Capture runs before the existing button handlers inject the selected mode's CSS.
// Toolbar actions click these same controls, so both entry points stay identical.
document.addEventListener(
	'click',
	(event) => {
		if (
			event.target.closest(
				'[data-depend-id="scene_preview"], [data-depend-id="scene_preview_mobile"], ' +
					'[data-depend-id="modal_preview"], [data-depend-id="modal_preview_mobile"], ' +
					'[data-depend-id="figure_preview"], [data-depend-id="figure_preview_mobile"]'
			)
		) {
			removePreviewStyles();
		}
	},
	true
);

// Bootstrap emits this for Close, Escape, backdrop clicks, and programmatic hide.
// Closing the auxiliary full-image modal must not strip an open preview's CSS.
document.addEventListener('hidden.bs.modal', (event) => {
	if (!['myModal', 'sceneModal'].includes(event.target.id)) {
		return;
	}
	if (document.querySelector('#myModal.show, #sceneModal.show')) {
		return;
	}
	removePreviewStyles();
	window.mobileBool = false;
});

//________________________________________________________________________________________

/**
 * Gets the current content from a WordPress TinyMCE editor.
 *
 * Uses TinyMCE directly when Visual mode is active and falls back
 * to the original textarea when Text mode is active.
 *
 * @param {string} editorID WordPress editor/textarea ID.
 *
 * @return {string} Current editor HTML.
 */
function getWordPressEditorContent(editorID) {
	const editor = window.tinymce?.get(editorID);

	if (editor && editor.initialized && !editor.isHidden()) {
		return editor.getContent({
			format: 'html',
		});
	}

	return document.getElementById(editorID)?.value ?? '';
}

//________________________________________________________________________________________

const pendingFigureHtmlSaveKey = 'graphic-data-pending-figure-html-save';

/**
 * Checks whether the current page is the new Figure screen.
 *
 * @return {boolean} True on the new Figure screen.
 */
function isNewFigurePostPage() {
	const url = new URL(window.location.href);

	return (
		url.pathname.endsWith('/post-new.php') &&
		url.searchParams.get('post_type') === 'figure'
	);
}

/**
 * Gets the figure post ID from an existing-post URL.
 *
 * Expected URL:
 * post.php?post=379&action=edit
 *
 * @return {number|null} The post ID, or null when the URL has none.
 */
function getFigurePostIDFromURL() {
	const url = new URL(window.location.href);

	if (!url.pathname.endsWith('/post.php')) {
		return null;
	}

	const figurePostID = Number.parseInt(url.searchParams.get('post'), 10);

	if (!Number.isInteger(figurePostID) || figurePostID <= 0) {
		return null;
	}

	return figurePostID;
}

/**
 * Prepares a figure and saves its standalone HTML file.
 *
 * New figures use a two-stage save:
 *
 * 1. Render and save the WordPress post so an ID is assigned.
 * 2. After WordPress reloads to post.php?post=NUMBER, generate the
 *    standalone HTML file and submit the post a second time.
 *
 * Existing figures generate the HTML immediately before saving.
 *
 * @param {HTMLElement} el       WordPress publish/update button.
 * @param {Object}      infoObj  Figure information.
 *
 * @param {*}           infoObj2
 * @return {Promise<void>}
 */
async function generateAndSaveFigureFromPreview(el, infoObj, infoObj2) {
	const publishButton = el;
	const figureType = infoObj.figureType;
	const postForm = document.getElementById('post');

	// const newPostPage = isNewFigurePostPage();
	// const postID = getFigurePostIDFromURL();

	// const isFinishingInitialSave =
	// 	Boolean(
	// 		sessionStorage.getItem(
	// 			pendingFigureHtmlSaveKey
	// 		)
	// 	) &&
	// 	Boolean(postID);

	const newPostPage = isNewFigurePostPage();
	const figurePostID = getFigurePostIDFromURL();

	const pendingFigureHtmlSave = sessionStorage.getItem(
		pendingFigureHtmlSaveKey
	);

	const isFinishingInitialSave =
		Boolean(pendingFigureHtmlSave) && Boolean(figurePostID);

	/*
	 * Restore the objects saved before WordPress redirected from
	 * post-new.php to post.php.
	 */
	if (isFinishingInitialSave) {
		try {
			const pendingData = JSON.parse(pendingFigureHtmlSave);

			infoObj = pendingData.info_obj ?? infoObj;

			infoObj2 = pendingData.info_obj2 ?? infoObj2;
		} catch (error) {
			throw new Error(
				'The pending figure information could not be restored.',
				{
					cause: error,
				}
			);
		}
	}

	function setButtonText(button, text) {
		if (button.tagName === 'INPUT') {
			button.value = text;
		} else {
			button.textContent = text;
		}
	}

	function getButtonText(button) {
		if (button.tagName === 'INPUT') {
			return button.value;
		}

		return button.textContent;
	}

	function restorePublishButton(button, originalText, spinner) {
		button.disabled = false;

		setButtonText(button, originalText);

		spinner.classList.remove('is-active');
	}

	if (!postForm) {
		throw new Error('The WordPress post form was not found.');
	}

	const originalButtonText = getButtonText(publishButton);

	/*
	 * Use the existing WordPress spinner or create one.
	 */
	let spinner = publishButton.parentElement?.querySelector('.spinner');

	if (!spinner) {
		spinner = document.createElement('span');
		spinner.className = 'spinner';

		publishButton.insertAdjacentElement('afterend', spinner);
	}

	publishButton.disabled = true;

	setButtonText(
		publishButton,
		isFinishingInitialSave ? 'Generating figure HTML…' : 'Preparing figure…'
	);

	spinner.classList.add('is-active');

	//console.log('generateAndSaveFigureFromPreview not completed 0');

	try {
		let renderedValueJSON = null;

		/*
		 * Interactive figures need the Plotly JSON.
		 */
		if (figureType === 'Interactive') {
			const renderedTextarea = document.querySelector(
				'textarea[data-depend-id="' +
					'figure_interactive_args_rendered"]'
			);

			if (!renderedTextarea) {
				throw new Error(
					'figure_interactive_args_rendered ' + 'was not found.'
				);
			}

			/*
			 * During the initial click, wait for the preview listener
			 * to finish rendering Plotly.
			 *
			 * After the first WordPress save and reload, the rendered
			 * JSON should already be stored in the textarea, so there
			 * is no need to render Plotly again.
			 */
			/*
			 * Tabulator tables write their spec before
			 * render_interactive_plots() resolves, so there is nothing
			 * to wait for.
			 */
			const isTabulatorTable =
				document.getElementById('graphType')?.value ===
				TABULATOR_GRAPH_TYPE;
			// Leaflet maps also write their spec during the preview render.
			const isLeafletMap =
				document.getElementById('graphType')?.value ===
				LEAFLET_MAP_GRAPH_TYPE;

			if (
				!isFinishingInitialSave &&
				!isTabulatorTable &&
				!isLeafletMap &&
				![CAROUSEL_TYPE, COMPARISON_TYPE].includes(
					document.getElementById('graphType')?.value
				)
			) {
				await waitForPlotlyToFinish();
			}

			const renderedValue = renderedTextarea.value?.trim();

			if (!renderedValue) {
				throw new Error('No rendered interactive figure was found.');
			}

			try {
				renderedValueJSON = JSON.parse(renderedValue);
			} catch (error) {
				throw new Error(
					'The rendered interactive figure could not ' + 'be parsed.',
					{
						cause: error,
					}
				);
			}
		}
		// console.log('generateAndSaveFigureFromPreview not completed 1');

		/*
		 * FIRST SAVE
		 *
		 * The new-post URL has no post ID. Save the info object and
		 * submit WordPress normally. WordPress will reload the browser
		 * at post.php?post=NUMBER&action=edit.
		 */
		if (newPostPage && !figurePostID) {
			sessionStorage.setItem(
				pendingFigureHtmlSaveKey,
				JSON.stringify({
					info_obj: infoObj,
					info_obj2: infoObj2,
				})
			);

			restorePublishButton(publishButton, originalButtonText, spinner);

			/*
			 * requestSubmit() submits the form without generating
			 * another click event.
			 */

			// postForm.requestSubmit(
			// 	publishButton
			// );

			if (postForm.reportValidity()) {
				window.jQuery(window).off('beforeunload.edit-post');
				postForm.requestSubmit(publishButton);
			}

			return;
		}
		// console.log('generateAndSaveFigureFromPreview not completed 2');

		/*
		 * The HTML file must never be created without a valid post ID.
		 */
		if (!figurePostID) {
			throw new Error('The figure post ID could not be determined.');
		}

		/*
		 * SECOND SAVE OR NORMAL EXISTING-POST SAVE
		 *
		 * The post ID now exists, so generate and save the standalone
		 * figure HTML.
		 */
		const rootURL = window.location.origin;

		//First object file with full figure context

		const figureIframeGenerator = await createFigureHtml(
			renderedValueJSON,
			figurePostID,
			rootURL,
			infoObj,
			figureType
		);

		const iframeCodeBox = document.querySelector(
			'textarea[data-depend-id="' + 'figure_iframe_code"]'
		);

		if (!iframeCodeBox) {
			throw new Error('figure_iframe_code was not found.');
		}

		iframeCodeBox.value = figureIframeGenerator.figIframeHtmlPath;

		/*
		 * Notify any input/change listeners that the field changed.
		 */
		iframeCodeBox.dispatchEvent(
			new Event('input', {
				bubbles: true,
			})
		);

		iframeCodeBox.dispatchEvent(
			new Event('change', {
				bubbles: true,
			})
		);

		// console.log('generateAndSaveFigureFromPreview not completed 3');

		await saveHtmlToServer(
			figureIframeGenerator.figIframeHtml,
			`${figureIframeGenerator.figIframeHtmlFileName}.html`,
			figureIframeGenerator.figIframeHtmlPath,
			figurePostID
		);

		// console.log('generateAndSaveFigureFromPreview not completed 4');

		//Second object with figure and title only

		const figureIframeGenerator2 = await createFigureHtml(
			renderedValueJSON,
			figurePostID,
			rootURL,
			infoObj2,
			figureType
		);

		const iframeCodeBox2 = document.querySelector(
			'textarea[data-depend-id="' + 'figure_iframe_code"]'
		);

		if (!iframeCodeBox2) {
			throw new Error('figure_iframe_code was not found.');
		}

		// iframeCodeBox2.value =
		// 	figureIframeGenerator2.figIframeHtmlPath;

		/*
		 * Notify any input/change listeners that the field changed.
		 */
		// iframeCodeBox2.dispatchEvent(
		// 	new Event('input', {
		// 		bubbles: true
		// 	})
		// );

		// iframeCodeBox2.dispatchEvent(
		// 	new Event('change', {
		// 		bubbles: true
		// 	})
		// );

		await saveHtmlToServer(
			figureIframeGenerator2.figIframeHtml,
			`${figureIframeGenerator2.figIframeHtmlFileName}.html`,
			figureIframeGenerator2.figIframeHtmlPath,
			figurePostID
		);

		/*
		 * Remove the flag before the second submission. Otherwise,
		 * the next reload would trigger another save.
		 */
		// console.log('generateAndSaveFigureFromPreview not completed 5');
		sessionStorage.removeItem(pendingFigureHtmlSaveKey);

		/*
		 * Allow input/change handlers to finish.
		 */
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});

		// console.log('generateAndSaveFigureFromPreview not completed 6');

		restorePublishButton(publishButton, originalButtonText, spinner);

		/*
		 * Submit without creating another click event.
		 */
		//console.log('generateAndSaveFigureFromPreview not completed 7');
		postForm.requestSubmit(publishButton);
		//console.log('generateAndSaveFigureFromPreview completed');
	} catch (error) {
		console.error('Figure preparation failed:', error);

		restorePublishButton(publishButton, originalButtonText, spinner);

		// A failed image-figure export must not silently publish a stale specification.
		if (
			[CAROUSEL_TYPE, COMPARISON_TYPE].includes(
				document.getElementById('graphType')?.value
			)
		) {
			alert(
				error.message ||
					'The image figure could not be prepared for saving.'
			);
			return;
		}

		if (!window.location.href.includes('post-new.php')) {
			alert(
				'The figure could not be prepared for saving. Please be sure valid selections have been made to display your data.'
			);
			postForm.requestSubmit(publishButton);
		}
	}
}

/**
 * Finishes the second stage of a new Figure save.
 *
 * WordPress has now redirected from:
 *
 * post-new.php?post_type=figure
 *
 * to:
 *
 * post.php?post=NUMBER&action=edit
 */
window.addEventListener('load', async function () {
	const pendingSaveJSON = sessionStorage.getItem(pendingFigureHtmlSaveKey);

	if (!pendingSaveJSON) {
		return;
	}

	const figurePostID = getFigurePostIDFromURL();

	if (!figurePostID) {
		return;
	}

	let pendingSave;

	try {
		pendingSave = JSON.parse(pendingSaveJSON);
	} catch (error) {
		console.error(
			'The pending figure-save information ' + 'could not be parsed:',
			error
		);

		sessionStorage.removeItem(pendingFigureHtmlSaveKey);

		return;
	}

	const publishButton = document.getElementById('publish');

	if (!publishButton || !pendingSave.info_obj) {
		return;
	}

	await generateAndSaveFigureFromPreview(publishButton, pendingSave.info_obj);
});

export { createFigureHtml } from '@graphic-data/figure-html';

/**
 * Clicks Update and lets the normal WordPress save run, skipping the figure
 * checks in the Update click listener. The listener reads
 * fileDeleteSaveInProgress before its first await, so the flag is only needed
 * while the click is dispatched. Clearing it afterwards keeps a save that the
 * browser blocks (for example a required field) from skipping the checks on
 * the next Update.
 *
 * @return {void}
 */
function saveWithoutFigureChecks() {
	window.fileDeleteSaveInProgress = true;
	try {
		clickUpdateButton();
	} finally {
		window.fileDeleteSaveInProgress = false;
	}
}

/**
 * Deletes both generated HTML files associated with a Figure post:
 *
 * figure-{POSTID}_figure_only.html
 * figure-{POSTID}.html
 *
 * Uses the existing WordPress AJAX action:
 * custom_file_delete
 */
export async function deleteFigureHtmlFiles() {
	const postIdInput = document.querySelector(
		'[name="post_id"], [name="post_ID"]'
	);

	if (!postIdInput || !postIdInput.value) {
		alert('Error: Post ID is missing in the form!');
		return;
	}

	const figureNonceInput = document.querySelector('[name="figure_nonce"]');

	if (!figureNonceInput || !figureNonceInput.value) {
		alert('Error: figure_nonce is missing in the form!');
		return;
	}

	const postId = postIdInput.value;

	const fileNames = [
		`figure-${postId}_figure_only.html`,
		`figure-${postId}.html`,
	];

	const ajaxUrl = window.location.origin + '/wp-admin/admin-ajax.php';

	try {
		const results = await Promise.all(
			fileNames.map(async (fileName) => {
				const formData = new FormData();

				formData.append('action', 'custom_file_delete');
				formData.append('post_id', postId);
				formData.append('file_name', fileName);
				formData.append('figure_nonce', figureNonceInput.value);

				//console.log(`Deleting: ${fileName}`);

				const response = await fetch(ajaxUrl, {
					method: 'POST',
					body: formData,
					credentials: 'same-origin',
				});

				const text = await response.text();

				let data;

				try {
					data = JSON.parse(text);
				} catch (error) {
					throw new Error(
						`Server did not return valid JSON while deleting ${fileName}. ` +
							`Raw response: ${text}`
					);
				}

				if (!response.ok) {
					throw new Error(
						data?.data?.message ||
							data?.message ||
							`Delete request failed for ${fileName}.`
					);
				}

				if (!data.success) {
					throw new Error(
						data?.data?.message || `Could not delete ${fileName}.`
					);
				}

				// console.log(
				// 	`Successfully deleted: ${fileName}`,
				// 	data.data
				// );

				return {
					fileName,
					data,
				};
			})
		);

		//console.log("Both HTML files deleted:", results);

		// alert("Figure HTML files deleted successfully.");

		saveWithoutFigureChecks();

		return results;
	} catch (error) {
		console.error('Error deleting figure HTML files:', error);

		alert('Delete failed. ' + error.message);

		throw error;
	}
}

/**
 * Uploads an HTML string to the server as a file via the WordPress AJAX API.
 *
 * Wraps `htmlContent` in a `File` object and POSTs it to `wp-admin/admin-ajax.php` using
 * the `custom_file_upload` action. Requires a `[name="figure_nonce"]` input to be present
 * in the DOM; alerts and returns early if it is missing.
 *
 * @param {string}        htmlContent - The raw HTML string to save.
 * @param {string}        fileName    - The filename (including extension) to use when creating the uploaded file.
 * @param {*}             filePath
 * @param {string|number} postId      - The WordPress post ID to associate the uploaded file with.
 * @return {Promise<Object>|undefined} Resolves with the parsed JSON response from the server on
 *   success or failure (`result.success` indicates outcome), or `undefined` if the nonce is missing.
 * @throws {Error} Rejects if the `fetch` call itself fails (network error, etc.).
 */
export async function saveHtmlToServer(
	htmlContent,
	fileName,
	filePath,
	postId
) {
	// Send the HTML content and filename to the server via AJAX

	const htmlBlob = new Blob([htmlContent], {
		type: 'text/html',
	});

	const htmlFile = new File([htmlBlob], fileName, {
		type: 'text/html',
	});

	const figureNonceInput = document.querySelector('[name="figure_nonce"]');
	if (!figureNonceInput || !figureNonceInput.value) {
		alert('Error: figure_nonce is missing in the form!');
		return;
	}

	const formData = new FormData();

	// Must match your WP AJAX action hook
	formData.append('action', 'custom_file_upload');

	// Must match your PHP expected fields
	formData.append('post_id', postId);
	formData.append('figure_nonce', figureNonceInput.value);
	formData.append('uploaded_file', htmlFile);

	const ajaxUrl = window.location.origin + '/wp-admin/admin-ajax.php';

	return fetch(ajaxUrl, {
		method: 'POST',
		body: formData,
		credentials: 'same-origin',
	})
		.then((response) => response.json())
		.then((result) => {
			if (!result.success) {
				console.error('HTML upload failed:', result.data);
				return result;
			}

			console.log('HTML uploaded successfully:', result.data);
			return result;
		})
		.catch((error) => {
			console.error('AJAX error uploading HTML:', error);
			throw error;
		});
}
