import {
	childObj,
	setChildObj,
	sortedChildObjs,
	setSortedChildObjs,
	sectionObj,
	setSectionObj,
	visibleModals,
	setVisibleModals,
	sceneData,
	setSceneData,
	getSceneData,
	deviceDetector,
	isMobile,
	isTouchscreen,
	slugify,
	debounce,
	hexToRgba,
	getMobileLayer,
	removeOuterDiv,
	createAccordionItem,
} from '@graphic-data/scene-shared';
import { renderModal } from '@graphic-data/modal-render';

const graphicDataSceneData = getSceneData();

const isAdminEditor =
	window.location.href.includes('post.php') ||
	window.location.href.includes('post-new.php') ||
	window.location.href.includes('edit.php');

/**
 * Initializes the application by loading instance details, setting up the scene location,
 * defining instance-specific settings, and rendering the SVG element.
 *
 * This asynchronous function serves as the driver for the script. It performs the following tasks:
 * 1. Fetches instance details by calling `load_instance_details()` and stores the data in a global variable.
 * 2. Determines the scene location by calling `make_title()` (which also makes the title, other scene elements) and stores the result in `sceneLoc`, which is also a global variable.
 * 3. Finds the instance object corresponding to the scene location and assigns it to `thisInstance`.
 * 4. Extracts the hover colors for the instance and assigns them to a global variable `colors`.
 * 5. Calls `loadSVG(url, "svg1")` to load and render an SVG based on the provided URL.
 *
 * If any errors occur during these steps, they are caught and logged to the console.
 *
 * @async
 * @function init
 *
 * @throws {Error} - If fetching instance details, determining the scene location, or loading the SVG fails, an error is caught and logged.
 *
 * Usage: right below; this is essentially the driver function for the entire file, as it pretty much calls every other function inside here.
 */
export async function init() {
	try {
		await makeTitle();
		const url = graphicDataSceneData.svgUrl;
		// console.log('url', url);
		await loadSVG(url, 'svg1');
	} catch (error) {
		if (!isAdminEditor) {
			console.error('Error:', error);
		}
	}
}

/**
 * Creates and renders the scene title, tagline, more information/photo dropdowns after scene API call. Called asynchronously within init function
 * @return {Promise<string>} `String` - Numerical location of the scene (which instance its found in) but still a string, returned so scene location can be used within init
 * @throws {Error} - Throws an error if the network response is not OK or if the SVG cannot be fetched or parsed.
 *  @throws {Error} - Throws an error if scene data not found or error fetching data
 */
export async function makeTitle() {
	// On admin preview, admin-preview-buttons.js has set window.graphicDataSceneData.titleArr
	// by the time this runs. Re-sync the module-scoped reference.
	if (
		window.location.href.includes('post.php') &&
		window.graphicDataSceneData?.titleArr
	) {
		graphicDataSceneData.titleArr = window.graphicDataSceneData.titleArr;
	}
	try {
		setSceneData(graphicDataSceneData.titleArr);
		console.log('scene_data.scene_tagline', sceneData.scene_tagline);
		sceneData.scene_tagline = sceneData.scene_tagline.replace(
			/\r\n\r\n/g,
			'<p style="margin-top: 15px;">'
		);
		const title = sceneData.post_title;

		const titleDom = document.getElementById('title-container');
		const titleh1 = document.createElement('h1');
		titleh1.innerHTML = title;
		titleDom.appendChild(titleh1);

		if (isMobile()) {
			titleh1.setAttribute(
				'style',
				'margin-top: 16px; justify-content: center;; align-content: center; display: flex;'
			);
		} else {
		}

		const accgroup = document.createElement('div');

		accgroup.classList.add('accordion');

		if (Number(sceneData.scene_info_entries) !== 0) {
			const acc = makeSceneElements(
				'scene_info',
				'scene_info_text',
				'scene_info_url',
				sceneData,
				'more-info',
				'More Info'
			);
			accgroup.appendChild(acc);
		}
		if (Number(sceneData.scene_photo_entries) !== 0) {
			const acc1 = makeSceneElements(
				'scene_photo',
				'scene_photo_text',
				'scene_photo_url',
				sceneData,
				'images',
				'Media'
			);
			accgroup.appendChild(acc1);
		}

		const row = document.createElement('div');
		row.classList.add('row');

		if (isMobile()) {
			row.classList.add('justify-content-center');
		}

		const col1 = document.createElement('div');
		col1.appendChild(accgroup);

		const col2 = document.createElement('div');

		if (!isMobile()) {
			col1.classList.add('col-md-2');
			col2.classList.add('col-md-10');

			function adjustTitleContainerMargin() {
				if (window.innerWidth < 512) {
					document.querySelector(
						'#title-container'
					).style.marginLeft = '0%';
				}
			}
			adjustTitleContainerMargin();
			window.addEventListener('resize', adjustTitleContainerMargin);
		} else {
			col1.classList.add('col-md-2');
			col2.classList.add('col-md-10');
		}

		if (isMobile()) {
			col1.setAttribute('style', 'max-width: 85%;');
			col2.setAttribute(
				'style',
				'padding-top: 5%; align-content: center;'
			);
		}

		const titleTagline = document.createElement('p');
		titleTagline.innerHTML = sceneData.scene_tagline;
		if (isMobile()) {
			const item = createAccordionItem(
				'taglineAccId',
				'taglineHeaderId',
				'taglineCollapseId',
				'Tagline',
				sceneData.scene_tagline
			);
			accgroup.prepend(item);
		} else {
			col2.appendChild(titleTagline);
		}
		row.appendChild(col2);
		row.appendChild(col1);

		titleDom.append(row);

		let instanceOverviewScene = sceneData.instance_overview_scene;
		if (
			instanceOverviewScene === null ||
			instanceOverviewScene === undefined
		) {
			instanceOverviewScene = 'None';
		}
		// Google Tags

		const sceneID = graphicDataSceneData.postId ?? sceneData.post_id ?? '';
		document.dispatchEvent(
			new CustomEvent('graphic-data:sceneLoaded', {
				detail: {
					title,
					sceneID,
					instance_overview_scene: instanceOverviewScene,
				},
			})
		);
		document.dispatchEvent(
			new CustomEvent('graphic-data:setupSceneMoreInfoLinkTracking', {
				detail: { title, sceneID },
			})
		);
		document.dispatchEvent(
			new CustomEvent('graphic-data:setupSceneImagesLinkTracking', {
				detail: { title, sceneID },
			})
		);

		return sceneData;
	} catch (error) {
		if (!window.location.href.includes('post.php')) {
			console.error(
				'If this fires you really screwed something up',
				error
			);
		}
	}
}

//helper function for creating mobile grid for loadSVG:
/**
 * Creates a mobile grid layout for displaying icons in an SVG element.
 *
 * This function removes the outer container (using `remove_outer_div`), clones icons from an SVG element,
 * and organizes them into a responsive grid based on the screen's width and height. It adjusts the layout
 * when the window is resized, dynamically setting the number of columns and rows.
 *
 * @param {SVGElement}  svgElement  - The main SVG element that contains the icons to be displayed.
 * @param {Array}       iconsArr    - An array of icon objects containing the icon IDs and their metadata.
 * @param {HTMLElement} mobileIcons - A DOM element containing specific mobile versions of icons, if available.
 *
 * @return {void}
 */

