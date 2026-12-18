import { init } from '@graphic-data/scene-render';
import {
	childObj,
	setChildObj,
	setSortedChildObjs,
	isMobile,
	getSceneData,
	handleHashNavigation,
} from '@graphic-data/scene-shared';

if (document.body.classList.contains('error404')) {
	// Intentional: tells the visitor why the action failed.
	// eslint-disable-next-line no-alert
	alert('The requested scene cannot be found or has not been specified.');
}

const graphicDataSceneData = getSceneData();

const isAdminEditor =
	window.location.href.includes('post.php') ||
	window.location.href.includes('post-new.php') ||
	window.location.href.includes('edit.php');

//Allows for declaration of child_obj variable for theme and for admin side preview mode
if (isAdminEditor) {
	setChildObj(undefined);
} else {
	setChildObj(JSON.parse(JSON.stringify(graphicDataSceneData.childIds)));
}

// If the current device is NOT mobile, inject custom CSS styles for tablet/desktop layouts.
// This block creates a <style> element with specific CSS rules for elements in the 512px–768px width range,
// ensuring proper alignment and sizing for the table of contents, scene row, title container, and buttons.
if (!isMobile()) {
	// Create a new style element
	const style = document.createElement('style');

	style.innerHTML = `
		@media (min-width: 512px) and (max-width: 768px) {
			#toc-container{
				margin-left: 0px !important;
			}
			#scene-row > div.col-md-9{
				margin-left: 0px !important;
			}
			#title-container{
				margin-left: 0px !important;
			}
			#title-container > div > div.col-md-2 > div{
				max-width: 96% !important;
			}
			#top-button{
				margin-bottom: 5px;
				font-size: large;
				z-index: 1;
				margin-top: 2%;
			}
			#toggleButton{
				margin-bottom: 0px;
				font-size: large;
				z-index: 1;
			}
			#toc-group{
				padding-top: 2%;
			}
		}
	`;
	// Append the style to the head of the document
	document.head.appendChild(style);
}

// The lines below from step 1 through step 3 are used for organizing child_obj(of modals) when it is fed into the toc as sortedChildEntries.
// If all modals are set to 1 then it now organized alphabetically. other wise it respects the modal order.

processChildObj();

// Step 1: get [key, value] pairs

let sortedChildEntries = {};

//Allows for declaration of url1 variable for theme and for admin side preview mode
if (isAdminEditor) {
	sortedChildEntries = null;
} else {
	sortedChildEntries = Object.entries(childObj);
}

// Step 2: check if all modal_icon_order are 1 (or missing)
/**
 * Checks if all objects in the `sortedChildEntries` array have their `modal_icon_order` property equal to 1.
 *
 * @constant {boolean} allOrdersAreOne - A boolean indicating whether all entries satisfy the condition.
 * @param {Array}  sortedChildEntries                      - An array of entries where each entry is a tuple containing a key and an object.
 * @param {Array}  sortedChildEntries[].0                  - The key of the entry (not used in the condition).
 * @param {Object} sortedChildEntries[].1                  - The object containing the `modal_icon_order` property.
 * @param {string} sortedChildEntries[].1.modal_icon_order - The property to be checked, expected to be a string representation of a number.
 * @return {boolean} `true` if all `modal_icon_order` values are equal to 1 after parsing as integers, otherwise `false`.
 */

let allOrdersAreOne = null;

if (!isAdminEditor) {
	allOrdersAreOne = sortedChildEntries.every(
		([, obj]) => parseInt(obj.modal_icon_order) === 1
	);
}
// Step 3: sort conditionally

try {
	if (allOrdersAreOne) {
		sortedChildEntries.sort((a, b) => {
			const titleA = a[1].title?.toLowerCase() || '';
			const titleB = b[1].title?.toLowerCase() || '';
			return titleA.localeCompare(titleB);
		});
	} else {
		sortedChildEntries.sort((a, b) => {
			return (a[1].modal_icon_order || 0) - (b[1].modal_icon_order || 0);
		});
	}
} catch {}

// Step 4: extract the objects (no keys) to match your original format
if (!isAdminEditor) {
	setSortedChildObjs(sortedChildEntries.map(([, val]) => val));
}

// Step 5: build childIdsHelper for title-to-key mapping
const childIdsHelper = {};
if (!isAdminEditor) {
	for (const [key, value] of sortedChildEntries) {
		childIdsHelper[value.title] = key;
	}
}

//Main Initialization of script
document.addEventListener('DOMContentLoaded', () => {
	if (!isAdminEditor) {
		init();
	}
	console.log('TEST SCENE LOAD');
	handleHashNavigation();
});

/**
 * This function pre-processes the `child_obj` dictionary to ensure that each element (scene icon) belongs to the
 * current scene by checking if its scene ID matches the post ID.
 * This ensures that elements from other scenes are excluded, and keys are updated as needed to avoid duplicates.
 *
 * @return {void} Modifies child_obj dictionary in place
 */
