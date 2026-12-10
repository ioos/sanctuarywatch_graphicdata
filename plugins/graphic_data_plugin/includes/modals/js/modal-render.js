import { getModalTabOrder } from './tab-order.js';
import { mountModalTopicPicker } from './modal-topic-picker.js';
import {
	appendModalGoToTop,
	renderInteractivePlots,
	renderTabInfo,
} from '@graphic-data/figure-render';
import {
	isMobile,
	slugify,
	createAccordionItem,
	getSceneData,
	childObj as sharedChildObj,
} from '@graphic-data/scene-shared';

let unmountTopicPicker;

/**
 * Renders a modal dialog for corresponding icon with data fetched from a WordPress REST API endpoint.
 * The modal displays a title, tagline, and two sections of content (more info and images)
 * using accordions, along with dynamic tab content based on the modal's data.
 *
 * @param {string} key      - The key used to access specific child data in the `childObj` object,
 *                          which contains modal configuration and content details.
 *
 *                          This function performs the following steps:
 *                          1. Constructs the URL to fetch modal data based on the `modal_id` associated with the provided `key`.
 *                          2. Fetches modal data from the WordPress REST API.
 *                          3. Updates the modal title and tagline based on the fetched data.
 *                          4. Generates two accordion sections:
 *                          - A "More Info" section containing a list of items linked to URLs.
 *                          - A "Media" section containing a list of image links.
 *                          5. Dynamically creates tabs based on the number of tabs specified in the modal data.
 *                          6. Adjusts layout and classes for mobile and desktop views.
 *                          7. Traps focus within the modal dialog to improve accessibility.
 *
 *                          Usage:
 *                          Called in add_modal and table_of_contents; those functions iterate through keys of childObj(which has all the icons in a scene )
 * @param {*}      obj
 * @param {*}      modalObj
 */