export function mobileHelper(svgElement, iconsArr, mobileIcons) {
	// Clear any existing mobile layout DOM container

	if (!window.location.href.includes('post.php')) {
		removeOuterDiv();
	}

	// Grab the <defs> section of the SVG (symbol definitions, gradients, etc.)
	const defs = svgElement.firstElementChild;
	const sceneTocStyle = sceneData.scene_toc_style;

	function groupIconsBySection(icons) {
		const grouped = {};
		const sectionOrderMap = {};
		icons.forEach((iconId) => {
			if (
				graphicDataSceneData.sceneSameHoverColorSections !== 'yes' &&
				childObj[iconId] !== 'None'
			) {
				const sectionNum = childObj[iconId].section_name;
				const modalIconOrder = childObj[iconId].modal_icon_order;
				const modalTitle = childObj[iconId].title;
				const thisSceneSection = `scene_section${sectionNum}`;
				const thisSceneSectionTitle = `scene_section_title${sectionNum}`;
				const thisColor = `scene_section_hover_color${sectionNum}`;
				const textColor = `scene_section_hover_text_color${sectionNum}`;
				const hoverColor = sceneData[thisSceneSection][thisColor];
				const sectionTitle =
					sceneData[thisSceneSection][thisSceneSectionTitle];
				const hoverTextColor = sceneData[thisSceneSection][textColor];
				const groupTitle = sectionTitle || 'Other';

				// Track section_num for sorting later
				sectionOrderMap[groupTitle] = parseInt(sectionNum);

				if (!grouped[groupTitle]) {
					grouped[groupTitle] = {
						sectionNum: parseInt(sectionNum),
						sectionColor: hoverColor,
						textColor: hoverTextColor,
						modal_titles: [],
						modal_orders: [],
						iconIds: [],
					};
				}
				grouped[groupTitle].iconIds.push(iconId);
				grouped[groupTitle].modal_titles.push(modalTitle);
				grouped[groupTitle].modal_orders.push(modalIconOrder);
			}
			if (graphicDataSceneData.sceneSameHoverColorSections === 'yes') {
				const sectionNum = childObj[iconId].section_name;
				const modalIconOrder = childObj[iconId].modal_icon_order;
				const modalTitle = childObj[iconId].title;
				const thisSceneSection = `scene_section${sectionNum}`;
				const thisSceneSectionTitle = `scene_section_title${sectionNum}`;
				const hoverColor = graphicDataSceneData.sceneDefaultHoverColor;
				const sectionTitle =
					sceneData[thisSceneSection][thisSceneSectionTitle];
				const hoverTextColor =
					graphicDataSceneData.sceneDefaultHoverTextColor;
				const groupTitle = sectionTitle || 'Other';

				// Track section_num for sorting later
				sectionOrderMap[groupTitle] = parseInt(sectionNum);

				if (!grouped[groupTitle]) {
					grouped[groupTitle] = {
						sectionNum: parseInt(sectionNum),
						sectionColor: hoverColor,
						textColor: hoverTextColor,
						modal_titles: [],
						modal_orders: [],
						iconIds: [],
					};
				}
				grouped[groupTitle].iconIds.push(iconId);
				grouped[groupTitle].modal_titles.push(modalTitle);
				grouped[groupTitle].modal_orders.push(modalIconOrder);
			}
		});

		// Sort group titles by section_num
		const sortedGroupTitles = Object.entries(sectionOrderMap)
			.sort((a, b) => a[1] - b[1]) // sort by section_num
			.map((entry) => entry[0]); // get groupTitle

		// Rebuild grouped and hoverColors in sorted order
		const groupedSorted = {};

		sortedGroupTitles.forEach((groupTitle) => {
			const group = grouped[groupTitle];

			// Combine icon data into sortable array
			const combined = group.iconIds.map((iconId, i) => ({
				iconId,
				order: group.modal_orders[i] ?? 9999, // fallback for undefined/null
				title: group.modal_titles[i] ?? '',
			}));

			// Sort: first by modal_icon_order (numerically), then by title (alphabetically)
			combined.sort((a, b) => {
				const orderA = parseInt(a.order, 10);
				const orderB = parseInt(b.order, 10);
				if (orderA === orderB) {
					return a.title.localeCompare(b.title);
				}
				return orderA - orderB;
			});

			// Overwrite iconIds with sorted version
			group.iconIds = combined.map((item) => item.iconId);

			// Clean up: no need to keep modal_titles/modal_orders unless needed later
			delete group.modal_titles;
			delete group.modal_orders;

			groupedSorted[groupTitle] = group;
		});

		return groupedSorted;
	}

	function getSortedIconsArr(icons) {
		const sortable = icons.map((iconId) => {
			return {
				iconId,
				modal_icon_order:
					parseFloat(childObj[iconId]?.modal_icon_order) || 0,
				modal_title: childObj[iconId]?.title || '',
			};
		});

		sortable.sort((a, b) => {
			if (a.modal_icon_order !== b.modal_icon_order) {
				return a.modal_icon_order - b.modal_icon_order;
			}
			return a.modal_title.localeCompare(b.modal_title);
		});

		const sortedIconArr = sortable.map((item) => item.iconId);
		return sortedIconArr;
	}

	async function buildAccordionLayout(groupedIcons, numCols, numRows) {
		const outerCont = document.querySelector('body > div.container-fluid');
		outerCont.innerHTML = '';

		console.log('groupedIcons', groupedIcons);

		Object.entries(groupedIcons).forEach(
			([sectionTitle, sectionData], groupIndex) => {
				const { sectionNum, sectionColor, textColor, iconIds } =
					sectionData;

				let renderedIcons = 0;

				const accordionWrapper = document.createElement('div');
				accordionWrapper.classList.add('accordion-group');

				const header = document.createElement('div');
				header.classList.add('accordion-header');
				header.textContent = sectionTitle;
				header.style.cursor = 'pointer';
				header.style.padding = '12px';
				header.style.marginRight = '7px';
				header.style.marginLeft = '7px';
				header.style.backgroundColor = sectionColor;
				header.style.fontWeight = 'bold';
				header.style.color = textColor;
				//header.style.border = "1px solid #ccc";
				header.style.borderRadius = '10px';
				header.style.marginBottom = '16px';
				header.style.textAlign = 'center';
				header.innerHTML = `${sectionTitle} <i class="fas fa-chevron-down" style="float: right; padding-right: 12px; padding-top: 5px;"></i>`;
				header.setAttribute(
					'data-target',
					`accordion-body-${groupIndex}`
				);

				accordionWrapper.appendChild(header);

				const body = document.createElement('div');
				body.classList.add('accordion-body');
				body.setAttribute('id', `accordion-body-${groupIndex}`);
				body.style.display = 'none';
				//body.style.padding = "10px";
				body.style.border = '';

				let idx = 0; // Index of current icon in iconsArr
				// Create the grid rows
				for (let i = 0; i < numRows; i++) {
					const rowCont = document.createElement('div');
					rowCont.classList.add(
						'row',
						'flex-wrap',
						'justify-content-center'
					);
					rowCont.setAttribute('id', `row-${i}`);

					// Create the columns in each row
					for (let j = 0; j < numCols; j++) {
						if (idx < iconIds.length) {
							// Create a Bootstrap column container for each icon
							const cont = document.createElement('div');
							cont.classList.add('col-4');
							// Equal space above and below the tile's content: size the tile to its
							// content (the theme's fixed .col-4 height leaves a gap at the bottom)
							// and centre the content when a taller neighbour stretches the tile.
							cont.style.paddingBottom = '10px';
							cont.style.paddingTop = '10px';
							cont.style.height = 'auto';
							cont.style.justifyContent = 'center';
							cont.style.paddingLeft = '5px';
							cont.style.paddingRight = '5px';
							cont.style.fontWeight = 'bold';
							cont.style.border = '1px solid #000';
							cont.style.background =
								graphicDataSceneData.instanceColorSettings.instance_mobile_tile_background_color;
							cont.style.color =
								graphicDataSceneData.instanceColorSettings.instance_mobile_tile_text_color;
							cont.style.overflow = 'hidden';

							// Identify the current icon ID
							const currIcon = iconIds[idx];
							const currIconSlugified = slugify(currIcon);
							console.log('currIconSlugified', currIconSlugified);
							let key;

							if (
								childObj[currIcon] &&
								String(childObj[currIcon].section_name) ===
									String(sectionNum)
							) {
								// If there is no mobile layer, use the default icon layer
								if (!hasMobileLayer(mobileIcons, currIcon)) {
									key = svgElement
										.querySelector(`#${currIcon}`)
										.cloneNode(true);
								} else {
									// Try to get the mobile-specific version of the icon
									const currIconMobile = currIcon + '-mobile';
									const mobileLayerElement = getMobileLayer(
										mobileIcons,
										currIconMobile
									);

									if (mobileLayerElement) {
										key =
											mobileLayerElement.cloneNode(true);
									} else {
										console.warn(
											`Mobile layer for ${currIcon} expected but not found. Using default.`
										);
										key = svgElement
											.querySelector(`#${currIcon}`)
											.cloneNode(true);
									}
								}

								if (!key) {
									console.error(
										`Could not find SVG element for icon: ${currIcon}`
									);
									continue; // Skip rendering if the icon couldn't be found
								}
								// Set a unique ID for the container
								cont.setAttribute(
									'id',
									`${currIcon}-container`
								);

								if (isMobile()) {
									cont.setAttribute(
										'id',
										`${currIconSlugified}-container`
									);
								}

								// Create a blank SVG container
								// Add shared <defs> and icon content to the new SVG
								//The original child object are the original icon names, but the slugified version is used for the container ID and the <svg> ID. This ensures that the IDs are valid and consistent.
								const svgClone = document.createElementNS(
									'http://www.w3.org/2000/svg',
									'svg'
								);
								svgClone.setAttribute(
									'xmlns',
									'http://www.w3.org/2000/svg'
								);
								svgClone.setAttribute(
									'xmlns:xlink',
									'http://www.w3.org/1999/xlink'
								);
								// Fixed icon height: the theme's max-height: 50% needs a fixed tile height.
								svgClone.style.height = '70px';
								svgClone.style.maxHeight = 'none';
								svgClone.append(defs.cloneNode(true));
								svgClone.append(key);

								if (isMobile()) {
									svgClone.setAttribute(
										'id',
										currIconSlugified
									);
									const firstG = svgClone.querySelector('g');
									if (firstG) {
										firstG.setAttribute(
											'id',
											currIconSlugified
										);
									}
								}

								cont.appendChild(svgClone);

								// Add a caption below the icon using child_obj data
								const caption = document.createElement('div');
								if (childObj[currIcon]) {
									caption.innerText =
										childObj[currIcon].title;
								} else {
									caption.innerText =
										'not in wp yet, have to add';
								}
								caption.style.paddingBottom = '0';
								caption.style.overflow = 'hidden';

								// Set to last fitting size
								cont.appendChild(caption);

								// Append this icon container to the row
								rowCont.appendChild(cont);

								// Adjust the <svg>'s viewBox to fit the icon neatly

								body.style.display = 'block'; // temporarily force visible
								requestAnimationFrame(() => {
									const bbox = key.getBBox();
									svgClone.setAttribute(
										'viewBox',
										`${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`
									);
									renderedIcons++;
									if (renderedIcons === iconIds.length) {
										body.style.display = 'none'; // only hide once ALL icons are done
									}
								});
							}
							idx++; // Move to next icon
						}
					}
					// Apply margin fix for outer container and append the row
					//body.style.marginLeft = '-1.5%';
					body.appendChild(rowCont);
				}

				accordionWrapper.appendChild(body);
				outerCont.appendChild(accordionWrapper);
				outerCont.style.maxWidth = '95%';

				header.addEventListener('click', () => {
					const current = document.getElementById(
						header.getAttribute('data-target')
					);
					const isVisible = current.style.display === 'block';
					current.style.display = isVisible ? 'none' : 'block';
				});
			}
		);
	}

	/**
	 * Builds the responsive grid layout of icons using a Bootstrap-style grid.
	 * For each icon, clones the appropriate layer (standard or mobile), wraps it in a mini <svg>,
	 * and adds it to a <div> container with caption text.
	 * @param {*} numCols
	 * @param {*} numRows
	 */
	function updateLayout(numCols, numRows) {
		// Select and clear the container that will hold all icon rows

		let outerCont;
		if (window.location.href.includes('post.php')) {
			outerCont = document.querySelectorAll('.container-fluid')[0];
			outerCont.innerHTML = '';
		} else {
			outerCont = document.querySelector('body > div.container-fluid');
			outerCont.innerHTML = '';
		}

		if (
			sceneTocStyle === 'accordion' ||
			sceneTocStyle === 'sectioned_list'
		) {
			const groupedIcons = groupIconsBySection(iconsArr);
			buildAccordionLayout(groupedIcons, numCols, numRows);
			return;
		}
		if (sceneTocStyle === '' || sceneTocStyle === 'list') {
			let orderedIcons;
			if (window.location.href.includes('post.php')) {
				orderedIcons = iconsArr;
			} else {
				orderedIcons = getSortedIconsArr(iconsArr);
			}

			let idx = 0; // Index of current icon in iconsArr
			// Create the grid rows
			for (let i = 0; i < numRows; i++) {
				const rowCont = document.createElement('div');
				rowCont.classList.add(
					'row',
					'flex-wrap',
					'justify-content-center'
				);
				rowCont.setAttribute('id', `row-${i}`);

				// Create the columns in each row
				for (let j = 0; j < numCols; j++) {
					if (idx < orderedIcons.length) {
						// Create a Bootstrap column container for each icon
						const cont = document.createElement('div');
						cont.classList.add('col-4');
						// Equal space above and below the tile's content: size the tile to its
						// content (the theme's fixed .col-4 height leaves a gap at the bottom)
						// and centre the content when a taller neighbour stretches the tile.
						cont.style.paddingBottom = '20px';
						cont.style.paddingTop = '20px';
						cont.style.height = 'auto';
						cont.style.justifyContent = 'center';
						cont.style.fontWeight = 'bold';
						cont.style.border = '1px solid #000';
						cont.style.paddingLeft = '5px';
						cont.style.paddingRight = '5px';

						if (window.location.href.includes('post.php')) {
							cont.style.background = '#f0f0f0';
							cont.style.color = 'inherit';
						} else {
							cont.style.background =
								graphicDataSceneData.instanceColorSettings.instance_mobile_tile_background_color;
							cont.style.color =
								graphicDataSceneData.instanceColorSettings.instance_mobile_tile_text_color;
						}

						// Create a blank SVG container
						const svgClone = document.createElementNS(
							'http://www.w3.org/2000/svg',
							'svg'
						);
						svgClone.setAttribute(
							'xmlns',
							'http://www.w3.org/2000/svg'
						);
						svgClone.setAttribute(
							'xmlns:xlink',
							'http://www.w3.org/1999/xlink'
						);
						// Fixed icon height: the theme's max-height: 50% needs a fixed tile height.
						svgClone.style.height = '70px';
						svgClone.style.maxHeight = 'none';
						cont.appendChild(svgClone);

						// Identify the current icon ID
						const currIcon = orderedIcons[idx];
						const currIconSlugified = slugify(currIcon);
						let key;

						// If there is no mobile layer, use the default icon layer
						if (!hasMobileLayer(mobileIcons, currIcon)) {
							key = svgElement
								.querySelector(`#${currIcon}`)
								.cloneNode(true);
						} else {
							// Try to get the mobile-specific version of the icon
							const currIconMobile = currIcon + '-mobile';
							const mobileLayerElement = getMobileLayer(
								mobileIcons,
								currIconMobile
							);

							if (mobileLayerElement) {
								key = mobileLayerElement.cloneNode(true);
							} else {
								console.warn(
									`Mobile layer for ${currIcon} expected but not found. Using default.`
								);
								key = svgElement
									.querySelector(`#${currIcon}`)
									.cloneNode(true);
							}
						}

						if (!key) {
							console.error(
								`Could not find SVG element for icon: ${currIcon}`
							);
							continue; // Skip rendering if the icon couldn't be found
						}
						// Set a unique ID for the container
						cont.setAttribute('id', `${currIcon}-container`);

						if (isMobile()) {
							cont.setAttribute(
								'id',
								`${currIconSlugified}-container`
							);
						}

						// Add shared <defs> and icon content to the new SVG
						svgClone.append(defs.cloneNode(true));
						svgClone.append(key);

						if (isMobile()) {
							svgClone.setAttribute('id', currIconSlugified);
							const firstG = svgClone.querySelector('g');
							if (firstG) {
								firstG.setAttribute('id', currIconSlugified);
							}
						}

						// Mobile admin preview functionality
						if (window.location.href.includes('post.php')) {
							function buildChildIdsFromTitles(titles) {
								const childIds = {};

								if (!Array.isArray(titles)) {
									return childIds;
								}

								titles.forEach((title) => {
									if (!title) {
										return;
									}

									childIds[title] = {
										modal: false,
										modal_icon_order: 1,
										modal_id: 0,
										original_name: title,
										section_name: '1',
										title,
									};
								});

								return childIds;
							}
							setChildObj(buildChildIdsFromTitles(iconsArr));
						}

						// Add a caption below the icon using child_obj data
						const caption = document.createElement('div');
						if (childObj[currIcon]) {
							caption.innerText = childObj[currIcon].title;
						} else {
							caption.innerText = 'not in wp yet, have to add';
						}
						caption.style.fontSize = '14px';
						caption.style.paddingBottom = '0';
						cont.appendChild(caption);

						// Append this icon container to the row
						rowCont.appendChild(cont);

						// Adjust the <svg>'s viewBox to fit the icon neatly
						setTimeout(() => {
							const bbox = key.getBBox();
							svgClone.setAttribute(
								'viewBox',
								`${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`
							);
						}, 300);

						idx++; // Move to next icon
					}
				}
				// Apply margin fix for outer container and append the row
				//outer_cont.style.marginLeft = '-1.5%';
				outerCont.appendChild(rowCont);
			}
		}
	}

	/**
	 * Dynamically sets the number of columns and rows depending on screen orientation.
	 * It also updates layout and adjusts styling for elements on landscape vs portrait.
	 */
	function updateNumCols() {
		let numCols;

		// Default style values for portrait
		const ogMobViewImage =
			'transform: scale(0.3); margin-right: 65%; margin-top: -70%; margin-bottom: -70%';
		const ogSceneFluid = 'margin-top: 70%;'; //margin-left: -1.5%;
		const colmd2 = document.querySelector(
			'#title-container > div > div.col-md-2'
		);
		const ogColmd2 = colmd2.getAttribute('style');

		// === LANDSCAPE MODE ===
		if (
			window.innerWidth > window.innerHeight &&
			!window.location.href.includes('post.php')
		) {
			numCols = 4;

			document
				.querySelector('#mobile-view-image')
				.setAttribute(
					'style',
					'transform: scale(0.5); margin-right: 35%; margin-top: -23%'
				);
			document
				.querySelector('#scene-fluid')
				.setAttribute('style', 'margin-top: 25%; display: block'); //margin-left: -1.5%;
			document
				.querySelector('#title-container > div > div.col-md-2')
				.setAttribute('style', 'width: 100%');
			document
				.querySelector('#mobileModal > div')
				.setAttribute(
					'style',
					'z-index: 9999;margin-top: 5%;max-width:95%;'
				);
			document
				.querySelector('#myModal > div')
				.setAttribute(
					'style',
					'z-index: 9999;margin-top: 5%;max-width: 95%;'
				);

			// === PORTRAIT MODE ===
		} else {
			numCols = 3;

			if (!window.location.href.includes('post.php')) {
				const mobViewImage =
					document.querySelector('#mobile-view-image');
				mobViewImage.setAttribute('style', ''); // Clear
				mobViewImage.setAttribute('style', ogMobViewImage);

				const sceneFluid = document.querySelector('#scene-fluid');
				sceneFluid.setAttribute('style', '');
				sceneFluid.setAttribute('style', ogSceneFluid);

				colmd2.setAttribute('style', '');
				colmd2.setAttribute('style', ogColmd2);

				document
					.querySelector('#mobileModal > div')
					.setAttribute(
						'style',
						'z-index: 9999;margin-top: 5%;max-width: 95%;'
					);
				document
					.querySelector('#myModal > div')
					.setAttribute(
						'style',
						'z-index: 9999;margin-top: 5%;max-width: 95%;'
					);
			}
			if (window.location.href.includes('post.php')) {
				const titleContainer = document.querySelector(
					'#title-container > div > div.col-md-2'
				);
				titleContainer.style.width = '87%';
				titleContainer.style.paddingLeft = '0%';
				document
					.querySelector('#mobile-view-image')
					.setAttribute(
						'style',
						'width: 100%; margin-right: 0%; margin-top: 0%; margin-bottom: -70%'
					);
				// const sceneFluid = document.querySelector("#scene-fluid");
				// sceneFluid.setAttribute("style", '');
				document
					.querySelector('#scene-fluid')
					.setAttribute(
						'style',
						'width: 95%; margin-top: 70%; display: block'
					);
				document
					.querySelector('#entire_thing')
					.setAttribute('style', 'z-index: 9999;max-width: 100%;');
			}
		}
		// Calculate the number of rows based on icon count
		const numRows = Math.ceil(iconsArr.length / numCols);

		// Apply the layout update
		updateLayout(numCols, numRows);
		addModal(); // Reattach modals (tooltip/dialog logic)
	}

	// === Initial Setup ===
	updateNumCols(); // Build layout based on current orientation

	// // === Listen for window resizes (debounced) ===
	// const debouncedUpdateNumCols = debounce(updateNumCols, 250);
	// //The line below was causing blinks or flickers on the page when you scrolled. It was a huge problem.
	// window.addEventListener("resize", debouncedUpdateNumCols);
	function getOrientationKey() {
		return window.matchMedia('(orientation: landscape)').matches
			? 'landscape'
			: 'portrait';
	}

	let lastOrientation = getOrientationKey();

	function onMaybeOrientationChange() {
		const now = getOrientationKey();
		if (now === lastOrientation) {
			return;
		} // ignore resize noise (scroll/address bar)
		lastOrientation = now;
		updateNumCols(); // only when portrait <-> landscape changes
	}

	if (orientationListener) {
		window.removeEventListener('resize', orientationListener);
	}
	orientationListener = debounce(onMaybeOrientationChange, 150);
	window.addEventListener('resize', orientationListener);
}