export function processChildObj() {
	for (const key in childObj) {
		if (childObj[key].scene !== parseInt(graphicDataSceneData.postId)) {
			delete childObj[key];
		} else {
			const oldkey = String(key);
			const lastChar = oldkey.charAt(oldkey.length - 1);

			const isNumeric = /\d/.test(lastChar);

			//prevent duplicates:  For example, if there is a separate mobile icon for the icon named "whales", then in the mobile layer, that icon should be named "whales-mobile".
			if (isNumeric) {
				const newkey = childObj[key].original_name;
				childObj[newkey] = childObj[key];
				delete childObj[key];
			}
		}
	}
	//now sort by icon order
	// If you need it back as an object:
}

// /**
//  * Waits for a DOM element matching the provided selector to become available.
//  *
//  * This function returns a Promise that resolves when the DOM element matching the given `selector` is found.
//  * If the element is already present, it resolves immediately. If not, it uses a `MutationObserver` to detect when
//  * the element is added to the DOM and then resolves the Promise.
//  *
//  * @param {string} selector - The CSS selector of the DOM element to wait for.
//  * @return {Promise<Element>} - A Promise that resolves with the found DOM element.
//  *
//  * Usage:
//  * called within handleHashNavigation, used to wait for the rendering of the modal button.
//  */
// async function waitForElement(selector) {
// 	return new Promise((resolve) => {
// 		const element = document.querySelector(selector);
// 		if (element) {
// 			resolve(element);
// 		} else {
// 			const observer = new MutationObserver(() => {
// 				const element = document.querySelector(selector);
// 				if (element) {
// 					observer.disconnect();
// 					resolve(element);
// 				}
// 			});
// 			observer.observe(document.body, { childList: true, subtree: true });
// 		}
// 	});
// }

// /**
//  * Handles hash-based URL navigation. This is for when someone goes to the link for a certain figure (.../#CASheephead/1)
//  *
//  * 1. First checks if the URL has a hash, making it a figure link
//  * 2. Does some string parsing stuff to clean up the URL, from which we can extract information about the scene, icon, and tab
//  * 3. Updates new URL, gets necessary DOM elements through waitForElement and fires event handlers to open up figure
//  *
//  * @return {Promise<void>} - A Promise that resolves when navigation handling is complete.
//  *
//  * Usage:
//  * Called after init when DOMcontent loaded.
//  */
// async function handleHashNavigation() {
// 	//maybe in here check that the scene is/is not an overview
// 	if (window.location.hash) {
// 		// let tabId2 = window.location.hash.substring(1);
// 		// let modalName2 = tabId.split('/')[0];
// 		// tabId2 = tabId.replace(/\//g, '-');
// 		// console.log('tabId2', tabId2);

// 		function getTargetIdFromHash(rawHash) {
// 			let decoded = rawHash;
// 			try {
// 				decoded = decodeURIComponent(rawHash);
// 			} catch (_) {}

// 			return decoded.split("/")[0] || "";
// 		}

// 		function getTabFromHash(rawHash) {
// 			let decoded = rawHash;
// 			try {
// 			  decoded = decodeURIComponent(rawHash);
// 			} catch (_) {}

// 			if (decoded.includes('?')) {
// 				const hashWithoutQuery = decoded.split('?')[0];
// 				return hashWithoutQuery.split('/')[1] || hashWithoutQuery || '';
// 			} else {
// 				return decoded.split("/")[1] || "";
// 			}
// 		}

// 		const raw = window.location.hash.slice(1);
// 		let modalName = getTargetIdFromHash(raw);
// 		let tabId = getTabFromHash(raw);

// 		history.pushState(
// 			'',
// 			document.title,
// 			window.location.pathname + window.location.search
// 		);
// 		let modName;
// 		if (is_mobile()) {
// 			let modModal = modalName.replace(/_/g, ' ');
// 			const modModalCapitalized = modModal.replace(
// 				/\b\w/g,
// 				char => char.toUpperCase()
// 			);
// 			modName = modModalCapitalized + '-container';
// 			console.log('modModal', modModal);
// 			console.log('modName', modName);
// 		} else {
// 			modName = modalName;
// 		}

// 		console.log('modName', modName);
// 		let modalButton = await waitForElement(`#${modName}`);

// 		// Sometimes a <g tag is sent insteast of an <a tag. This break the way the modal loads. This is a good work around
// 		// if <g then change method of waiting for click, if not then proceed as normal
// 		if (modalButton.tagName.toLowerCase() === 'g') {
// 			modalButton.dispatchEvent(
// 				new MouseEvent('click', { bubbles: true, cancelable: true })
// 			);
// 		} else {
// 			modalButton.click();
// 		}

// 		let tabButton = await waitForElement(`#${modName}-${tabId}`);
// 		tabButton.click();
// 	} else {
// 	}
// }
