import { getModalTabOrder } from './tab-order.js';
import { mountModalTopicPicker } from './modal-topic-picker.js';
import { modalOpened, modalTabShown } from './modal-history.js';
import { editorTextToHtml } from '../../figures/js/editor-text.js';
import { destroyFigures } from '../../figures/js/figure-cleanup.js';
import { createLoadError } from '../../figures/js/load-error.js';
import { appendModalGoToTop, renderInteractivePlots, renderTabInfo } from '@graphic-data/figure-render';
import {  isMobile, modalTitleSlug, createAccordionItem, getSceneData, childObj as sharedChildObj } from '@graphic-data/scene-shared';

let unmountTopicPicker;

// The modal that was asked for last. What arrives for another one is left out.
let currentModal;

/** Leaves out what is still on its way for the modal, which was closed. */
export function stopRenderingModal() {
	currentModal = undefined;
}

/**
 * Draws the interactive part of a figure, unless its modal was closed in the meantime.
 *
 * @param {HTMLElement} pane     - The tab with the figure.
 * @param {Object}      info     - What is known of the figure.
 * @param {string}      targetId - ID of the element to draw in.
 */
async function renderInteractiveFigure(pane, info, targetId) {
	if (!pane.isConnected) {
		return;
	}
	await renderInteractivePlots(pane, info, null, targetId);
	if (!pane.isConnected) {
		destroyFigures(pane);
	}
}

/**
 * Fetches every figure of a modal, for all of its tabs.
 *
 * The REST API filters figures by modal but not by tab, so this is requested
 * once per modal and each tab picks out its own figures.
 *
 * @param {number|string} modal_id - ID of the modal.
 * @return {Promise<Object[]>} The modal's figures, oldest first.
 */
async function fetchModalFigures(modal_id) {
    const figures = [];
    let pages = 1;
    for (let page = 1; page <= pages; page++) {
        const response = await fetch(`${window.location.origin}/wp-json/wp/v2/figure?per_page=100&order=asc&figure_modal=${modal_id}&page=${page}`);
        if (!response.ok) {
            throw new Error(`Unable to load the figures of modal ${modal_id}: HTTP ${response.status}`);
        }
        pages = Number(response.headers.get('X-WP-TotalPages')) || 1;
        figures.push(...await response.json());
    }
    return figures;
}

/**
 * Renders a modal dialog for corresponding icon with data fetched from a WordPress REST API endpoint.
 * The modal displays a title, tagline, and two sections of content (more info and images)
 * using accordions, along with dynamic tab content based on the modal's data.
 *
 * @param {string} key       - The key used to access specific child data in the `childObj` object,
 *                           which contains modal configuration and content details.
 *
 *                           This function performs the following steps:
 *                           1. Constructs the URL to fetch modal data based on the `modal_id` associated with the provided `key`.
 *                           2. Fetches modal data from the WordPress REST API.
 *                           3. Updates the modal title and tagline based on the fetched data.
 *                           4. Generates two accordion sections:
 *                           - A "More Info" section containing a list of items linked to URLs.
 *                           - A "Media" section containing a list of image links.
 *                           5. Dynamically creates tabs based on the number of tabs specified in the modal data.
 *                           6. Adjusts layout and classes for mobile and desktop views.
 *                           7. Traps focus within the modal dialog to improve accessibility.
 *
 *                           Usage:
 *                           Called in add_modal and table_of_contents; those functions iterate through keys of childObj(which has all the icons in a scene )
 * @param          obj
 * @param          modal_obj
 */