/**
 * Handles the visibility and styling of icons within an SVG element based on their association with modals.
 *
 * This function applies specific behaviors to "orphaned" icons (icons not associated with any modal)
 * based on the `scene_orphan_icon_action` and `scene_orphan_icon_color` properties from the `scene_data` object.
 * It also adds a tooltip to orphaned icons when hovered.
 *
 * @param {SVGElement} svgElement - The SVG element containing the icons to be processed.
 * @param {string[]}   modalNames - An array of modal IDs associated with the icons.
 *
 *                                Behavior:
 *                                - Resets styles for all top-level icons.
 *                                - Applies specific styles or behaviors to orphaned icons based on the `scene_orphan_icon_action`:
 *                                - `"hide"`: Hides the icon by setting its opacity to 0 and disabling pointer events.
 *                                - `"translucent"`: Makes the icon partially transparent by setting its opacity to 0.25.
 *                                - `"color"`: Changes the fill color of the icon to the value specified in `scene_orphan_icon_color`.
 *                                - Default: Logs a warning for unknown modes.
 *                                - Adds a tooltip to orphaned icons with the message "Not currently available" when hovered.
 *
 *                                Notes:
 *                                - Only top-level icons (direct children of the `g#icons` group) are processed.
 *                                - The function assumes the presence of a global `scene_data` object with the required properties.
 *
 *                                Example Usage:
 *                                ```javascript
 *                                const svgElement = document.querySelector('svg#mySvg');
 *                                const associatedModals = ['modal1', 'modal2'];
 *                                handleIconVisibility(svgElement, associatedModals);
 *                                ```
 */