export function renderModal(key, obj, modalObj) {
	// Inline modals render in a same-origin iframe with its own stylesheets.
	const hostDocument = window.frameElement?.ownerDocument;
	if (hostDocument) {
		const hostStyles = hostDocument.defaultView.getComputedStyle(
			hostDocument.documentElement
		);
		for (const property of [
			'--gd-modal-control-background',
			'--gd-modal-control-text',
		]) {
			document.documentElement.style.setProperty(
				property,
				hostStyles.getPropertyValue(property).trim()
			);
		}
	}

	// Use the passed-in obj for admin preview; fall back to the shared child_obj on the front end.
	const resolvedChildObj = obj !== undefined ? obj : sharedChildObj;
	const id = resolvedChildObj[key].modal_id;
	//console.log("MODAL ID", id);

	// Clear the previous modal's edit links immediately, including pending lookups.
	const closeButton = document.getElementById('close');
	const modalHeader =
		closeButton?.parentElement ||
		document.querySelector('#inline-modal .modal-header');
	const editRequest = {};
	if (modalHeader) {
		if (closeButton && modalHeader.graphicDataCloseMargin !== undefined) {
			closeButton.style.marginLeft = modalHeader.graphicDataCloseMargin;
		}
		modalHeader.graphicDataEditRequest = editRequest;
		modalHeader.querySelector('.graphic-data-modal-edit-links')?.remove();
	}
	const editConfigElement = document.getElementById(
		'graphic-data-figure-edit-config'
	);
	if (modalHeader && editConfigElement && id) {
		const addModalEditLink = async () => {
			try {
				const config = JSON.parse(editConfigElement.textContent);
				const url = new URL(config.url);
				url.searchParams.set('action', 'graphic_data_modal_edit_link');
				url.searchParams.set('nonce', config.nonce);
				url.searchParams.set('post_id', id);
				const response = await fetch(url, {
					credentials: 'same-origin',
					cache: 'no-store',
				});
				if (!response.ok) {
					return;
				}
				const result = await response.json();
				if (
					!result.success ||
					!result.data?.url ||
					modalHeader.graphicDataEditRequest !== editRequest
				) {
					return;
				}

				const editLink = document.createElement('a');
				editLink.className = 'graphic-data-edit-modal';
				editLink.href = result.data.url;
				editLink.target =
					config.linkTarget === '_top' ? '_top' : '_self';
				editLink.title = 'Edit Modal';
				editLink.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"
                        aria-hidden="true" focusable="false">
                        <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                    </svg>
                    <span>Edit Modal</span>
                `;
				editLink.style.cssText =
					'display: inline-flex; align-items: center; gap: 4px; color: rgba(68, 68, 68, 0.55); text-decoration: none; font-size: 0.8em; white-space: nowrap;';

				const editLinks = document.createElement('div');
				editLinks.className = 'graphic-data-modal-edit-links';
				editLinks.style.cssText =
					'display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px 12px; margin-left: auto; margin-right: 16px;';
				editLinks.append(editLink);
				if (result.data.figures_url) {
					const figuresLink = editLink.cloneNode(true);
					figuresLink.className = 'graphic-data-edit-all-figures';
					figuresLink.href = result.data.figures_url;
					figuresLink.title = 'Edit All Figures';
					figuresLink.querySelector('span').textContent =
						'Edit All Figures';
					editLinks.append(figuresLink);
				}
				if (closeButton) {
					modalHeader.graphicDataCloseMargin =
						closeButton.style.marginLeft;
					closeButton.style.marginLeft = '0';
				}
				modalHeader.insertBefore(editLinks, closeButton);
			} catch (error) {
				console.error('Unable to check modal edit access:', error);
			}
		};
		void addModalEditLink();
	}

	//function for rendering the modal content after fetching data
	async function populateModalContent(modalData, childObj, iconKey) {
		// --- Title ---
		const title = childObj[iconKey].title; // or could be modal_data.title
		const modalTitle = document.getElementById('modal-title');

		// PREVIEW MODE: if title is empty, set to "No Modal Title Set"
		if (window.location.href.includes('post.php')) {
			const titleTest = document.getElementById('title').value;
			//console.log('title_test', title_test);
			if (
				titleTest === '' ||
				titleTest === null ||
				titleTest === undefined
			) {
				modalTitle.innerHTML = 'No Modal Title Set';
				modalTitle.style.fontWeight = 'bold';
			} else {
				modalTitle.innerHTML = title;
			}
		}
		// FRONTEND MODE: set title normally
		if (
			!window.location.href.includes('post.php') ||
			!window.location.href.includes('post-new.php')
		) {
			modalTitle.innerHTML = title;
		}

		// --- Tagline container ---
		const taglineContainer = document.getElementById('tagline-container');
		const rawTagline = String(modalData.modal_tagline ?? '').trim();
		const mobileModal = isMobile();
		const showTagline = !mobileModal && rawTagline !== '';
		const taglineHtml = rawTagline
			? '<p>' + rawTagline.replace(/(\r\n|\n){2}/g, '</p><p>') + '</p>'
			: '';

		taglineContainer.hidden = !showTagline;
		taglineContainer.innerHTML = showTagline ? taglineHtml : '';

		// --- Accordion container setup ---
		const accordionContainer = document.getElementById(
			'accordion-container'
		);
		const acc = document.createElement('div');
		acc.classList.add('accordion');

		const modalInfoEntries = modalData.modal_info_entries;
		const modalPhotoEntries = modalData.modal_photo_entries;

		if (mobileModal) {
			accordionContainer.setAttribute('class', '');
		} else {
			taglineContainer.setAttribute('class', '');
			accordionContainer.setAttribute('class', '');

			if (
				Number(modalInfoEntries) !== 0 ||
				Number(modalPhotoEntries) !== 0
			) {
				taglineContainer.classList.add('col-9');
				accordionContainer.classList.add('col-3');
			} else {
				taglineContainer.classList.add('col-12');
				accordionContainer.classList.add('d-none');
			}
		}

		// --- Info Section ---
		if (Number(modalInfoEntries) !== 0) {
			let collapseListHTML = '<div><ul>';
			for (let i = 1; i < 7; i++) {
				const infoField = `modal_info${i}`;
				const infoText = `modal_info_text${i}`;
				const infoUrl = `modal_info_url${i}`;

				const modalInfoText = modalData[infoField]?.[infoText] || '';
				const modalInfoUrl = modalData[infoField]?.[infoUrl] || '';

				if (!modalInfoText && !modalInfoUrl) {
					continue;
				}
				if (typeof window.new_tab_by_default === 'undefined') {
					window.new_tab_by_default = false;
				}
				if (true === getSceneData().newTabByDefault) {
					collapseListHTML += `<li><a href="${modalInfoUrl}" target="_blank">${modalInfoText}</a></li>`;
				} else {
					collapseListHTML += `<li><a href="${modalInfoUrl}">${modalInfoText}</a></li>`;
				}
			}
			collapseListHTML += '</ul></div>';

			const accordionItem1 = createAccordionItem(
				'accordion-item-1',
				'accordion-header-1',
				'accordion-collapse-1',
				'More Info',
				collapseListHTML
			);
			acc.appendChild(accordionItem1);
		}

		// --- Photo Section ---
		const modalId = modalData.id;
		let collapsePhotoHTML = '<div><ul>';

		if (Number(modalPhotoEntries) !== 0) {
			for (let i = 1; i < 7; i++) {
				const infoField = `modal_photo${i}`;
				const infoText = `modal_photo_text${i}`;
				const loc = `modal_photo_location${i}`;

				const urlField =
					modalData[infoField]?.[loc] === 'External'
						? `modal_photo_url${i}`
						: `modal_photo_internal${i}`;

				const modalInfoText = modalData[infoField]?.[infoText] || '';
				const modalInfoUrl = modalData[infoField]?.[urlField] || '';

				if (!modalInfoText && !modalInfoUrl) {
					continue;
				}

				collapsePhotoHTML += `<li><a href="${modalInfoUrl}" target="_blank">${modalInfoText}</a></li>`;
			}

			collapsePhotoHTML += '</ul></div>';

			const accordionItem2 = createAccordionItem(
				'accordion-item-2',
				'accordion-header-2',
				'accordion-collapse-2',
				'Media',
				collapsePhotoHTML
			);
			acc.appendChild(accordionItem2);
		}

		// --- Tagline accordion for mobile ---
		if (mobileModal && taglineHtml) {
			const accordionItem3 = createAccordionItem(
				'accordion-item-3',
				'accordion-header-3',
				'accordion-collapse-3',
				'Tagline',
				taglineHtml
			);
			acc.prepend(accordionItem3);
		}

		// Append accordion
		accordionContainer.appendChild(acc);

		// --- Tabs ---
		const numTabs = Number(modalData.modal_tab_number);
		let firstTabWithFiguresFound = false;
		const tabOrder = getModalTabOrder(modalData.modal_tab_order, numTabs);
		for (const i of tabOrder) {
			const tabKey = `modal_tab_title${i}`;
			let tabTitle = modalData[tabKey];
			//console.log('tab_title', tab_title);

			if (
				(window.location.href.includes('post.php') ||
					window.location.href.includes('post-new.php')) &&
				(tabTitle === '' || tabTitle === null || tabTitle === undefined)
			) {
				tabTitle = 'No Tab Title Set';
			}

			if (
				!window.location.href.includes('post.php') &&
				!window.location.href.includes('post-new.php')
			) {
				//Before we create tabs we are going to see which ones have figures and only create those by querying the restAPI.
				//This step gets repeated in fetch_tab_info but with more parameters
				const protocol = window.location.protocol;
				const host = window.location.host;
				const fetchURL =
					protocol +
					'//' +
					host +
					'/wp-json/wp/v2/figure?&per_page=24&order=asc&figure_modal=' +
					modalId +
					'&figure_tab=' +
					i;

				try {
					const response = await fetch(fetchURL);
					const data = await response.json();

					let allFigureData = data.filter(
						(figure) => Number(figure.figure_tab) === Number(i)
					);

					allFigureData = allFigureData.filter(
						(figure) =>
							Number(figure.figure_modal) === Number(modalId) &&
							String(figure.figure_published).toLowerCase() ===
								'published'
					);

					console.log('all_figure_data1', allFigureData);

					let totalPublishedFigures = 0;

					for (let idx = 0; idx < allFigureData.length; idx++) {
						const figureData = allFigureData[idx];

						const figurePublished = figureData.figure_published;

						if (figurePublished === 'published') {
							totalPublishedFigures += 1;
						}
					}

					console.log(
						'total_published_figures',
						totalPublishedFigures
					);

					//Do not create the tab if the tab has no published figures
					if (totalPublishedFigures === 0) {
						continue;
					}

					/*
					 * Only the first tab encountered with published
					 * figures receives true.
					 */
					const isFirstTabWithFigures = !firstTabWithFiguresFound;

					if (isFirstTabWithFigures) {
						firstTabWithFiguresFound = true;
					}

					console.log(
						'is_first_tab_with_figures',
						isFirstTabWithFigures
					);

					createTabs(
						i,
						tabKey,
						tabTitle,
						title,
						modalId,
						isFirstTabWithFigures
					);

					if (i === tabOrder[tabOrder.length - 1]) {
						const mdialog =
							document.querySelector('#myModal > div');

						trapFocus(mdialog);
					}
				} catch (error) {
					console.error('Error fetching data:', error);
				}
			} else {
				/*
				 * Only the first tab encountered with published
				 * figures receives true.
				 */
				const isFirstTabWithFigures = i === tabOrder[0];

				console.log('is_first_tab_with_figures', isFirstTabWithFigures);

				createTabs(
					i,
					tabKey,
					tabTitle,
					title,
					modalId,
					isFirstTabWithFigures
				);

				if (i === tabOrder[tabOrder.length - 1]) {
					const mdialog = document.querySelector('#myModal > div');

					trapFocus(mdialog);
				}
			}
		}

		unmountTopicPicker?.();
		const tabs = document.getElementById('myTab');
		unmountTopicPicker = tabs ? mountModalTopicPicker(tabs) : undefined;

		// Google Tags
		document.dispatchEvent(
			new CustomEvent('graphic-data:modalWindowLoaded', {
				detail: { title, modal_id: modalId },
			})
		);
	}

	// Fetch modal data and populate content PREVIEW MODE vs FRONTEND MODE
	if (
		window.location.href.includes('post.php') ||
		window.location.href.includes('post-new.php')
	) {
		const modalData = modalObj;
		populateModalContent(modalData, resolvedChildObj, key);
	}

	// Fetch modal data and populate content FRONTEND MODE
	if (
		!window.location.href.includes('post.php') &&
		!window.location.href.includes('post-new.php')
	) {
		const protocol = window.location.protocol;
		const host = window.location.host;
		const fetchURL = protocol + '//' + host + `/wp-json/wp/v2/modal/${id}`;
		fetch(fetchURL)
			.then((response) => response.json())
			.then((data) => {
				const modalData = data; //.find(modal => modal.id === id);
				//('modal_data:', modal_data);
				populateModalContent(modalData, resolvedChildObj, key);
			})
			.catch((error) => console.error('Error fetching data:', error));
	}
	//dumpComputedCSS('.modal-dialog');
}

/**
 * Ensures at least one tab button is active inside the modal after tabs have been created or filtered.
 *
 * This function inspects the set of tab buttons rendered under `.nav-item button` and determines
 * whether any of them are currently active (contain the 'active' class and exist in the DOM).
 * If none are active, it activates the first available (previously inactive) tab using the
 * Bootstrap Tab API so that the modal displays content correctly.
 *
 * Behavior details:
 * - Collects all tab buttons within `.nav-item` elements.
 * - Separates buttons into `activeButtons` (buttons that currently have the 'active' class and exist)
 *   and `inactiveButtons` (buttons without the 'active' class).
 * - If no valid active button is present, shows the first inactive button by creating a
 *   bootstrap.Tab instance for it and calling `.show()`.
 *
 * Side effects:
 * - May change modal UI state by activating a tab (modifies element classes and visible tab pane).
 * - Uses Bootstrap's JavaScript Tab API (expects bootstrap.Tab to be available).
 *
 * Variables used / created:
 * - navButtons (NodeList): all buttons found via `document.querySelectorAll('.nav-item button')`.
 * - activeButtons (Array<HTMLButtonElement>): buttons that have 'active' and are present in DOM.
 * - inactiveButtons (Array<HTMLButtonElement>): buttons that do not have 'active'.
 * - anyActiveButton (boolean): result of checking whether any nav button had 'active' class during iteration.
 * - firstButton (HTMLButtonElement): the first button from `inactiveButtons` to activate when needed.
 *
 * Requirements / assumptions:
 * - The modal's tab markup uses `.nav-item button` for tab triggers (Bootstrap convention).
 * - The Bootstrap Tab class is available on the page (bootstrap.Tab).
 * - Buttons may have been added/removed before this function runs; the function checks existence by id.
 *
 * Accessibility / UX:
 * - Activating the first available tab prevents the modal from showing an empty content area.
 *
 * Example:
 * // After creating or filtering tabs, call:
 * initTabButtons();
 */
//After removing tabs that do not contain content or do not contain published figures, we show only the tabs that have content and make the first one active
export function initTabButtons() {
	// Select all buttons inside nav-item elements
	const navButtons = document.querySelectorAll('button.nav-link.tab-title'); //document.querySelectorAll('.nav-item button');

	const activeButtons = [];
	const inactiveButtons = [];

	// Check if any button is active (e.g., class 'active')
	Array.from(navButtons).forEach((button) => {
		const isActiveClass = button.classList.contains('active');

		if (!isActiveClass) {
			inactiveButtons.push(button);
		}

		if (isActiveClass) {
			const buttonExists = document.getElementById(button.id);
			//console.log('buttonExists', buttonExists);
			if (buttonExists) {
				activeButtons.push(button);
			}
		}
	});

	if (activeButtons.length === 0) {
		// Activate the first one via Bootstrap API
		if (inactiveButtons.length > 0) {
			const firstButton = inactiveButtons[0];
			const tabTrigger = new bootstrap.Tab(firstButton);
			tabTrigger.show(); // ✅ Properly displays inside modal
		}
	}
}

/**
 * Traps the focus within a specified modal element, ensuring that the user cannot tab out of it.
 *
 * This function ensures that accessibility keyboard navigation (specifically tabbing) is confined within the modal,
 * and if the user tries to tab past the last focusable element, focus will loop back to the first focusable element.
 * It also brings focus back to the modal if the user attempts to focus on an element outside of it.
 *
 * @param {HTMLElement} modalElement - The modal element within which focus should be trapped.
 * @return {Function} cleanup - A function that removes the event listeners and deactivates the focus trap.
 */
function trapFocus(modalElement) {
	function getFocusableElements() {
		return Array.from(
			modalElement.querySelectorAll(
				'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'
			)
		).filter(
			(el) => !el.hasAttribute('disabled') && el.offsetParent !== null
		);
	}

	function handleKeydown(e) {
		const focusableElements = getFocusableElements();
		const firstFocusableElement = focusableElements[0];
		const lastFocusableElement =
			focusableElements[focusableElements.length - 1];

		if (e.key === 'Tab' || e.keyCode === 9) {
			const activeElement =
				firstFocusableElement.ownerDocument.activeElement;
			if (e.shiftKey) {
				// shift + tab
				if (activeElement === firstFocusableElement) {
					lastFocusableElement.focus();
					e.preventDefault();
				}
			} else if (activeElement === lastFocusableElement) {
				// tab
				firstFocusableElement.focus();
				e.preventDefault();
			}
		}
	}

	function handleFocus(e) {
		if (!modalElement.contains(e.target)) {
			const focusableElements = getFocusableElements();
			if (focusableElements.length > 0) {
				focusableElements[0].focus();
			}
		}
	}

	document.addEventListener('keydown', handleKeydown);
	document.addEventListener('focus', handleFocus, true);

	const initialFocusableElement = getFocusableElements()[0];
	if (initialFocusableElement) {
		initialFocusableElement.focus();
	}

	return function cleanup() {
		document.removeEventListener('keydown', handleKeydown);
		document.removeEventListener('focus', handleFocus, true);
	};
}

/**
 * Fetches tab information from a WordPress REST API endpoint and renders it into the specified tab content element and container.
 * This function retrieves figure data associated with a specific tab label and ID, and then processes and displays the data using the `render_tab_info` function.
 *
 * @param {HTMLElement} tabContentElement   - The HTML element where the individual tab content will be rendered.
 * @param {HTMLElement} tabContentContainer - The container element that holds all tab contents.
 * @param {string}      tabLabel            - The label of the tab used to filter data. This parameter is currently unused
 * @param {string}      tabId               - The ID of the tab, used to filter the figure data from the fetched results. Is a number but type is string, type casted when used
 *
 *                                          Function Workflow:
 *                                          1. Constructs the API URL to fetch figure data using the current page's protocol and host.
 *                                          2. Makes a fetch request to the constructed URL to retrieve figure data in JSON format.
 *                                          3. Filters the retrieved data based on the provided `tab_id`, looking for figures that match this ID.
 *                                          4. If no figures match the `tab_id`, the function exits early without rendering any content.
 *                                          5. If matching figures are found:
 *                                          a. Iterates through the filtered figure data.
 *                                          b. Constructs an `info_obj` for each figure, containing URLs, text, image links, and captions.
 *                                          c. Calls the `render_tab_info` function to render each figure's information into the specified tab content element.
 *
 *                                          Error Handling:
 *                                          - If the fetch request fails, an error message is logged to the console.
 *
 *                                          Usage:
 *                                          Called at the end of the create_tabs function
 * @param {*}           modalId
 * @param {*}           buttonID
 * @param {*}           copyTabLinkButtonID
 * @param {*}           tabTitle
 */
function fetchTabInfo(
	tabContentElement,
	tabContentContainer,
	tabLabel,
	tabId,
	modalId,
	buttonID,
	copyTabLinkButtonID,
	tabTitle
) {
	const protocol = window.location.protocol;
	const host = window.location.host;
	const fetchURL =
		protocol +
		'//' +
		host +
		'/wp-json/wp/v2/figure?&per_page=24&order=asc&figure_modal=' +
		modalId +
		'&figure_tab=' +
		tabId;

	return fetch(fetchURL)
		.then((response) => response.json())
		.then(async (data) => {
			let allFigureData = data.filter(
				(figure) => Number(figure.figure_tab) === Number(tabId)
			);
			allFigureData = allFigureData.filter(
				(figure) =>
					Number(figure.figure_modal) === Number(modalId) &&
					String(figure.figure_published).toLowerCase() ===
						'published'
			);
			// //console.log('all_figure_data1', all_figure_data);

			// // Sort with the following priority:
			// // 1. figure_order (ascending; missing/invalid orders go last)
			// // 2. figure_title (alphabetically by first letter, for figures with the same order)
			// // 3. Maintain original order for figures with same order and title

			allFigureData.sort((a, b) => {
				// Convert order values to numbers (NaN-safe)
				const orderA = Number(a.figure_order);
				const orderB = Number(b.figure_order);

				const validA = !isNaN(orderA);
				const validB = !isNaN(orderB);

				// Step 1: sort by figure_order (missing/invalid orders go last)
				if (validA && validB && orderA !== orderB) {
					return orderA - orderB;
				}
				if (validA && !validB) {
					return -1;
				}
				if (!validA && validB) {
					return 1;
				}

				// Normalize title strings
				const titleA = (a.figure_title || '')
					.trim()
					.charAt(0)
					.toLowerCase();
				const titleB = (b.figure_title || '')
					.trim()
					.charAt(0)
					.toLowerCase();

				// Step 2: within the same order → sort alphabetically by first letter of title
				return titleA.localeCompare(titleB);
			});
			//console.log('all_figure_data2', all_figure_data);

			//filter: If # of figures contained in the buttonID is > 0 generally & the number of figures = published is > 0 in the buttonID, show the tab.
			let totalPublishedFigures = 0;
			for (let idx = 0; idx < allFigureData.length; idx++) {
				const figureData = allFigureData[idx];
				const figurePublished = figureData.figure_published;
				if (figurePublished === 'published') {
					totalPublishedFigures += 1;
				}
			}
			if (allFigureData.length > 0 && totalPublishedFigures > 0) {
				const element = document.getElementById(buttonID);
				if (element) {
					element.style.display = 'block';
				}

				// Container for links
				// const modalLinkContainer = document.createElement("div");
				// modalLinkContainer.style.display = "flex";
				// modalLinkContainer.style.justifyContent = "center";
				// modalLinkContainer.style.gap = "12px";
				// modalLinkContainer.style.marginBottom = "1rem";

				// const number_of_figures_text = document.createElement('span');
				// if (total_published_figures === 1) {
				//     number_of_figures_text.textContent = `${total_published_figures} Figure Below`;
				// } else {
				//     number_of_figures_text.textContent = `${total_published_figures} Figures Below`;

				// }
				// number_of_figures_text.style.color = 'rgba(68, 68, 68, 0.65)';
				// number_of_figures_text.style.marginLeft = '.2em';
				// number_of_figures_text.style.fontSize = "0.8em";
				// number_of_figures_text.style.color = "rgba(68, 68, 68, 0.55)";
				// modalLinkContainer.textContent = "";
				// modalLinkContainer.append(number_of_figures_text);
				// tabContentElement.append(modalLinkContainer);
			} else {
				const element = document.getElementById(buttonID);
				//const element2 = document.getElementById(copyTabLinkButtonID);
				if (element.style.display === 'none') {
					// //console.log('buttonID', buttonID);
					element.remove();
					//element2.remove();
				}
			}

			const results = await Promise.allSettled(
				allFigureData.map(async (figureData, idx) => {
					let externalAlt = '';
					let img = '';
					if (figureData.figure_path === 'External') {
						img = figureData.figure_external_url;
						externalAlt = figureData.figure_external_alt;
					} else {
						img = figureData.figure_image;
					}

					const infoObj = {
						figure_published: figureData.figure_published,
						postID: figureData.id,
						scienceLink:
							figureData.figure_science_info
								.figure_science_link_url,
						scienceText:
							figureData.figure_science_info
								.figure_science_link_text,
						dataLink:
							figureData.figure_data_info.figure_data_link_url,
						dataText:
							figureData.figure_data_info.figure_data_link_text,
						imageLink: img,
						code: figureData.figure_code,
						iframeCode: figureData.figure_iframe_code,
						externalAlt,
						shortCaption: figureData.figure_caption_short,
						longCaption: figureData.figure_caption_long,
						figureType: figureData.figure_path,
						figureTitle: figureData.figure_title,
						figure_title_alignment:
							figureData.figure_title_alignment,
						figure_title_bold: figureData.figure_title_bold,
						figure_title_large: figureData.figure_title_large,
						figureInternalUrlCheckbox:
							figureData.figure_internal_url_checkbox,
						figureInternalUrl: figureData.figure_internal_url,
						figure_interactive_arguments:
							figureData.figure_interactive_arguments,
						figure_interactive_args_rendered:
							figureData.figure_interactive_args_rendered,
					};
					const target = await renderTabInfo(
						tabContentElement,
						tabContentContainer,
						infoObj,
						idx,
						null,
						tabId,
						tabTitle,
						totalPublishedFigures,
						true
					);
					await renderInteractivePlots(
						tabContentElement,
						infoObj,
						null,
						target
					);
				})
			);
			for (const result of results) {
				if (result.status === 'rejected') {
					console.error(
						'Unable to render modal figure:',
						result.reason
					);
				}
			}
			if (tabContentElement.isConnected) {
				appendModalGoToTop(tabContentElement);
			}
		})
		.catch((error) => console.error('Error fetching data:', error));
}

//create tabs
/**
 * Creates and adds a new tab within modal window. Each tab is associated with specific content that is displayed when the tab is active.
 * The function also sets up event listeners for copying the tab link to the clipboard (modified permalink structure)
 *
 * @param {number} iter                  - The index of the tab being created. This determines the order of the tabs. From render_modal, when iterating through all tabs
 * @param {string} tabId                 - The unique identifier for the tab, generated from the `tab_label`. It is sanitized to replace spaces and special characters.
 * @param {string} tabLabel              - The label displayed on the tab, which the user clicks to activate the tab content.
 * @param {string} [title=""]            - An optional title used to construct the IDs and classes associated with the tab. It is sanitized similarly to `tab_id`.
 *
 *                                       Function Workflow:
 *                                       1. Sanitizes `tab_id` and `title` by replacing spaces and special characters with underscores to create valid HTML IDs.
 *                                       2. Constructs the target ID for the tab content and controls using the sanitized `title` and `tab_id`.
 *                                       3. Creates a new navigation item for the tab, including setting the necessary attributes for Bootstrap styling and functionality.
 *                                       4. Appends the new tab button to modal window
 *                                       5. Creates a corresponding tab content pane and sets its attributes for proper display and accessibility.
 *                                       6. Adds a "Copy Tab Link" button and link to the tab content that allows users to copy the tab's URL to the clipboard.
 *                                       7. Sets event listeners for the tab button and link/button to handle copying the URL to the clipboard when clicked.
 *                                       8. Updates the browser's hash in the URL to reflect the currently active tab when it is clicked based on what tab/figure is currently being displayed
 *                                       9. Calls the `fetch_tab_info` function to fetch and display data relevant to the newly created tab.
 *
 *                                       Error Handling:
 *                                       - The function handles potential errors during clipboard writing by providing user feedback through alerts.
 *
 *                                       Usage:
 *                                       Called within render_modal -- each modal has a certain amount of tabs, iterate through each tab and create/render tab info, fix tab permalink
 *
 * @param {*}      modalId
 * @param {*}      isFirstTabWithFigures
 */
function createTabs(
	iter,
	tabId,
	tabLabel,
	title = '',
	modalId,
	isFirstTabWithFigures
) {
	//tab_id = tab_label.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '_'); //instead of tab id, it should just be the index (figure_data)
	//title = title.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '_');
	title = slugify(title);
	tabId = iter;

	const tabTarget = `#${title}-${tabId}-pane`;
	const tabControls = `${title}-${tabId}-pane`;

	const myTab = document.getElementById('myTab');
	const navItem = document.createElement('li');
	navItem.classList.add('nav-item');
	navItem.setAttribute('role', 'presentation');

	const button = document.createElement('button');
	button.classList.add('nav-link');
	button.classList.add('tab-title');

	// if (iter === 1) {
	//     button.classList.add('active');
	//     button.setAttribute('aria-selected', 'true');
	// } else {
	//     button.setAttribute('aria-selected', 'false');
	// }

	if (isFirstTabWithFigures) {
		button.classList.add('active');
		button.setAttribute('aria-selected', 'true');
	} else {
		button.setAttribute('aria-selected', 'false');
	}

	button.id = `${title}-${tabId}`;
	//console.log(button.id);
	button.setAttribute('data-bs-toggle', 'tab');
	button.setAttribute('data-bs-target', tabTarget);
	button.setAttribute('type', 'button');
	button.setAttribute('role', 'tab');
	button.setAttribute('aria-controls', tabControls);
	button.textContent = tabLabel;

	if (
		window.location.href.includes('post.php') ||
		window.location.href.includes('post-new.php')
	) {
		button.style.display = 'block';
	} else {
		button.style.display = 'none'; //hide all tabs initially, will show only those that have published figures in fetch_tab_info
	}

	navItem.appendChild(button);
	myTab.appendChild(navItem);

	const tabContentContainer = document.getElementById('myTabContent');
	const tabContentElement = document.createElement('div');
	tabContentElement.classList.add('tab-pane', 'fade');

	// if (iter === 1) {
	//     tabContentElement.classList.add('show', 'active');
	// }
	if (isFirstTabWithFigures) {
		tabContentElement.classList.add('show', 'active');
	}

	tabContentElement.id = tabControls;
	tabContentElement.setAttribute('role', 'tabpanel');
	tabContentElement.setAttribute('aria-labelledby', `${title}-${tabId}`);
	tabContentElement.setAttribute('tabindex', '0');
	tabContentElement.style.textAlign = 'left';

	tabContentContainer.appendChild(tabContentElement);

	const linkbutton = document.createElement('button');
	linkbutton.id = `copytablinkbutton-${tabId}`;
	linkbutton.classList.add('btn', 'btn-primary');
	linkbutton.innerHTML = '<i class="fa-solid fa-copy"></i> Copy Tab Link';
	linkbutton.type = 'button';
	linkbutton.setAttribute('style', 'margin-bottom: 7px', 'margin-top: 7px');
	// linkbutton.style.marginLeft = "1%";
	linkbutton.style.marginTop = '7px';
	// tabContentElement.prepend(linkbutton);

	// if (iter === 1) {
	//     window.location.hash = `${title}/${tab_id}`;

	//     linkbutton.addEventListener("click", (e) => {
	//         e.preventDefault(); // Prevent the link from opening
	//         writeClipboardText(`${window.location.origin}${window.location.pathname}#${title}/${tab_id}`);
	//     });
	// }

	if (isFirstTabWithFigures) {
		window.location.hash = `${title}/${tabId}`;

		linkbutton.addEventListener('click', (e) => {
			e.preventDefault(); // Prevent the link from opening
			writeClipboardText(
				`${window.location.origin}${window.location.pathname}#${title}/${tabId}`
			);
		});
	}

	button.addEventListener('click', function () {
		window.location.hash = `${title}/${tabId}`;

		linkbutton.addEventListener('click', (e) => {
			e.preventDefault(); // Prevent the link from opening
			writeClipboardText(
				`${window.location.origin}${window.location.pathname}#${title}/${tabId}`
			);
		});
	});
	async function writeClipboardText(text) {
		try {
			await navigator.clipboard.writeText(text);
			// Intentional: tells the visitor why the action failed.
			// eslint-disable-next-line no-alert
			alert('Link copied to clipboard!');
		} catch (error) {
			console.error('Failed to copy: ', error);
			// Intentional: tells the visitor why the action failed.
			// eslint-disable-next-line no-alert
			alert('Failed to copy link. Please try again.');
		}
	}

	// Fetch tab info and render content is not in preview mode from admin side
	// if (!window.location.href.includes('post.php')) {
	//fetch_tab_info(tabContentElement, tabContentContainer, tab_label, tab_id, modal_id);
	try {
		(async () => {
			await fetchTabInfo(
				tabContentElement,
				tabContentContainer,
				tabLabel,
				tabId,
				modalId,
				button.id,
				linkbutton.id,
				title
			);
		})();
	} catch (error) {}

	//Google tags triggers
	try {
		document.dispatchEvent(
			new CustomEvent('graphic-data:modalTabLoaded', {
				detail: {
					tab_label: tabLabel,
					modal_id: modalId,
					tab_id: tabId,
				},
			})
		);

		document.dispatchEvent(
			new CustomEvent('graphic-data:setupModalMoreInfoLinkTracking', {
				detail: { modalID: modalId },
			})
		);

		document.dispatchEvent(
			new CustomEvent('graphic-data:setupModalImagesLinkTracking', {
				detail: { modalID: modalId },
			})
		);
	} catch (error) {}
}