export function renderModal(key, obj, modal_obj){
	const thisModal = {};
	currentModal = thisModal;

    // Inline modals can be nested inside the block editor's canvas iframe.
    const hostStyles = [];
    for (let frame = window.frameElement; frame; frame = frame.ownerDocument.defaultView.frameElement) {
        const host = frame.ownerDocument;
        hostStyles.push(host.defaultView.getComputedStyle(host.documentElement));
    }
    if (hostStyles.length > 0) {
        for (const property of [
            '--gd-modal-control-background',
            '--gd-modal-control-text',
            '--gd-desktop-modal-tab-padding-block',
            '--gd-desktop-modal-tab-padding-inline',
            '--gd-desktop-modal-tab-min-height',
            '--gd-desktop-modal-tab-row-width',
        ]) {
            const value = hostStyles.map(style => style.getPropertyValue(property).trim()).find(Boolean);
            document.documentElement.style.setProperty(property, value || '');
        }
    }

    // Use the passed-in obj for admin preview; fall back to the shared childObj on the front end.
    const resolvedChildObj = obj !== undefined ? obj : sharedChildObj;
    let id = resolvedChildObj[key]['modal_id'];
    modalOpened('content', modalTitleSlug(resolvedChildObj[key]['title'] ?? ''));
    //console.log("MODAL ID", id);

    // Clear the previous modal's edit links immediately, including pending lookups.
    const closeButton = document.getElementById('close');
    const modalHeader = closeButton?.parentElement || document.querySelector('#inline-modal .modal-header');
    const editRequest = {};
    if (modalHeader) {
        if (closeButton && modalHeader.graphicDataCloseMargin !== undefined) {
            closeButton.style.marginLeft = modalHeader.graphicDataCloseMargin;
        }
        modalHeader.graphicDataEditRequest = editRequest;
        modalHeader.querySelector('.graphic-data-modal-edit-links')?.remove();
    }
    const editConfigElement = document.getElementById('graphic-data-figure-edit-config');
    if (modalHeader && editConfigElement && id) {
        const addModalEditLink = async () => {
            try {
                const config = JSON.parse(editConfigElement.textContent);
                const url = new URL(config.url);
                url.searchParams.set('action', 'graphic_data_modal_edit_link');
                url.searchParams.set('nonce', config.nonce);
                url.searchParams.set('post_id', id);
                const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
                if (!response.ok) return;
                const result = await response.json();
                if (!result.success || !result.data?.url ||
                    modalHeader.graphicDataEditRequest !== editRequest) return;

                const editLink = document.createElement('a');
                editLink.className = 'graphic-data-edit-modal';
                editLink.href = result.data.url;
                editLink.target = config.linkTarget === '_top' ? '_top' : '_self';
                editLink.title = 'Edit Modal';
                editLink.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"
                        aria-hidden="true" focusable="false">
                        <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                    </svg>
                    <span>Edit Modal</span>
                `;
                editLink.style.cssText = 'display: inline-flex; align-items: center; gap: 4px; color: rgba(68, 68, 68, 0.85); text-decoration: none; font-size: 0.8em; white-space: nowrap;';

                const editLinks = document.createElement('div');
                editLinks.className = 'graphic-data-modal-edit-links';
                editLinks.style.cssText = 'display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px 12px; margin-left: auto; margin-right: 16px;';
                editLinks.append(editLink);
                if (result.data.figures_url) {
                    const figuresLink = editLink.cloneNode(true);
                    figuresLink.className = 'graphic-data-edit-all-figures';
                    figuresLink.href = result.data.figures_url;
                    figuresLink.title = 'Edit All Figures';
                    figuresLink.querySelector('span').textContent = 'Edit All Figures';
                    editLinks.append(figuresLink);
                }
                if (closeButton) {
                    modalHeader.graphicDataCloseMargin = closeButton.style.marginLeft;
                    closeButton.style.marginLeft = '0';
                }
                modalHeader.insertBefore(editLinks, closeButton);
            } catch (error) {
                console.error('Unable to check modal edit access:', error);
            }
        };
        void addModalEditLink();
    }

	/**
	 * Shows a message in the open modal, unless it was closed in the meantime.
	 * Blocks have a message of their own.
	 *
	 * @param {string}   message - What didn't load.
	 * @param {Function} retry   - Loads it again.
	 */
	function showModalError(message, retry) {
		if (currentModal !== thisModal || document.getElementById('inline-modal')) {
			return;
		}
		document.getElementById('myTabContent')?.append(
			createLoadError(document, message, () => currentModal === thisModal && retry())
		);
		const dialog = document.querySelector('#myModal > div');
		if (dialog) {
			releaseFocus?.();
			releaseFocus = trapFocus(dialog);
		}
	}

    //function for rendering the modal content after fetching data
    async function populateModalContent(modal_data, childObj, key) {
        // --- Title ---
        let title = childObj[key]['title'];  // or could be modal_data.title
        let modal_title = document.getElementById("modal-title");

        // PREVIEW MODE: if title is empty, set to "No Modal Title Set"
        if (window.location.href.includes('post.php')) {
            let title_test = document.getElementById("title").value;
            //console.log('title_test', title_test);
            if (title_test === '' || title_test === null || title_test === undefined) {
                modal_title.innerHTML = "No Modal Title Set";
                modal_title.style.fontWeight = "bold";
            } else {
                modal_title.innerHTML = title;
            }
        }
        // FRONTEND MODE: set title normally
        if (!window.location.href.includes('post.php') || !window.location.href.includes("post-new.php")) {
            modal_title.innerHTML = title;
        }
   

        // --- Tagline container ---
        const tagline_container = document.getElementById('tagline-container');
        const taglineHtml = editorTextToHtml(modal_data["modal_tagline"]);
        const mobileModal = isMobile();
        const showTagline = !mobileModal && taglineHtml !== '';

        tagline_container.hidden = !showTagline;
        tagline_container.innerHTML = showTagline ? taglineHtml : '';

        // --- Accordion container setup ---
        let accordion_container = document.getElementById('accordion-container');
        let acc = document.createElement("div");
        acc.classList.add("accordion");

        let modal_info_entries = modal_data["modal_info_entries"];
        let modal_photo_entries = modal_data["modal_photo_entries"];

        if (mobileModal) {
            accordion_container.setAttribute("class", "");
        } else {
            tagline_container.setAttribute("class", "");
            accordion_container.setAttribute("class", "");

            if (modal_info_entries != 0 || modal_photo_entries != 0) {
                tagline_container.classList.add("col-9");
                accordion_container.classList.add("col-3");
            } else {
                tagline_container.classList.add("col-12");
                accordion_container.classList.add("d-none");
            }
        }

        // --- Info Section ---
        if (modal_info_entries != 0) {
            let collapseListHTML = '<div><ul>';
            for (let i = 1; i < 7; i++) {
                let info_field = `modal_info${i}`;
                let info_text = `modal_info_text${i}`;
                let info_url = `modal_info_url${i}`;

                let modal_info_text = modal_data[info_field]?.[info_text] || '';
                let modal_info_url = modal_data[info_field]?.[info_url] || '';

                if (!modal_info_text && !modal_info_url) continue;
                if (typeof window.new_tab_by_default === "undefined") {
                    window.new_tab_by_default = false;
                }
		        if (true === getSceneData().newTabByDefault) {
                    collapseListHTML += `<li><a href="${modal_info_url}" target="_blank">${modal_info_text}</a></li>`;
                } else {
                    collapseListHTML += `<li><a href="${modal_info_url}">${modal_info_text}</a></li>`;
                }
            }
            collapseListHTML += '</ul></div>';

            let accordionItem1 = createAccordionItem(
                "accordion-item-1", 
                "accordion-header-1", 
                "accordion-collapse-1", 
                "More Info", 
                collapseListHTML
            );
            acc.appendChild(accordionItem1);
        }

        // --- Photo Section ---
        let modal_id = modal_data.id;
        let collapsePhotoHTML = '<div><ul>';

        if (modal_photo_entries != 0) {
            for (let i = 1; i < 7; i++) {
                let info_field = `modal_photo${i}`;
                let info_text = `modal_photo_text${i}`;
                let loc = `modal_photo_location${i}`;

                let urlField = modal_data[info_field]?.[loc] === "External" 
                    ? `modal_photo_url${i}` 
                    : `modal_photo_internal${i}`;

                let modal_info_text = modal_data[info_field]?.[info_text] || '';
                let modal_info_url = modal_data[info_field]?.[urlField] || '';

                if (!modal_info_text && !modal_info_url) continue;

                collapsePhotoHTML += `<li><a href="${modal_info_url}" target="_blank">${modal_info_text}</a></li>`;
            }

            collapsePhotoHTML += '</ul></div>';

            let accordionItem2 = createAccordionItem(
                "accordion-item-2",
                "accordion-header-2",
                "accordion-collapse-2",
                "Media",
                collapsePhotoHTML
            );
            acc.appendChild(accordionItem2);
        }

        // --- Tagline accordion for mobile ---
        if (mobileModal && taglineHtml) {
            let accordionItem3 = createAccordionItem(
                "accordion-item-3",
                "accordion-header-3",
                "accordion-collapse-3",
                "Tagline",
                taglineHtml
            );
            acc.prepend(accordionItem3);
        }

        // Append accordion
        accordion_container.appendChild(acc);

        // --- Tabs ---
        let num_tabs = Number(modal_data["modal_tab_number"]);
        let first_tab_with_figures_found = false;
        const tabOrder = getModalTabOrder(modal_data.modal_tab_order, num_tabs);
        // Shared by all tabs, so that the figures are requested only once.
        const modalFigures = tabOrder.length ? fetchModalFigures(modal_id) : Promise.resolve([]);
		// The preview in the modal's form shows its tabs without figures too.
		const isPreview = window.location.href.includes('post.php') || window.location.href.includes('post-new.php');
		try {
			if (!isPreview) {
				await modalFigures;
			}
		} catch (error) {
			console.error('Error fetching data:', error);
			showModalError('The figures could not be loaded.', () => {
				// The accordions are made again too.
				accordion_container.replaceChildren();
				return populateModalContent(modal_data, childObj, key);
			});
			return;
		}
        for (const i of tabOrder) {
            let tab_key = `modal_tab_title${i}`;
            let tab_title = modal_data[tab_key];
            //console.log('tab_title', tab_title);

            if ((window.location.href.includes('post.php') || window.location.href.includes("post-new.php")) && (tab_title === '' || tab_title === null || tab_title === undefined)) {
                tab_title = "No Tab Title Set";
            }

            if (!window.location.href.includes('post.php') && !window.location.href.includes("post-new.php")) {

                //Before we create tabs we are going to see which ones have figures and only create those.
                try {
                    const data = await modalFigures;
					if (currentModal !== thisModal) {
						return;
					}

                    let all_figure_data =
                        data.filter(
                            figure =>
                                Number(figure.figure_tab) === Number(i)
                        );

                    all_figure_data =
                        all_figure_data.filter(
                            figure =>
                                Number(figure.figure_modal) === Number(modal_id) &&
                                String(figure.figure_published).toLowerCase() === 'published'
                        );

                    console.log(
                        'all_figure_data1',
                        all_figure_data
                    );

                    let total_published_figures = 0;

                    for (
                        let idx = 0;
                        idx < all_figure_data.length;
                        idx++
                    ) {
                        const figure_data =
                            all_figure_data[idx];

                        const figure_published =
                            figure_data['figure_published'];

                        if (figure_published == "published") {
                            total_published_figures += 1;
                        }
                    }

                    console.log(
                        'total_published_figures',
                        total_published_figures
                    );

                    //Do not create the tab if the tab has no published figures
                    if (total_published_figures === 0) {
                        continue;
                    }

                    /*
                    * Only the first tab encountered with published
                    * figures receives true.
                    */
                    const is_first_tab_with_figures =
                        !first_tab_with_figures_found;

                    if (is_first_tab_with_figures) {
                        first_tab_with_figures_found = true;
                    }

                    console.log(
                        'is_first_tab_with_figures',
                        is_first_tab_with_figures
                    );

                    create_tabs(
                        i,
                        tab_key,
                        tab_title,
                        title,
                        modal_id,
                        is_first_tab_with_figures,
                        modalFigures
                    );

                    if (i === tabOrder[tabOrder.length - 1]) {
						/** @type {HTMLElement} */
                        let mdialog =
                            document.querySelector(
                                "#myModal > div"
                            );

                        releaseFocus?.();
                        releaseFocus = trapFocus(mdialog);
                    }

                } catch (error) {
                    console.error(
                        'Error fetching data:',
                        error
                    );
                }
            } else {
                /*
                * Only the first tab encountered with published
                * figures receives true.
                */
                const is_first_tab_with_figures = i === tabOrder[0];

                console.log('is_first_tab_with_figures', is_first_tab_with_figures);

                create_tabs(
                    i,
                    tab_key,
                    tab_title,
                    title,
                    modal_id,
                    is_first_tab_with_figures,
                    modalFigures
                );

                if (i === tabOrder[tabOrder.length - 1]) {
					/** @type {HTMLElement} */
                    let mdialog =
                        document.querySelector(
                            "#myModal > div"
                        );

                    releaseFocus?.();
                    releaseFocus = trapFocus(mdialog);
                }

            }
        }

        unmountTopicPicker?.();
        const tabs = document.getElementById('myTab');
        unmountTopicPicker = tabs ? mountModalTopicPicker(tabs) : undefined;

        // Google Tags
        document.dispatchEvent( new CustomEvent( 'graphic-data:modalWindowLoaded', {
            detail: { title, modal_id }
        } ) );
    }

    // Fetch modal data and populate content PREVIEW MODE vs FRONTEND MODE
    if (window.location.href.includes("post.php") || window.location.href.includes("post-new.php")) {
        let modal_data = modal_obj;
        populateModalContent(modal_data, resolvedChildObj, key);  
    } 

    // Fetch modal data and populate content FRONTEND MODE
    if (!window.location.href.includes("post.php") && !window.location.href.includes("post-new.php")) {
        const protocol = window.location.protocol;
        const host = window.location.host;
        const fetchURL  =  protocol + "//" + host  + `/wp-json/wp/v2/modal/${id}`;
		const loadModal = async () => {
			let modalData;
			try {
				const response = await fetch(fetchURL);
				if (!response.ok) {
					throw new Error(`Unable to load modal ${id}: HTTP ${response.status}`);
				}
				modalData = await response.json();
			} catch (error) {
				console.error('Error fetching data:', error);
				if (currentModal === thisModal) {
					document.getElementById('modal-title').innerHTML = resolvedChildObj[key].title;
				}
				showModalError('The content could not be loaded.', loadModal);
				return;
			}
			if (currentModal === thisModal) {
				await populateModalContent(modalData, resolvedChildObj, key);
			}
		};
		void loadModal();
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
	const navButtons = document.querySelectorAll('button.nav-link.tab-title');//document.querySelectorAll('.nav-item button');
	
    const activeButtons = [];
	const inactiveButtons = [];


    function moveActiveTabToEnd(e) {
        const target = e?.target;
        if (!(target instanceof Element)) return;
        
        const navItem = target.closest('.nav-item');
        const nav = target.closest('.nav-tabs');
        
        if (!navItem || !nav) return;
        nav.appendChild(navItem);
    }
    

	// Check if any button is active (e.g., class 'active')
	const anyActiveButton = Array.from(navButtons).some((button) => {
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

	if (activeButtons.length == 0) {
		// Activate the first one via Bootstrap API
		if (inactiveButtons.length > 0) {
			const firstButton = inactiveButtons[0];
			const tabTrigger = new bootstrap.Tab(firstButton);
			tabTrigger.show(); // ✅ Properly displays inside modal
		}
	}
}



// Stops the previous focus trap: each modal that opens sets a new one.
let releaseFocus;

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
			if (e.shiftKey) {
				// shift + tab
				if (document.activeElement === firstFocusableElement) {
					lastFocusableElement.focus();
					e.preventDefault();
				}
			} else {
				// tab
				if (document.activeElement === lastFocusableElement) {
					firstFocusableElement.focus();
					e.preventDefault();
				}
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
 * This function retrieves figure data associated with a specific tab label and ID, and then processes and displays the data using the `renderTabInfo` function.
 *
 * @param {HTMLElement} tabContentElement   - The HTML element where the individual tab content will be rendered.
 * @param {HTMLElement} tabContentContainer - The container element that holds all tab contents.
 * @param {string}      tab_label           - The label of the tab used to filter data. This parameter is currently unused
 * @param {string}      tab_id              - The ID of the tab, used to filter the figure data from the fetched results. Is a number but type is string, type casted when used
 *
 *                                          Function Workflow:
 *                                          1. Waits for the modal's figures, which all of its tabs share.
 *                                          2. Leaves that list unchanged, since the other tabs use it too.
 *                                          3. Filters a copy of it based on the provided `tab_id`, looking for figures that match this ID.
 *                                          4. If no figures match the `tab_id`, the function exits early without rendering any content.
 *                                          5. If matching figures are found:
 *                                          a. Iterates through the filtered figure data.
 *                                          b. Constructs an `info_obj` for each figure, containing URLs, text, image links, and captions.
 *                                          c. Calls the `renderTabInfo` function to render each figure's information into the specified tab content element.
 *
 *                                          Error Handling:
 *                                          - If the fetch request fails, an error message is logged to the console.
 *
 *                                          Usage:
 *                                          Called at the end of the create_tabs function
 * @param               modal_id
 * @param               buttonID
 * @param {Promise<Object[]>} modalFigures - The modal's figures, from fetchModalFigures().
 */
 function fetch_tab_info(tabContentElement, tabContentContainer, tab_label, tab_id, modal_id, buttonID, copyTabLinkButtonID, tab_title, modalFigures){
    
    return modalFigures
        .then(async (data) => {
			if (!tabContentElement.isConnected) {
				return;
			}

            let all_figure_data = data.filter(figure => Number(figure.figure_tab) === Number(tab_id));
            all_figure_data = all_figure_data.filter(figure => Number(figure.figure_modal) === Number(modal_id) && String(figure.figure_published).toLowerCase() === 'published');
            // //console.log('all_figure_data1', all_figure_data);

            // // Sort with the following priority:
            // // 1. figure_order (ascending; missing/invalid orders go last)
            // // 2. figure_title (alphabetically by first letter, for figures with the same order)
            // // 3. Maintain original order for figures with same order and title

            all_figure_data.sort((a, b) => {
                // Convert order values to numbers (NaN-safe)
                const orderA = Number(a.figure_order);
                const orderB = Number(b.figure_order);

                const validA = !isNaN(orderA);
                const validB = !isNaN(orderB);

                // Normalize title strings
                const titleA = (a.figure_title || '').trim().charAt(0).toLowerCase();
                const titleB = (b.figure_title || '').trim().charAt(0).toLowerCase();

                // Step 1: sort by figure_order (missing/invalid orders go last)
                if (validA && validB && orderA !== orderB) {
                    return orderA - orderB;
                }
                if (validA && !validB) return -1;
                if (!validA && validB) return 1;

                // Step 2: within the same order → sort alphabetically by first letter of title
                return titleA.localeCompare(titleB);
            });
            //console.log('all_figure_data2', all_figure_data);

            //filter: If # of figures contained in the buttonID is > 0 generally & the number of figures = published is > 0 in the buttonID, show the tab.
            let total_published_figures = 0;
            for (let idx = 0; idx < all_figure_data.length; idx++) {
                const figure_data = all_figure_data[idx];
                const figure_published = figure_data['figure_published'];
                if (figure_published == "published") {
                    total_published_figures += 1;
                }
            }
            if (all_figure_data.length > 0 && total_published_figures > 0) {
                const element = document.getElementById(buttonID);
                if (element) {
                    element.style.display = "block";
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
                if (element.style.display == "none") {
                    // //console.log('buttonID', buttonID);
                    element.remove();
                    //element2.remove();
                }
            }

            const results = await Promise.allSettled(all_figure_data.map(async (figure_data, idx) => {
                let external_alt = '';
                let img = '';
                if (figure_data['figure_path'] === 'External') {
                    img = figure_data['figure_external_url'];
                    external_alt = figure_data['figure_external_alt'];
                } else {
                    img = figure_data['figure_image'];
                }

                const info_obj = {
                    figure_published: figure_data['figure_published'],
                    postID: figure_data.id,
                    scienceLink: figure_data["figure_science_info"]["figure_science_link_url"],
                    scienceText: figure_data["figure_science_info"]["figure_science_link_text"],
                    dataLink: figure_data["figure_data_info"]["figure_data_link_url"],
                    dataText: figure_data["figure_data_info"]["figure_data_link_text"],
                    imageLink: img,
                    code: figure_data["figure_code"],
                    iframeCode: figure_data["figure_iframe_code"],
                    externalAlt: external_alt,
                    shortCaption: figure_data["figure_caption_short"],
                    longCaption: figure_data["figure_caption_long"],
                    figureType: figure_data["figure_path"],
                    figureTitle: figure_data["figure_title"],
                    figure_title_alignment: figure_data.figure_title_alignment,
                    figure_title_bold: figure_data.figure_title_bold,
                    figure_title_large: figure_data.figure_title_large,
                    figureInternalUrlCheckbox: figure_data["figure_internal_url_checkbox"],
                    figureInternalUrl: figure_data["figure_internal_url"],
                    figure_interactive_arguments: figure_data["figure_interactive_arguments"],
                    figure_interactive_args_rendered: figure_data["figure_interactive_args_rendered"],
                };
                const target = await renderTabInfo(tabContentElement, tabContentContainer, info_obj, idx, null, tab_id, tab_title, total_published_figures, true);
                await renderInteractiveFigure(tabContentElement, info_obj, target);
            }));
            for (const result of results) {
                if (result.status === 'rejected') console.error('Unable to render modal figure:', result.reason);
            }
            if (tabContentElement.isConnected) appendModalGoToTop(tabContentElement);
        })
        .catch(error => console.error('Error fetching data:', error));
}

//create tabs
/**
 * Creates and adds a new tab within modal window. Each tab is associated with specific content that is displayed when the tab is active.
 * The function also sets up event listeners for copying the tab link to the clipboard (modified permalink structure)
 *
 * @param {number} iter       - The index of the tab being created. This determines the order of the tabs. From renderModal, when iterating through all tabs
 * @param {string} tab_id     - The unique identifier for the tab, generated from the `tab_label`. It is sanitized to replace spaces and special characters.
 * @param {string} tab_label  - The label displayed on the tab, which the user clicks to activate the tab content.
 * @param {string} [title=""] - An optional title used to construct the IDs and classes associated with the tab. It is sanitized similarly to `tab_id`.
 *
 *                            Function Workflow:
 *                            1. Sanitizes `tab_id` and `title` by replacing spaces and special characters with underscores to create valid HTML IDs.
 *                            2. Constructs the target ID for the tab content and controls using the sanitized `title` and `tab_id`.
 *                            3. Creates a new navigation item for the tab, including setting the necessary attributes for Bootstrap styling and functionality.
 *                            4. Appends the new tab button to modal window
 *                            5. Creates a corresponding tab content pane and sets its attributes for proper display and accessibility.
 *                            6. Adds a "Copy Tab Link" button and link to the tab content that allows users to copy the tab's URL to the clipboard.
 *                            7. Sets event listeners for the tab button and link/button to handle copying the URL to the clipboard when clicked.
 *                            8. Updates the hash in the page's address (modal-history.js) to reflect the currently active tab when it is clicked based on what tab/figure is currently being displayed
 *                            9. Calls the `fetch_tab_info` function to fetch and display data relevant to the newly created tab.
 *
 *                            Error Handling:
 *                            - The function handles potential errors during clipboard writing by providing user feedback through alerts.
 *
 *                            Usage:
 *                            Called within renderModal -- each modal has a certain amount of tabs, iterate through each tab and create/render tab info, fix tab permalink
 *
 * @param          modal_id
 * @param          is_first_tab_with_figures
 * @param {Promise<Object[]>} modalFigures - The modal's figures, from fetchModalFigures().
 */
function create_tabs(iter, tab_id, tab_label, title = "", modal_id, is_first_tab_with_figures, modalFigures) {

    //tab_id = tab_label.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '_'); //instead of tab id, it should just be the index (figure_data)
    //title = title.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '_');
    title = modalTitleSlug(title);
    tab_id = iter;

    let tab_target = `#${title}-${tab_id}-pane`;
    let tab_controls = `${title}-${tab_id}-pane`;

    let myTab = document.getElementById('myTab');
    let navItem = document.createElement("li");
    navItem.classList.add("nav-item");
    navItem.setAttribute("role", "presentation");
    
    const button = document.createElement('button');
    button.classList.add('nav-link');
    button.classList.add('tab-title');

    // if (iter === 1) {
    //     button.classList.add('active');
    //     button.setAttribute('aria-selected', 'true');
    // } else {
    //     button.setAttribute('aria-selected', 'false');
    // }

    if (is_first_tab_with_figures) {
        button.classList.add('active');
        button.setAttribute('aria-selected', 'true');
    } else {
        button.setAttribute('aria-selected', 'false');
    }

    button.id = `${title}-${tab_id}`;
    //console.log(button.id);
    button.setAttribute('data-bs-toggle', 'tab');
    button.setAttribute('data-bs-target', tab_target);
    button.setAttribute('type', 'button');
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', tab_controls);
    button.textContent = tab_label;

    if (window.location.href.includes('post.php') || window.location.href.includes("post-new.php")) {
        button.style.display = "block";
    } else {
        button.style.display = "none";   //hide all tabs initially, will show only those that have published figures in fetch_tab_info
    }

    navItem.appendChild(button);
    myTab.appendChild(navItem);

    let tabContentContainer = document.getElementById("myTabContent");
    const tabContentElement = document.createElement('div');
    tabContentElement.classList.add('tab-pane', 'fade');


    // if (iter === 1) {
    //     tabContentElement.classList.add('show', 'active');
    // }
    if (is_first_tab_with_figures) {
        tabContentElement.classList.add('show', 'active');
    }
    
    tabContentElement.id = tab_controls;
    tabContentElement.setAttribute('role', 'tabpanel');
    tabContentElement.setAttribute('aria-labelledby', `${title}-${tab_id}`);
    tabContentElement.setAttribute('tabindex', '0');
    tabContentElement.style.textAlign = "left";

    tabContentContainer.appendChild(tabContentElement);
    
    let linkbutton = document.createElement("button");
    linkbutton.id = `copytablinkbutton-${tab_id}`;
    linkbutton.classList.add("btn", "btn-primary");
    linkbutton.innerHTML = '<i class="fa-solid fa-copy"></i> Copy Tab Link';
    linkbutton.type = "button"; 
    linkbutton.setAttribute('style', 'margin-bottom: 7px', 'margin-top: 7px');
    // linkbutton.style.marginLeft = "1%";
    linkbutton.style.marginTop = "7px";
    // tabContentElement.prepend(linkbutton);


    // if (iter === 1) {
    //     window.location.hash = `${title}/${tab_id}`; 
    
    //     linkbutton.addEventListener("click", (e) => {
    //         e.preventDefault(); // Prevent the link from opening
    //         writeClipboardText(`${window.location.origin}${window.location.pathname}#${title}/${tab_id}`);
    //     });
    // }

    if (is_first_tab_with_figures) {
        modalTabShown(`${title}/${tab_id}`);
    
        linkbutton.addEventListener("click", (e) => {
            e.preventDefault(); // Prevent the link from opening
            writeClipboardText(`${window.location.origin}${window.location.pathname}#${title}/${tab_id}`);
        });
    }

    button.addEventListener('click', function() {
        modalTabShown(`${title}/${tab_id}`);
       
        linkbutton.addEventListener("click", (e) => {
            e.preventDefault(); // Prevent the link from opening
            writeClipboardText(`${window.location.origin}${window.location.pathname}#${title}/${tab_id}`);
        });      
        
    });
    async function writeClipboardText(text) {
        try {
            await navigator.clipboard.writeText(text);
            alert('Link copied to clipboard!');
        } catch (error) {
            console.error('Failed to copy: ', error);
            alert('Failed to copy link. Please try again.');
        }
    }

    // Fetch tab info and render content is not in preview mode from admin side
    // if (!window.location.href.includes('post.php')) {
        //fetch_tab_info(tabContentElement, tabContentContainer, tab_label, tab_id, modal_id);
    try {
        (async () => {
            await fetch_tab_info(tabContentElement, tabContentContainer, tab_label, tab_id, modal_id, button.id, linkbutton.id, title, modalFigures);
        })();
    } catch (error) {
    }


    //Google tags triggers
    try {
        document.dispatchEvent( new CustomEvent( 'graphic-data:modalTabLoaded', {
            detail: { tab_label, modal_id, tab_id }
        } ) );

        document.dispatchEvent( new CustomEvent( 'graphic-data:setupModalMoreInfoLinkTracking', {
            detail: { modalID }
        } ) );

        document.dispatchEvent( new CustomEvent( 'graphic-data:setupModalImagesLinkTracking', {
            detail: { modalID }
        } ) );
    } catch (error) {
    }
    
    

}

// Existing block iframes still import this name until the blocks are rebuilt.
export { renderModal as render_modal };