//original code is documented in issue #243 https://github.com/ioos/sanctuarywatch/issues/243
function handleIconVisibility(svgElement, modalNames) {
	if (!svgElement || !Array.isArray(modalNames)) {
		return;
	}

	const modalSet = new Set(modalNames);
	const mode = sceneData.scene_orphan_icon_action;
	const fillColor = sceneData.scene_orphan_icon_color;

	// Inkscape-compatible: detect top-level icon groups (layers or <g id> inside #icons)
	let topLevelIcons = [];

	const iconGroup = svgElement.querySelector('g#icons');
	if (iconGroup) {
		topLevelIcons = Array.from(iconGroup.children)
			.filter((el) => el.tagName === 'g' && el.id)
			.map((el) => el.id);
	} else {
		// Fallback: treat all Inkscape layers as top-level icons
		topLevelIcons = Array.from(svgElement.querySelectorAll('g[id]'))
			.filter((el) => el.getAttribute('inkscape:groupmode') === 'layer')
			.map((el) => el.id);
	}

	svgElement.querySelectorAll('g[id]').forEach((icon) => {
		const iconId = icon.id;
		if (!topLevelIcons.includes(iconId)) {
			return;
		}

		const isAssociated = modalSet.has(iconId);

		// Reset styles
		icon.style.opacity = '';
		icon.style.display = '';
		icon.style.pointerEvents = '';
		icon.querySelectorAll('*').forEach((el) => {
			el.style.fill = '';
		});

		if (mode === 'visible' || isAssociated) {
			return;
		}

		// Apply orphan style
		switch (mode) {
			case 'hide':
				icon.style.opacity = '0';
				icon.style.pointerEvents = 'none';
				break;
			case 'translucent':
				icon.style.opacity = '0.25';
				break;
			case 'color':
				icon.querySelectorAll('*').forEach((el) => {
					el.style.fill = fillColor;
				});
				break;
			default:
				console.warn('Unknown orphan icon mode:', mode);
		}

		// Tooltip listeners
		if (!icon.dataset.tooltipBound) {
			icon.addEventListener('mouseenter', function (e) {
				const tooltip = document.createElement('div');
				tooltip.className = 'icon-tooltip';
				tooltip.textContent = 'Not currently available';
				tooltip.style.position = 'absolute';
				tooltip.style.padding = '6px 10px';
				tooltip.style.backgroundColor = '#333';
				tooltip.style.color = '#fff';
				tooltip.style.borderRadius = '4px';
				tooltip.style.fontSize = '13px';
				tooltip.style.pointerEvents = 'none';
				tooltip.style.zIndex = '9999';
				tooltip.style.top = e.pageY + 10 + 'px';
				tooltip.style.left = e.pageX + 10 + 'px';
				tooltip.id = 'orphanIconTooltip';
				document.body.appendChild(tooltip);
			});

			icon.addEventListener('mousemove', function (e) {
				const tooltip = document.getElementById('orphanIconTooltip');
				if (tooltip) {
					tooltip.style.top = e.pageY + 10 + 'px';
					tooltip.style.left = e.pageX + 10 + 'px';
				}
			});

			icon.addEventListener('mouseleave', function () {
				const tooltip = document.getElementById('orphanIconTooltip');
				if (tooltip) {
					tooltip.remove();
				}
			});

			// Mark as bound to avoid duplicate tooltips
			icon.dataset.tooltipBound = 'true';
		}
	});
}

/**
 * Creates HTML elements that represent collapsible sections with links to additional scene information.
 * This function generates a list of scene information items (like text and URLs) and wraps them in an accordion component.
 *
 * @param {string} info        - The base name of the field in `scene_data` representing scene information.
 *                             This value will be concatenated with a number (1 to 6) to create the full field name.
 * @param {string} iText       - The base name of the field in `scene_data` representing the text information for the scene.
 *                             This will be concatenated with a number (1 to 6) to fetch the corresponding text.
 * @param {string} iUrl        - The base name of the field in `scene_data` representing the URL information for the scene.
 *                             This will be concatenated with a number (1 to 6) to fetch the corresponding URL.
 * @param {Object} sceneFields - The dataset containing information about the scene, which includes fields for text and URL.
 * @param {string} type        - The type identifier, used to generate unique HTML element IDs.
 * @param {string} name        - The display name for the accordion section header.
 *
 * @return {HTMLElement} - Returns an accordion item element (generated via `createAccordionItem`) containing the list of scene links.
 *
 * This function is typically used in `make_title` to generate the "More Info" and "Media" sections for each scene. It iterates through
 * a predefined set of numbered fields (from 1 to 6) in the `scene_data`, checking for non-empty text and URLs. If valid data is found,
 * it creates a collapsible accordion section with the relevant links and displays them.
 */
function makeSceneElements(info, iText, iUrl, sceneFields, type, name) {
	let collapseListHTML = '<div><ul>';
	for (let i = 1; i < 7; i++) {
		const infoField = info + i;
		const infoText = iText + i;
		const infoUrl = iUrl + i;

		let sceneInfoUrl;

		if (iUrl === 'scene_photo_url') {
			const photoLoc = 'scene_photo_location' + i;
			if (sceneFields[infoField][photoLoc] === 'External') {
				sceneInfoUrl = sceneFields[infoField][infoUrl];
			} else {
				const internal = 'scene_photo_internal' + i;
				sceneInfoUrl = sceneFields[infoField][internal];
			}
		} else {
			sceneInfoUrl = sceneFields[infoField][infoUrl];
		}

		const sceneInfoText = sceneFields[infoField][infoText];

		if (sceneInfoText === '' && sceneInfoUrl === '') {
			continue;
		}

		const listItem = document.createElement('li');
		const anchor = document.createElement('a');
		anchor.setAttribute('href', 'test');
		anchor.textContent = 'test';

		listItem.appendChild(anchor);

		if (true === graphicDataSceneData.newTabByDefault) {
			collapseListHTML += `<li> <a href="${sceneInfoUrl}" target="_blank">${sceneInfoText}</a> </li>`;
		} else {
			collapseListHTML += `<li> <a href="${sceneInfoUrl}" >${sceneInfoText}</a> </li>`;
		}
	}
	collapseListHTML += '</ul></div>';
	const acc = createAccordionItem(
		`${type}-item-1`,
		`${type}-header-1`,
		`${type}-collapse-1`,
		name,
		collapseListHTML
	);

	return acc;
}

/**
 * Checks whether or not an icon has an associated mobile layer. Looks at mob_icons elementm
 * @param {*} mobIcons
 * @param {*} elemname
 * @return {boolean} `Boolean` - Numerical location of the scene (which instance its found in) but still a string, returned so scene location can be used within init
 * @throws {Error} - Throws an error if the network response is not OK or if the SVG cannot be fetched or parsed.
 * * @throws {Error} - Throws an error if scene data not found or error fetching data
 */
function hasMobileLayer(mobIcons, elemname) {
	if (mobIcons === null || mobIcons === undefined) {
		return false;
	}
	for (let i = 0; i < mobIcons.children.length; i++) {
		const child = mobIcons.children[i];
		const label = child.getAttribute('id');
		const mobileElemName = elemname + '-mobile';
		if (label === mobileElemName) {
			return true;
		}
	}
	return false;
}

// The resize listener added by the last loadSVG() call, removed before it adds a new one.
let orientationListener = null;

// Below is the function that will be used to include SVGs within each scene
/**
 * Accesses the SVG image for the scene, checks type of device, renders appropriate scene layout by calling other helper functions.
 * all of the top-level helper functions that render different elements of the DOM are called within here.
 * based on link_svg from infographiq.js
 *
 * @param {string} url         - The URL of the SVG to be fetched, provided from the PHP backend.
 * @param {string} containerId - The ID of the DOM element to which the SVG will be appended.
 * @return {Promise<void>} `void` - Modifies the DOM but does not return any value.
 * @throws {Error} - Throws an error if the network response is not OK or if the SVG cannot be fetched or parsed.
 */
export async function loadSVG(url, containerId) {
	// Two hoisted helper functions — must be available to all branches
	function toWpDateTimeLocal(d = new Date()) {
		const pad = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	}

	function buildVisibleModalsObject(modalNames, opts = {}) {
		const now = new Date();
		const nowStr = toWpDateTimeLocal(now);

		const sceneId = opts.sceneId ?? 0;
		const postAuthor = String(opts.postAuthor ?? '1');

		// Optional: if you want GMT strings too (WP-style)
		const nowGmtStr = opts.useGmt
			? toWpDateTimeLocal(
					new Date(now.getTime() + now.getTimezoneOffset() * 60000)
				)
			: nowStr;

		return (modalNames || []).map((name, idx) => ({
			title: name,
			modal_id: 0,
			external_url: '',
			modal: true,
			scene: {
				ID: sceneId,
				post_author: postAuthor,
				post_date: nowStr,
				post_date_gmt: nowGmtStr,
				post_content: '',
				post_title: '',
				post_excerpt: '',
				post_status: 'publish',
				comment_status: 'closed',
				ping_status: 'closed',
				post_password: '',
				post_name: '',
				to_ping: '',
				pinged: '',
				post_modified: nowStr,
				post_modified_gmt: nowGmtStr,
				post_content_filtered: '',
				post_parent: 0,
				guid: '',
				menu_order: 0,
				post_type: 'scene',
				post_mime_type: '',
				comment_count: '0',
				filter: 'raw',
			},
			section_name: '1',
			original_name: name,
			modal_icon_order: idx + 1, // sequential order
		}));
	}

	try {
		// Step 1: Fetch the SVG content
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error('Network response was not ok');
		}

		// Step 2: Parse the SVG content
		const svgText = await response.text();
		let svgElement;

		const parser = new DOMParser();
		const svgDoc = parser.parseFromString(svgText, 'image/svg+xml');

		// Assign (don’t redeclare)
		svgElement = svgDoc.documentElement;
		svgElement.setAttribute('id', 'svg-elem');

		const container = document.getElementById(containerId);
		container.appendChild(svgElement);

		//LOGIC FOR OPTIONS FOR SCENE PREVIEW MODE
		if (
			window.location.href.includes('post.php') ||
			window.location.href.includes('post-new.php')
		) {
			const modalHeader = document.querySelector('.modal-header');
			modalHeader.style.display = 'flex';
			modalHeader.style.flexDirection = 'column';
			modalHeader.style.alignItems = 'center';
			modalHeader.style.justifyContent = 'center';
			modalHeader.style.textAlign = 'center';

			if (modalHeader) {
				const textNode1 = document.createElement('span');
				textNode1.textContent =
					'This preview is intended to validate SVG formatting';
				textNode1.style.fontSize = '.8rem';
				textNode1.style.textAlign = 'center';
				textNode1.style.color = 'red';
				textNode1.style.paddingLeft = '5%';
				modalHeader.append(textNode1); // or append()

				const textNode2 = document.createElement('span');
				textNode2.textContent =
					'and uses the "List" Table of Contents Style.';
				textNode2.style.fontSize = '.8rem';
				textNode2.style.textAlign = 'center';
				textNode2.style.color = 'red';
				textNode2.style.paddingLeft = '5%';
				modalHeader.append(textNode2); // or append()
			}
			modalHeader.style.borderBottom = 'none';

			const modalWindow = document.querySelector(
				'.modal-dialog.modal-xl.modal-dialog-scrollable'
			);
			modalWindow.style.paddingTop = '1%';
		}

		// checking if user device is touchscreen
		const wantsMobileLayout =
			isMobile() && deviceDetector.device !== 'tablet';
		const isPreview = window.location.href.includes('post.php');

		// console.log('is_mobile()' , is_mobile());
		// console.log('deviceDetector.device' , deviceDetector.device);
		// console.log('wantsMobileLayout' , wantsMobileLayout);
		// console.log('isPreview' , isPreview);

		if (isTouchscreen() && (!isPreview || wantsMobileLayout)) {
			if (wantsMobileLayout) {
				//smaller image preview here for mobile

				const titleRowCont = document.querySelector(
					'#title-container > div'
				);
				titleRowCont.style.display = 'flex';
				titleRowCont.style.justifyContent = 'center';
				titleRowCont.style.alignItems = 'center';

				const sceneButton = document.createElement('button');
				sceneButton.innerHTML = '<strong>View Full Scene</strong>';
				if (window.location.href.includes('post.php')) {
					sceneButton.setAttribute(
						'style',
						'margin-top: 16px; max-width: 82%; border-radius: 10px; padding: 10px; margin-left: -.9rem'
					);
				} else {
					sceneButton.setAttribute(
						'style',
						'margin-top: 16px; max-width: 79%; border-radius: 10px; padding: 10px'
					);
				}
				sceneButton.setAttribute('class', 'btn ');
				sceneButton.setAttribute('class', 'ViewSceneButton');
				sceneButton.setAttribute('data-toggle', 'modal');

				titleRowCont.appendChild(sceneButton);
				const svgElementMobileDisplay = svgElement.cloneNode(true);
				svgElementMobileDisplay.style.height = '10%';
				svgElementMobileDisplay.style.width = '100%';

				let modal;
				if (window.location.href.includes('post.php')) {
					modal = document.getElementById('entire_thing');
					modal.appendChild(svgElementMobileDisplay);
				} else {
					modal = document.getElementById('mobileModal');
					const modalBody = document.querySelector(
						'#mobileModal > div > div > div.modal-body'
					);
					modalBody.appendChild(svgElementMobileDisplay);
				}

				sceneButton.onclick = function () {
					modal.style.display = 'block';
				};

				// When the user clicks anywhere outside of the modal, close it
				window.onclick = function (event) {
					if (event.target === modal) {
						modal.style.display = 'none';
						history.pushState(
							'',
							document.title,
							window.location.pathname + window.location.search
						);
					}
				};
				// let closeButton = document.querySelector("#mobileModal > div > div > div.modal-footer > button");
				const closeButton = document.querySelector('#close1');
				closeButton.onclick = function () {
					modal.style.display = 'none';
					history.pushState(
						'',
						document.title,
						window.location.pathname + window.location.search
					);
				};

				//fix here
				let mobileIcons = null;
				if (svgElement.getElementById('mobile')) {
					mobileIcons = svgElement
						.getElementById('mobile')
						.cloneNode(true);
				}

				let iconsArr;

				// Logic for admin preview for mobile
				if (window.location.href.includes('post.php')) {
					const iconsLayer = document
						.getElementById('svg-elem')
						.querySelector('g[id="icons"]');
					setVisibleModals(
						iconsLayer
							? Array.from(iconsLayer.children)
									.filter(
										(el) => el.tagName.toLowerCase() === 'g'
									)
									.map((el) => el.id)
									.sort((a, b) =>
										a.localeCompare(b, undefined, {
											sensitivity: 'base',
										})
									)
							: []
					);
					iconsArr = visibleModals;
				} else {
					iconsArr = Object.keys(childObj);
				}
				mobileHelper(svgElement, iconsArr, mobileIcons);

				if (window.location.href.includes('post.php')) {
					document.getElementById('svg-elem').remove();
				}
			} else {
				//if it gets here, device is a tablet
				// remove_outer_div();
				window.addEventListener('load', function () {
					const mobIcons = document.querySelector('#mobile');
					if (mobIcons) {
						mobIcons.setAttribute('display', 'none');
					}
				});

				handleIconVisibility(
					svgElement,
					graphicDataSceneData.visibleModals
				);
				container.appendChild(svgElement);
				setUpTextToggle();
				fullScreenButton('svg1');
				if (graphicDataSceneData.sceneTocStyle === 'list') {
					listToc();
				} else {
					tableOfContents();
				}
				addModal();
				flickerHighlightIcons();
			}
		} else {
			//device is a PC

			//hide mobile icons
			window.addEventListener('load', function () {
				const mobIcons = document.querySelector('#mobile');
				if (mobIcons) {
					mobIcons.setAttribute('display', 'none');
				}
			});
			try {
				//LOGIC FOR OPTIONS FOR SCENE PREVIEW MODE
				if (
					window.location.href.includes('post.php') ||
					window.location.href.includes('post-new.php')
				) {
					const iconsLayer = document
						.getElementById('svg-elem')
						.querySelector('g[id="icons"]');
					graphicDataSceneData.visible_modals = iconsLayer
						? Array.from(iconsLayer.children)
								.filter(
									(el) => el.tagName.toLowerCase() === 'g'
								)
								.map((el) => el.id)
								.sort((a, b) =>
									a.localeCompare(b, undefined, {
										sensitivity: 'base',
									})
								)
						: [];

					svgElement = document.getElementById('svg-elem');
					svgElement.style.width = '100%';
					svgElement.style.height = 'auto';

					const sceneRow = document.getElementById('scene-row');
					sceneRow.style.marginTop = '20px';

					// Re-sync with window.graphicDataSceneData which the preview button populated.
					if (window.graphicDataSceneData?.titleArr) {
						graphicDataSceneData.titleArr =
							window.graphicDataSceneData.titleArr;
					}

					graphicDataSceneData.sceneTextToggle =
						graphicDataSceneData.titleArr.scene_text_toggle; //"toggle_on";
					graphicDataSceneData.sceneFullScreenButton =
						graphicDataSceneData.titleArr.scene_full_screen_button; //"yes";
					graphicDataSceneData.sceneTocStyle = 'list';
					graphicDataSceneData.sceneDefaultHoverColor =
						graphicDataSceneData.titleArr.scene_hover_color;
					graphicDataSceneData.sceneDefaultHoverTextColor =
						graphicDataSceneData.titleArr.scene_hover_text_color;

					setSortedChildObjs(
						buildVisibleModalsObject(
							graphicDataSceneData.visible_modals,
							{
								sceneId: Number(
									document.getElementsByName('post_ID')?.[0]
										?.value || 0
								),
								postAuthor: '1',
								useGmt: true, // set false if you want local time for both
							}
						)
					);

					// Initialize an array to hold the sublayers
					let sublayers = [];
					// Iterate over the child elements of the "icons" layer
					iconsLayer.childNodes.forEach((node) => {
						// Check if the node is an element and push its id to the sublayers array
						if (node.nodeType === Node.ELEMENT_NODE) {
							sublayers.push(node.id);
						}
					});
					sublayers = sublayers.sort();

					// Define hover colors
					sublayers.forEach((listElement) => {
						const iconLayer =
							svgElement.getElementById(listElement);
						// Select all child elements
						const subElements = iconLayer.querySelectorAll('*');
						// Loop through each sub-element and update its stroke-width and color
						subElements.forEach((element) => {
							element.style.strokeWidth = '2';
							element.style.stroke =
								graphicDataSceneData.sceneDefaultHoverColor;
						});
					});

					handleIconVisibility(
						svgElement,
						graphicDataSceneData.visibleModals
					);
				} else {
					handleIconVisibility(
						svgElement,
						graphicDataSceneData.visibleModals
					);
				}
			} catch (error) {
				console.error('Error handling icon visibility:', error);
			}

			container.appendChild(svgElement);
			highlightIcons();
			setUpTextToggle();
			fullScreenButton('svg1');

			if (graphicDataSceneData.sceneTocStyle === 'list') {
				listToc();
			} else {
				tableOfContents();
			}
			addModal();
		}
	} catch (error) {
		console.error('Error fetching or parsing the SVG:', error);
	}
}

//highlight items on mouseover, remove highlight when off;
//CHANGE HERE FOR TABLET STUFF

/**
 * Adds hover effects to SVG elements based on `child_obj` keys, meant for PC layout.
 * Highlights the icon by changing its stroke color and width on mouseover,
 * using section-specific colors if enabled, and resets the style on mouseout.
 *
 * @return {void} - `void` Modifies DOM element styles in place.
 */
function highlightIcons() {
	for (const key in childObj) {
		const elem = document.querySelector('g[id="' + key + '"]');
		elem.addEventListener('mouseover', function (e) {
			const elemCollection = elem.querySelectorAll('*');
			let hoverColor;
			let hoverTextColor;

			elemCollection.forEach((subElem) => {
				if (
					graphicDataSceneData.sceneSameHoverColorSections !==
						'yes' &&
					sectionObj[key] !== 'None'
				) {
					const sectionNum = childObj[key].section_name;
					const thisSceneSection = `scene_section${sectionNum}`;
					const thisColor = `scene_section_hover_color${sectionNum}`;
					const textColor = `scene_section_hover_text_color${sectionNum}`;
					hoverColor = sceneData[thisSceneSection][thisColor];
					hoverTextColor = sceneData[thisSceneSection][textColor];
					subElem.style.stroke = hoverColor;
				} else {
					hoverColor = graphicDataSceneData.sceneDefaultHoverColor;
					hoverTextColor =
						graphicDataSceneData.sceneDefaultHoverTextColor;
					subElem.style.stroke = hoverColor;
				}

				subElem.style.strokeWidth = '3px';
			});

			// Create and show the tooltip box
			const tooltip = document.createElement('div');
			tooltip.className = 'hover-key-box';
			tooltip.textContent = childObj[key].title;
			tooltip.style.position = 'absolute';
			tooltip.style.padding = '5px 10px';
			tooltip.style.backgroundColor = hoverColor;
			tooltip.style.color = hoverTextColor;
			tooltip.style.borderRadius = '4px';
			tooltip.style.fontSize = '14px';
			tooltip.style.pointerEvents = 'none';
			tooltip.style.zIndex = '9999';
			tooltip.id = 'hoverKeyTooltip';
			document.body.appendChild(tooltip);

			// Initial position
			moveTooltip(e, elem, tooltip);
		});

		elem.addEventListener('mousemove', function (e) {
			const tooltip = document.getElementById('hoverKeyTooltip');
			if (tooltip) {
				moveTooltip(e, elem, tooltip);
			}
		});

		elem.addEventListener('mouseout', function () {
			const elemCollection = elem.querySelectorAll('*');
			elemCollection.forEach((subElem) => {
				subElem.style.stroke = '';
				subElem.style.strokeWidth = '';
			});

			// Remove the tooltip
			const tooltip = document.getElementById('hoverKeyTooltip');
			if (tooltip) {
				tooltip.remove();
			}
		});
	}

	function moveTooltip(e, elem, tooltip) {
		const svg = elem.closest('svg');
		if (!svg) {
			return;
		}

		const svgRect = svg.getBoundingClientRect();
		const svgMidX = svgRect.left + svgRect.width / 2;

		if (e.pageX > svgMidX) {
			// On the right half: show tooltip to the left
			tooltip.style.left = e.pageX - tooltip.offsetWidth - 15 + 'px';
		} else {
			// On the left half: show tooltip to the right
			tooltip.style.left = e.pageX + 15 + 'px';
		}
		tooltip.style.top = e.pageY + 10 + 'px';
	}
}

/**
 * Adds flicker effects to SVG elements based on `child_obj` keys, meant for tablet layout.
 * Icons flicker their corresponding color on a short time interval
 * using section-specific colors if enabled
 *
 * @return {void} - `void` Modifies DOM element styles in place.
 */
function flickerHighlightIcons() {
	for (const key in childObj) {
		const elem = document.querySelector('g[id="' + key + '"]');
		if (elem) {
			// Add transition for smooth fading
			// Toggle the stroke color rather than stroke-opacity: stroke-opacity is
			// inherited by child shapes, so setting it to 0 on the group hides the
			// children's own strokes (e.g. unfilled ellipses and paths disappear)
			elem.style.transition = 'stroke 1s ease-in-out';

			let highlightColor;
			if (
				graphicDataSceneData.sceneSameHoverColorSections !== 'yes' &&
				sectionObj[key] !== 'None'
			) {
				//this should be done on the SCENE side of things, will havet o bring this back
				const sectionName = sectionObj[key];
				const sectionNum = sectionName.substring(
					sectionName.length - 1,
					sectionName.length
				);

				const thisColor = `scene_section_hover_color${sectionNum}`;
				highlightColor = sceneData[sectionObj[key]][thisColor];
			} else {
				highlightColor = graphicDataSceneData.sceneDefaultHoverColor;
			}

			// Initial state: no highlight stroke
			elem.style.strokeWidth = '3';
			elem.style.stroke = '';

			// Create flickering effect
			let highlighted = false;
			setInterval(() => {
				highlighted = !highlighted;
				// '' removes the override so children fall back to their own stroke
				elem.style.stroke = highlighted ? highlightColor : '';
			}, 1800); // Change every 1.8 seconds
		}
	}
}

/**
 * Creates and displays a full-screen button for the scene SVG element.
 * This button allows users to view scene in full screen (and escape to leave)
 *
 * @param {string} svgId - The ID of the SVG element to be made full-screen.
 *
 *                       The function performs the following:
 *                       1. Checks if the instance allows a full-screen button (within WP) and if the browser supports full-screen functionality.
 *                       2. If supported, creates a button with appropriate attributes and prepends it to the container (`#toc-container`).
 *                       3. Sets up an event listener on the SVG element to adjust its dimensions when entering or exiting full-screen mode.
 *                       4. Defines the `openFullScreen` function to trigger full-screen mode for the SVG and appends a modal to it.
 *                       5. Adds a click event to the button that calls the `openFullScreen` function.
 *
 *                       Usage: called within load_svg
 */
function fullScreenButton(svgId) {
	if (graphicDataSceneData.sceneFullScreenButton !== 'yes') {
		return;
	}

	if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
		const svg = document.querySelector('#svg1 svg');
		const viewBox = svg.viewBox.baseVal;

		const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
		const rect = document.createElementNS(
			'http://www.w3.org/2000/svg',
			'rect'
		);
		rect.setAttribute('width', '80');
		rect.setAttribute('height', '20');
		rect.setAttribute('fill', '#03386c');
		rect.setAttribute('rx', '5');

		const text = document.createElementNS(
			'http://www.w3.org/2000/svg',
			'text'
		);
		text.textContent = 'Full Screen';
		text.setAttribute('fill', 'white');
		text.setAttribute('font-size', '12');
		text.setAttribute('text-anchor', 'middle');
		text.setAttribute('dominant-baseline', 'middle');
		text.setAttribute('x', '40');
		text.setAttribute('y', '10');

		g.appendChild(rect);
		g.appendChild(text);
		g.setAttribute('transform', `translate(${viewBox.width - 87}, 10)`);

		svg.appendChild(g);

		const webkitElem = document.getElementById(svgId);
		webkitElem.addEventListener('webkitfullscreenchange', () => {
			if (document.webkitFullscreenElement) {
				webkitElem.style.width = window.innerWidth + 'px';
				webkitElem.style.height = window.innerHeight + 'px';
			} else {
				// Clear the viewport size set on entering fullscreen.
				webkitElem.style.width = '';
				webkitElem.style.height = '';
			}
		});

		function toggleFullScreen() {
			const elem = document.getElementById(svgId);
			const fullscreenSvg = elem.querySelector('svg');

			if (
				!document.fullscreenElement &&
				!document.webkitFullscreenElement
			) {
				// Apply styles for fullscreen with aspect ratio preservation
				elem.style.backgroundColor = 'black';
				elem.style.display = 'flex';
				elem.style.alignItems = 'center';
				elem.style.justifyContent = 'center';

				// Set SVG to use full viewport with aspect ratio preserved
				fullscreenSvg.style.width = '100%';
				fullscreenSvg.style.height = '100%';
				fullscreenSvg.style.maxWidth = '100vw';
				fullscreenSvg.style.maxHeight = '100vh';
				fullscreenSvg.setAttribute(
					'preserveAspectRatio',
					'xMidYMid meet'
				);

				if (elem.requestFullscreen) {
					elem.requestFullscreen();
				} else if (elem.webkitRequestFullscreen) {
					elem.webkitRequestFullscreen();
				}
				text.textContent = 'Exit';

				const modal = document.getElementById('myModal');
				elem.prepend(modal);
			} else {
				// Remove fullscreen styles
				elem.style.backgroundColor = '';
				elem.style.display = '';
				elem.style.alignItems = '';
				elem.style.justifyContent = '';

				fullscreenSvg.style.width = '';
				fullscreenSvg.style.height = '';
				fullscreenSvg.style.maxWidth = '';
				fullscreenSvg.style.maxHeight = '';
				fullscreenSvg.setAttribute(
					'preserveAspectRatio',
					'xMidYMid meet'
				);

				if (document.exitFullscreen) {
					document.exitFullscreen();
				} else if (document.webkitExitFullscreen) {
					document.webkitExitFullscreen();
				}
				text.textContent = 'Full Screen';
			}
		}

		g.addEventListener('click', toggleFullScreen);
		document.addEventListener('fullscreenchange', function () {
			if (!document.fullscreenElement) {
				text.textContent = 'Full Screen';
			}
		});

		document.addEventListener('webkitfullscreenchange', function () {
			if (!document.webkitFullscreenElement) {
				text.textContent = 'Full Screen';
			}
		});

		document.addEventListener('keydown', function (event) {
			if (
				event.key === 'Escape' &&
				(document.fullscreenElement || document.webkitFullscreenElement)
			) {
				text.textContent = 'Full Screen';
			}
		});
	}
}

/**
 * Creates a toggle button that lets user toggle on/off the text within the scene.
 *
 * The function performs the following:
 * 1. Checks if the instance wants the toggle button or not (within WP)
 * 2. If supported, creates a button with appropriate attributes and prepends it to the container (`#toc-container`).
 * 3. Based on the user-defined initial state of the toggle (again in WP), either sets toggle to on or off.
 * 4. Adds a click event to the button that shows/hides text from element
 *
 * Usage: called within load_svg
 */
function setUpTextToggle() {
	if (graphicDataSceneData.sceneTextToggle === 'none') {
		return;
	}

	const initialState = graphicDataSceneData.sceneTextToggle === 'toggle_on'; //this should be done on the SCENE side of things
	const svgText = document.querySelector('#text');

	if (initialState) {
		svgText.setAttribute('display', '');
	} else {
		svgText.setAttribute('display', 'None');
	}

	const svg = document.querySelector('#svg1 svg');
	// Get the SVG's viewBox
	const viewBox = svg.viewBox.baseVal;
	// Create a group element to hold our button
	const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
	// Create a rect element for the button background
	const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
	rect.setAttribute('width', '60');
	rect.setAttribute('height', '20');
	rect.setAttribute('fill', '#007bff');
	rect.setAttribute('rx', '5');
	// Create a text element for the button label
	const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
	text.textContent = 'Click';
	text.setAttribute('fill', 'white');
	text.setAttribute('font-size', '12');
	text.setAttribute('text-anchor', 'middle');
	text.setAttribute('dominant-baseline', 'middle');
	text.setAttribute('x', '30');
	text.setAttribute('y', '10');

	g.appendChild(rect);
	g.appendChild(text);
	g.setAttribute('transform', `translate(${viewBox.width - 70}, 10)`);

	const toggleGroup = document.createElementNS(
		'http://www.w3.org/2000/svg',
		'g'
	);

	const toggleRect = document.createElementNS(
		'http://www.w3.org/2000/svg',
		'rect'
	);
	toggleRect.setAttribute('width', '80');
	toggleRect.setAttribute('height', '20');
	toggleRect.setAttribute('fill', '#03386c');
	toggleRect.setAttribute('rx', '5');

	const toggleText = document.createElementNS(
		'http://www.w3.org/2000/svg',
		'text'
	);
	toggleText.setAttribute('fill', 'white');
	toggleText.setAttribute('font-size', '12');
	toggleText.setAttribute('text-anchor', 'middle');
	toggleText.setAttribute('dominant-baseline', 'middle');
	toggleText.setAttribute('x', '40');
	toggleText.setAttribute('y', '10');
	toggleText.textContent = initialState ? 'Hide Text' : 'Show Text';

	toggleGroup.appendChild(toggleRect);
	toggleGroup.appendChild(toggleText);

	toggleGroup.setAttribute(
		'transform',
		`translate(${viewBox.width - 87}, 35)`
	);
	svg.appendChild(toggleGroup);

	toggleGroup.addEventListener('click', function () {
		if (svgText.getAttribute('display') === 'none') {
			svgText.setAttribute('display', '');
			toggleText.textContent = 'Hide Text';
		} else {
			svgText.setAttribute('display', 'none');
			toggleText.textContent = 'Show Text';
		}
	});
}

/**
 * Creates a sectioned list table of contents that is organized based on the user-defined sections in WP for any given scene.
 * This function generates sections dynamically and organizes them in a color-coded way
 *
 * The function:
 * 1. Extracts unique section names from the `section_name` property of each object in `child_obj`.
 * 2. Sorts the sections and assigns each section a color from the `colors` array. Ensures that consecutive sections don't have the same color.
 * 3. Builds a sectioned table of contents, where each section name is a header and below are its icons,  styled with its assigned color.
 * 4. Appends the generated TOC structure to the `#toc-container` element in the DOM.
 *
 * @return {void} - The function modifies the DOM by adding a dynamically generated TOC.
 *
 * Usage:
 * called in table_of_contents, if user has selected sectioned list option in WP
 */
function sectionedList() {
	const sections = [];
	for (const key in childObj) {
		const section = childObj[key].section_name;

		if (!sections.includes(section) && section !== 'None') {
			sections.push(section);
		}
		setSectionObj([key], section);
	}
	sections.sort();
	sections.push('None');

	const sectionNoneCount = sections.filter((s) => s === 'None').length;

	const tocContainer = document.querySelector('#toc-container');
	const tocGroup = document.createElement('div');

	tocGroup.setAttribute('id', 'toc-group');

	for (let i = 0; i < sections.length; i++) {
		const sect = document.createElement('div');

		const heading = document.createElement('h5');
		heading.setAttribute('id', `heading${i}`);
		if (
			sections[i] !== 'None' &&
			sceneData.scene_same_hover_color_sections === 'no'
		) {
			heading.innerHTML =
				sceneData[`scene_section${sections[i]}`][
					`scene_section_title${i + 1}`
				];
			const color =
				sceneData[`scene_section${sections[i]}`][
					`scene_section_hover_color${i + 1}`
				];
			heading.style.backgroundColor = hexToRgba(color, 0.2);
			heading.style.color = 'black';
			heading.style.display = 'inline-block';
			heading.style.padding = '0 5px';
		}
		if (
			sections[i] !== 'None' &&
			sceneData.scene_same_hover_color_sections === 'yes'
		) {
			// heading.innerHTML = sections[i];

			heading.innerHTML =
				sceneData[`scene_section${sections[i]}`][
					`scene_section_title${i + 1}`
				];
			const color = graphicDataSceneData.sceneDefaultHoverColor;
			heading.style.backgroundColor = hexToRgba(color, 0.2);
			heading.style.color = 'black';
			heading.style.display = 'inline-block';
			heading.style.padding = '0 5px';
		}
		if (sections[i] === 'None' && sectionNoneCount > 1) {
			heading.innerHTML = 'No Section';
			const color = graphicDataSceneData.sceneDefaultHoverColor;
			heading.style.backgroundColor = hexToRgba(color, 0.2);
			heading.style.color = 'black';
			heading.style.display = 'inline-block';
		} else {
			//use the section above in here to put it back the way it was before.
		}

		sect.appendChild(heading);

		const tocCollapse = document.createElement('div');

		const tocbody = document.createElement('div');

		const sectlist = document.createElement('ul');
		sectlist.setAttribute('id', sections[i]);
		sectlist.setAttribute('style', `color: black`);

		tocbody.appendChild(sectlist);
		tocCollapse.appendChild(tocbody);

		sect.appendChild(tocCollapse);
		tocGroup.appendChild(sect);
	}
	tocContainer.appendChild(tocGroup);
}

/**
 * Creates a collapsible table of contents that is organized based on the user-defined sections in WP for any given scene.
 * This function generates sections dynamically and organizes them in an accordion-style layout.
 *
 * The function:
 * 1. Extracts unique section names from the `section_name` property of each object in `child_obj`.
 * 2. Sorts the sections and assigns each section a color from the `colors` array. Ensures that consecutive sections don't have the same color.
 * 3. Builds an accordion-style TOC, where each section is collapsible and styled with its assigned color.
 * 4. Appends the generated TOC structure to the `#toc-container` element in the DOM.
 *
 * @return {void} - The function modifies the DOM by adding a dynamically generated TOC.
 *
 * Usage:
 * called in table_of_contents, if user has selected sectioned list option in WP
 */
function tocSections() {
	const sections = [];
	for (const key in childObj) {
		const section = childObj[key].section_name;
		if (!sections.includes(section) && section !== 'None') {
			sections.push(section);
		}
		setSectionObj([key], section);
	}
	sections.sort();
	sections.push('None');

	const sectionNoneCount = sections.filter((s) => s === 'None').length;

	const tocContainer = document.querySelector('#toc-container');
	const tocGroup = document.createElement('div');
	tocGroup.classList.add('accordion');
	tocGroup.setAttribute('id', 'toc-group');

	for (let i = 0; i < sections.length; i++) {
		const sect = document.createElement('div');
		sect.classList.add('accordion-item');
		const heading = document.createElement('h2');
		heading.classList.add('accordion-header');
		heading.setAttribute('id', `heading${i}`);
		const button = document.createElement('button');
		button.classList.add('accordion-button', 'collapsed');
		button.setAttribute('type', 'button');
		button.setAttribute('data-bs-toggle', 'collapse');
		button.setAttribute('data-bs-target', `#toccollapse${i}`);
		button.setAttribute('aria-expanded', 'false');
		button.setAttribute('aria-controls', `toccollapse${i}`);

		let titleTest =
			sceneData?.[`scene_section${sections[i]}`]?.[
				`scene_section_title${i + 1}`
			];
		if (!titleTest) {
			titleTest = 'None';
		}

		if (sections[i] !== 'None' && titleTest !== 'None') {
			const sceneSectionTitle =
				sceneData[`scene_section${sections[i]}`][
					`scene_section_title${i + 1}`
				];
			if (
				sceneData.scene_same_hover_color_sections === 'no' &&
				sceneSectionTitle !== ''
			) {
				button.innerHTML = sceneSectionTitle;

				const sceneSectionColor =
					sceneData[`scene_section${sections[i]}`][
						`scene_section_hover_color${i + 1}`
					];
				button.style.backgroundColor = hexToRgba(
					sceneSectionColor,
					0.2
				);
			}
			if (
				sceneData.scene_same_hover_color_sections === 'yes' &&
				sceneSectionTitle !== ''
			) {
				button.innerHTML = sceneSectionTitle;
				const color = graphicDataSceneData.sceneDefaultHoverColor;
				button.style.backgroundColor = hexToRgba(color, 0.2);
			} else {
			}
		}

		if (
			sectionNoneCount > 1 &&
			(sections[i] === 'None' || titleTest === 'None')
		) {
			button.innerHTML = 'No Section';
			const color = graphicDataSceneData.sceneDefaultHoverColor;
			button.style.backgroundColor = hexToRgba(color, 0.2);
		}

		if (titleTest !== 'None') {
			const arrowSpan = document.createElement('span');
			arrowSpan.classList.add('arrow');
			button.appendChild(arrowSpan);

			if (sections[i].length > 20) {
				arrowSpan.style.marginRight = '15%';
			} else {
				arrowSpan.style.marginRight = '63%';
			}

			heading.appendChild(button);
			sect.appendChild(heading);

			const tocCollapse = document.createElement('div');
			tocCollapse.setAttribute('id', `toccollapse${i}`);
			tocCollapse.classList.add('accordion-collapse', 'collapse');
			tocCollapse.setAttribute('aria-labelledby', `heading${i}`);

			const tocbody = document.createElement('div');
			tocbody.classList.add('accordion-body');

			const sectlist = document.createElement('ul');
			sectlist.setAttribute('id', sections[i]);
			tocbody.appendChild(sectlist);
			tocCollapse.appendChild(tocbody);

			sect.appendChild(tocCollapse);

			tocGroup.appendChild(sect); //original options creakes blank boxes
		}
	}
	tocContainer.appendChild(tocGroup);
}

/**
 * Generates a Table of Contents (TOC) for a document, with links that either open modal windows or redirect to external URLs.
 * The TOC style is determined by `thisInstance.instance_toc_style`, which can be:
 *  - "accordion": Generates sections in an accordion layout.
 *  - "list": Uses a simple list layout.
 *  - "sectioned_list": Organizes content in sections based on their grouping.
 *
 * For each TOC item:
 * - If `child_obj[key]['modal']` is true, the item will open a modal window and trigger `render_modal(key)` to load content.
 * - If `child_obj[key]['external_url']` is present, the item will link to an external URL.
 *
 * Additional functionality includes:
 * - Mouse hover effects on associated SVG elements, highlighting sections.
 * - Event listeners for closing the modal window when clicking outside or on the close button.
 *
 * @return {void} - Modifies the DOM by generating TOC elements and attaching event listeners.
 *
 * Usage:
 * Called in load_svg if user wants to show the sections
 */

function tableOfContents() {
	if (graphicDataSceneData.sceneTocStyle === 'accordion') {
		//this should be done on the SCENE side of things
		tocSections();
	} else {
		sectionedList();
	}

	for (const obj of sortedChildObjs) {
		const key = obj.original_name;

		if (sectionObj[key] === 'None') {
		}
		const elem = document.getElementById(childObj[key].section_name);
		const item = document.createElement('li');
		const title = childObj[key].title;
		const link = document.createElement('a');
		// const title_formatted = title.replace(/\s+/g, '_');
		const titleFormatted = slugify(title);
		link.setAttribute('id', titleFormatted);

		const modal = childObj[key].modal;
		if (modal) {
			link.setAttribute('href', `#`); //just added
			link.classList.add('modal-link');
			link.innerHTML = title;

			item.appendChild(link);
			item.addEventListener('click', function () {
				const modalEl = document.getElementById('myModal');
				modalEl.style.display = 'block';
				renderModal(key, childObj);
			});

			const closeButton = document.getElementById('close');
			closeButton.addEventListener('click', function () {
				const accordionContainer = document.getElementById(
					'accordion-container'
				);
				accordionContainer.innerHTML = '';
				if (!isMobile()) {
					const taglineContainer =
						document.getElementById('tagline-container');
					taglineContainer.innerHTML = '';
				}

				document.body.style.overflow = '';

				const activeModal = document.querySelector('.modal');

				if (activeModal) {
					activeModal.style.overflowY = '';
					activeModal.style.overscrollBehavior = '';
					activeModal.style.touchAction = '';
				}

				document.getElementById('myTabContent').innerHTML = '';

				history.pushState(
					'',
					document.title,
					window.location.pathname + window.location.search
				);
			});
			window.onclick = function (event) {
				if (event.target === modal) {
					// Check if the click is outside the modal content

					document.getElementById('accordion-container').innerHTML =
						'';
					if (!isMobile()) {
						document.getElementById('tagline-container').innerHTML =
							'';
					}
					document.getElementById('myTabContent').innerHTML = '';
					history.pushState(
						'',
						document.title,
						window.location.pathname + window.location.search
					);
				}
			};
		} else {
			link.href = childObj[key].external_url;
			link.innerHTML = title;
			item.appendChild(link);
		}

		//CHANGE HERE FOR TABLET STUFF
		link.style.textDecoration = 'none';

		item.addEventListener(
			'mouseover',
			((iconKey) => {
				return function () {
					const svgElem = document.querySelector(
						'g[id="' + iconKey + '"]'
					);

					const subElements = svgElem.querySelectorAll('*');
					subElements.forEach((subElement) => {
						if (
							graphicDataSceneData.sceneSameHoverColorSections !==
								'yes' &&
							childObj[iconKey] !== 'None'
						) {
							//this should be done on the SCENE side of things, will havet o bring this back

							const sectionNum = childObj[iconKey].section_name;
							const thisColor = `scene_section_hover_color${sectionNum}`;
							const hovercolorfullpath =
								sceneData[`scene_section${sectionNum}`][
									thisColor
								];
							subElement.style.stroke = hovercolorfullpath;
						} else {
							subElement.style.stroke =
								graphicDataSceneData.sceneDefaultHoverColor;
						}

						subElement.style.strokeWidth = '3';
					});
				};
			})(key)
		);

		item.addEventListener(
			'mouseout',
			((iconKey) => {
				return function () {
					const svgElem = document.querySelector(
						'g[id="' + iconKey + '"]'
					);

					const subElements = svgElem.querySelectorAll('*');
					subElements.forEach((subElement) => {
						subElement.style.stroke = '';
						subElement.style.strokeWidth = '';
					});
				};
			})(key)
		);

		elem.appendChild(item);
	}
}

/**
 * Generates a simple list-based Table of Contents (TOC), where items either open modal windows or link to external URLs.
 * The sections are not explicitly displayed, but their colors are used for highlighting.
 *
 * Each TOC item:
 * - If `child_obj[key]['modal']` is true, the item will open a modal window and trigger `render_modal(key)` to load content.
 * - If `child_obj[key]['external_url']` is present, the item will link to an external URL.
 *
 * Additional functionality:
 * - Mouse hover effects highlight associated SVG elements, using section colors if `thisInstance.instance_colored_sections` is set to "yes".
 * - Modal close event handling, including clicking outside the modal window to close it.
 *
 * @return {void} - Modifies the DOM by generating TOC list items and attaching event listeners.
 *
 * Usage:
 * called in load_svg if user wants a list with no sections displayed/no sections exist
 */
function listToc() {
	const sections = [];
	for (const key in childObj) {
		const section = childObj[key].section_name;
		if (!sections.includes(section)) {
			sections.push(section);
		}
		setSectionObj([key], section);
	}
	sections.sort();

	const tocContainer = document.querySelector('#toc-container');
	const tocGroup = document.createElement('ul');
	let item;

	for (const obj of sortedChildObjs) {
		const key = obj.original_name;

		item = document.createElement('li');

		const title = obj.title;
		const link = document.createElement('a');
		let modal = obj.modal;
		//let title_formatted = title.replace(/\s+/g, '_')
		const titleFormatted = slugify(title);

		if (modal) {
			link.setAttribute('href', `#`); //just added
			link.setAttribute('id', titleFormatted);

			link.classList.add('modal-link');
			link.innerHTML = title;
			item.appendChild(link);
			item.addEventListener(
				'click',
				((iconKey) => {
					return function () {
						modal = document.getElementById('myModal');
						modal.style.display = 'block';
						renderModal(iconKey, childObj);
					};
				})(key)
			);

			//only allow the modal close button event listener if the user is on theme.
			if (!window.location.href.includes('post.php')) {
				const closeButton = document.getElementById('close');
				closeButton.addEventListener('click', function () {
					const modalEl = document.getElementById('myModal');

					modalEl.style.display = 'none';
					history.pushState(
						'',
						document.title,
						window.location.pathname + window.location.search
					);
				});
			}
			window.onclick = function (event) {
				if (event.target === modal) {
					modal.style.display = 'none';
					history.pushState(
						'',
						document.title,
						window.location.pathname + window.location.search
					);
				}
			};
		} else {
			link.href = obj.external_url;
			link.innerHTML = title;
			item.appendChild(link);
		}

		if (!window.location.href.includes('post.php')) {
			item.addEventListener(
				'mouseover',
				((iconKey) => {
					return function () {
						const svgElem = document.querySelector(
							'g[id="' + iconKey + '"]'
						);

						const subElements = svgElem.querySelectorAll('*');
						subElements.forEach((subElement) => {
							subElement.style.stroke =
								graphicDataSceneData.sceneDefaultHoverColor;
							subElement.style.strokeWidth = '3';
						});
					};
				})(key)
			);

			item.addEventListener(
				'mouseout',
				((iconKey) => {
					return function () {
						const svgElem = document.querySelector(
							'g[id="' + iconKey + '"]'
						);

						const subElements = svgElem.querySelectorAll('*');
						subElements.forEach((subElement) => {
							subElement.style.stroke = '';
							subElement.style.strokeWidth = '';
						});
					};
				})(key)
			);
		}
		tocGroup.appendChild(item);
	}
	tocContainer.appendChild(tocGroup);
}

/**
 * Generates and handles modal windows or external URL redirects when SVG elements are clicked.
 *
 * This function adds click event listeners to SVG elements (identified by `g[id="key"]`) from `child_obj`.
 *
 * - If the `child_obj[key]['modal']` value is true:
 *   - Clicking the SVG element or corresponding mobile container (`#key-container`) opens a modal window.
 *   - The `render_modal(key)` function is triggered to load modal content.
 *   - Clicking outside the modal or on the close button hides the modal and clears the content.
 *
 * - If `child_obj[key]['modal']` is false:
 *   - Clicking the SVG element redirects to the external URL specified in `child_obj[key]['external_url']`.
 *   - For mobile devices, a similar event is added to the container element (`#key-container`).
 *
 * Modal close behavior:
 * - The modal is closed when the close button is clicked or when a click occurs outside the modal.
 * - Upon closing, various content containers are cleared, and the URL is changed back to the original scene URL
 *
 * @return {void} - Directly manipulates the DOM by attaching event listeners for modal display or external URL redirection.
 *
 * Usage:
 * Called in mobile helper, load_svg to actually add modal capabilities to scene element
 */
function addModal() {
	for (const key in childObj) {
		const keySlugified = slugify(key);
		console.log('keySlugified', keySlugified);
		const elem = document.querySelector('g[id="' + key + '"]');
		if (childObj[key].modal) {
			const modal = document.getElementById('myModal');
			const closeButton = document.getElementById('close');

			if (isMobile()) {
				const itemContainer = document.querySelector(
					`#${keySlugified}-container`
				);
				itemContainer.addEventListener('click', function () {
					modal.style.display = 'block';

					renderModal(key, childObj);
				});
			} else {
				elem.addEventListener('click', function () {
					modal.style.display = 'block';
					renderModal(key, childObj);
				});
			}

			closeButton.addEventListener('click', function () {
				modal.style.display = 'none';
				const accordionContainer = document.getElementById(
					'accordion-container'
				);
				accordionContainer.innerHTML = '';

				const myTab = document.getElementById('myTab');
				myTab.innerHTML = '';

				const tabContentContainer =
					document.getElementById('myTabContent');
				tabContentContainer.innerHTML = '';
				history.pushState(
					'',
					document.title,
					window.location.pathname + window.location.search
				);
			});
			window.onclick = function (event) {
				if (event.target === modal) {
					// Check if the click is outside the modal content
					modal.style.display = 'none';
					document.getElementById('accordion-container').innerHTML =
						'';
					document.getElementById('tagline-container').innerHTML = '';
					document.getElementById('myTab').innerHTML = '';
					document.getElementById('myTabContent').innerHTML = '';
					history.pushState(
						'',
						document.title,
						window.location.pathname + window.location.search
					);
				}
			};
		} else {
			elem.addEventListener('click', function () {
				if (!window.location.href.includes('post.php')) {
					const link = childObj[key].external_url;
					window.location.href = link;
				}
			});
			if (isMobile()) {
				const itemContainer = document.querySelector(
					`#${keySlugified}-container`
				);
				itemContainer.addEventListener('click', function () {
					if (!window.location.href.includes('post.php')) {
						const link = childObj[key].external_url;
						window.location.href = link;
					}
				});
			}
		}
	}
}
