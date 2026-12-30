// These functions only fire upon editing or creating a post of Scene custom content type
import {
	redText,
	displayEntries,
	applyPlainTextPaste,
	moveTitleIntoFormFields,
} from '@graphic-data/admin-utility';

// Move the post title into the Scene Fields form so it looks like the other fields.
moveTitleIntoFormFields('Scene Title*', 'What is the title of the scene?');

// Makes title text red if it ends with an asterisk in "exopite-sof-title" elements. Also adds a line giving the meaning of red text at top of form.
document.addEventListener('DOMContentLoaded', redText);

// Hide Instance dropdown if Graphic Data is not active theme.
//document.addEventListener('DOMContentLoaded', hideInstanceDropdown);

// Initialize the number of visible scene section fields and set up TOC-related field visibility on page load.
//
// - Retrieves the current value of the "scene_section_number" field to determine how many section fields to display.
// - Calls displaySceneEntries to show/hide the appropriate number of section fields.
// - Calls tableOfContentsFieldOptions to set the initial visibility and defaults for TOC and hover color fields
//   based on the selected TOC style.
//
// This ensures the scene editor UI is correctly initialized when the page loads.
const openingSceneSections = document.getElementsByName(
	'scene_section_number'
)[0].value;
displaySceneEntries(openingSceneSections);
tableOfContentsFieldOptions();

// Initialize visibility of orphan icon color field when page loads
orphanColorFieldVisibility();

// Change visibility of orphan icon color field based upon value of field scene_orphan_icon_action
document
	.querySelector('[data-depend-id="scene_orphan_icon_action"]')
	.addEventListener('change', orphanColorFieldVisibility);

/**
 * Controls the visibility and default values of scene section and hover color fields based on the selected Table of Contents (TOC) style.
 *
 * This function dynamically shows or hides various scene section fields and hover color fields in the scene editor UI,
 * depending on whether the TOC style is set to "list" or another value. When "list" is selected, section fields are hidden,
 * the section number is set to 0, and only the global hover color fields are shown. For other TOC styles, the function
 * displays section fields and determines whether to show global or per-section hover color fields based on the value of
 * "scene_same_hover_color_sections".
 *
 * @function tableOfContentsFieldOptions
 *
 * @description
 * - Retrieves the current TOC style from the "scene_toc_style" select field.
 * - If TOC style is "list":
 *   - Sets "scene_same_hover_color_sections" to "yes" and hides its field.
 *   - Sets "scene_section_number" to 0 and hides its field.
 *   - Hides all section fields and shows only the global hover color fields.
 * - If TOC style is not "list":
 *   - Shows the "scene_same_hover_color_sections" and "scene_section_number" fields.
 *   - If "scene_same_hover_color_sections" is "no", hides global hover color fields and shows per-section hover color fields.
 *   - If "scene_same_hover_color_sections" is "yes", shows global hover color fields and hides per-section hover color fields.
 * - Calls `displaySceneEntries` to update the number of visible section fields as needed.
 *
 * @modifies
 * - The display style and values of fields named "scene_same_hover_color_sections", "scene_section_number",
 *   "scene_hover_color", "scene_hover_text_color", and per-section hover color fields in the DOM.
 *
 * @example
 * // Update field visibility when the TOC style changes:
 * tableOfContentsFieldOptions();
 *
 * Globals:
 * - Assumes the existence of fields named "scene_toc_style", "scene_same_hover_color_sections", "scene_section_number",
 *   "scene_hover_color", "scene_hover_text_color", and per-section hover color fields in the DOM.
 * - Assumes the existence of the helper function displaySceneEntries.
 */
// function to show hover color field, based on table of contents type
export function tableOfContentsFieldOptions() {
	const tocStyle = document.getElementsByName('scene_toc_style')[0].value;
	// document.getElementsByName("scene_section1[scene_section_hover_color1]")[0].parentElement.parentElement.parentElement;

	if (tocStyle === 'list') {
		document.getElementsByName('scene_same_hover_color_sections')[0].value =
			'yes';
		document.getElementsByName(
			'scene_same_hover_color_sections'
		)[0].parentElement.parentElement.style.display = 'none';
		document.getElementsByName('scene_section_number')[0].value = 0;
		displaySceneEntries(0);
		document.getElementsByName(
			'scene_section_number'
		)[0].parentElement.parentElement.style.display = 'none';
		document.getElementsByName(
			'scene_hover_color'
		)[0].parentElement.parentElement.style.display = 'block';
		document.getElementsByName(
			'scene_hover_text_color'
		)[0].parentElement.parentElement.style.display = 'block';
	} else {
		document.getElementsByName(
			'scene_same_hover_color_sections'
		)[0].parentElement.parentElement.style.display = 'block';
		document.getElementsByName(
			'scene_section_number'
		)[0].parentElement.parentElement.style.display = 'block';
		const singleColor = document.getElementsByName(
			'scene_same_hover_color_sections'
		)[0].value;
		if (singleColor === 'no') {
			document.getElementsByName(
				'scene_hover_text_color'
			)[0].parentElement.parentElement.style.display = 'none';
			document.getElementsByName(
				'scene_hover_color'
			)[0].parentElement.parentElement.style.display = 'none';
			for (let i = 1; i <= 6; i++) {
				document.getElementsByName(
					'scene_section' + i + '[scene_section_hover_color' + i + ']'
				)[0].parentElement.parentElement.parentElement.style.display =
					'block';
				document.getElementsByName(
					'scene_section' +
						i +
						'[scene_section_hover_text_color' +
						i +
						']'
				)[0].parentElement.parentElement.parentElement.style.display =
					'block';
			}
		} else {
			document.getElementsByName(
				'scene_hover_text_color'
			)[0].parentElement.parentElement.style.display = 'block';
			document.getElementsByName(
				'scene_hover_color'
			)[0].parentElement.parentElement.style.display = 'block';
			for (let i = 1; i <= 6; i++) {
				document.getElementsByName(
					'scene_section' + i + '[scene_section_hover_color' + i + ']'
				)[0].parentElement.parentElement.parentElement.style.display =
					'none';
				document.getElementsByName(
					'scene_section' +
						i +
						'[scene_section_hover_text_color' +
						i +
						']'
				)[0].parentElement.parentElement.parentElement.style.display =
					'none';
			}
		}
	}
}

/**
 * Shows or hides scene section fields based on the specified number of sections.
 *
 * This function manages the visibility and values of up to six scene section input fields in the scene editor form.
 * For each section field beyond the specified entry number, the field is hidden and its value is cleared.
 * For each section field up to and including the specified entry number, the field is shown.
 *
 * @function displaySceneEntries
 * @param {number|string} entryNumber - The number of scene section fields to display (typically 1–6).
 *
 * @description
 * - Iterates from 6 down to entry_number + 1, hiding and clearing each section title field and its associated container.
 * - Iterates from 1 up to entry_number, showing each section title field and its associated container.
 * - Ensures that only the desired number of scene section fields are visible and populated in the UI.
 *
 * @modifies
 * - The display style and value of input fields named "scene_section{n}[scene_section_title{n}]" in the DOM, where {n} is 1–6.
 * - The display style of their parent containers, which may include associated hover color fields.
 *
 * @example
 * // Show the first three scene section fields and hide the rest:
 * displaySceneEntries(3);
 *
 * Globals:
 * - Assumes the existence of input fields named "scene_section{n}[scene_section_title{n}]" in the DOM, where {n} is 1–6.
 * - Assumes the parent containers are structured such that setting their style.display property will show/hide the section fields.
 */
// function to display Scene Section fields
export function displaySceneEntries(entryNumber) {
	let targetTitleElement = '';

	for (let i = 6; i > entryNumber; i--) {
		targetTitleElement =
			'scene_section' + i + '[scene_section_title' + i + ']';
		//	console.log(target_color_element);
		document.getElementsByName(
			targetTitleElement
		)[0].parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.style.display =
			'none';
		document.getElementsByName(targetTitleElement)[0].value = '';
	}

	for (let i = 1; i <= entryNumber; i++) {
		targetTitleElement =
			'scene_section' + i + '[scene_section_title' + i + ']';
		//	target_color_element = "scene_section" + i + "[scene_section_hover_color" + i + "]";
		document.getElementsByName(
			targetTitleElement
		)[0].parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.style.display =
			'block';
	}
}

/**
 * Displays either a URL input field or an internal image upload field for a scene photo,
 * based on the selected photo location type for a given field number.
 *
 * This function toggles the visibility of the URL input and internal image upload fields
 * for a specific photo entry in the scene editor form. If the user selects "Internal" as the photo
 * location, the URL input is hidden and the internal image upload field is shown. If "External"
 * is selected, the internal image upload field is hidden and the URL input is shown. The function
 * also clears the values of the hidden fields to prevent unintended data submission.
 *
 * @function displayScenePhotoPath
 * @param {number} fieldNumber - The index of the photo field to update (typically 1–6).
 *
 * @description
 * - Determines the target select element and associated fields for the specified photo entry.
 * - Checks the selected value ("Internal" or "External") for the photo location.
 * - Shows or hides the appropriate input fields and clears the values of hidden fields.
 *
 * @modifies
 * - The display style and value of the URL input and internal image upload fields for the specified photo entry in the DOM.
 *
 * @example
 * // Show or hide the photo fields for the first photo entry based on user selection:
 * displayScenePhotoPath(1);
 *
 * Globals:
 * - Assumes the existence of form fields named "scene_photo{n}[scene_photo_location{n}]", "scene_photo{n}[scene_photo_url{n}]", and
 *   elements with data-depend-id="scene_photo_internal{n}" in the DOM, where {n} is the field number.
 */
// Function to display either URL or image under scene image link
export function displayScenePhotoPath(fieldNumber) {
	const targetElement =
		'scene_photo' +
		fieldNumber +
		'[scene_photo_location' +
		fieldNumber +
		']';
	const targetLocation = document.getElementsByName(targetElement)[0];
	const imageElement =
		'[data-depend-id="scene_photo_internal' + fieldNumber + '"]';
	const imageField = document.querySelector(imageElement);
	const urlElement =
		'scene_photo' + fieldNumber + '[scene_photo_url' + fieldNumber + ']';
	const urlField = document.getElementsByName(urlElement)[0];
	if (targetLocation.value === 'Internal') {
		urlField.value = '';
		urlField.parentElement.parentElement.style.display = 'none';
		imageField.parentElement.parentElement.style.display = 'block';
	} else if (targetLocation.value === 'External') {
		imageField.children[1].value = '';
		imageField.children[0].children[0].children[1].src = '';
		imageField.children[0].classList.add('hidden');
		imageField.parentElement.parentElement.style.display = 'none';
		urlField.parentElement.parentElement.style.display = 'block';
	}
}

//initialize entries display for info and photo entries on page load
const openingSceneInfoEntries = document.querySelector(
	".range[data-depend-id='scene_info_entries']"
).value;
displayEntries(
	openingSceneInfoEntries,
	".text-class[data-depend-id='scene_info_"
);
const openingScenePhotoEntries = document.querySelector(
	".range[data-depend-id='scene_photo_entries']"
).value;
displayEntries(
	openingScenePhotoEntries,
	".text-class[data-depend-id='scene_photo_"
);

//initialize photopath six times and also set it for onchange of dropdown
for (let i = 1; i < 7; i++) {
	displayScenePhotoPath(i);
	const targetPhotoElementSelector =
		'select[name="scene_photo' + i + '[scene_photo_location' + i + ']"]';
	const targetPhotoElement = document.querySelector(
		targetPhotoElementSelector
	);
	targetPhotoElement.addEventListener('change', function () {
		displayScenePhotoPath(i);
	});
}

document
	.querySelector('select[name="scene_toc_style"]')
	.addEventListener('change', function () {
		tableOfContentsFieldOptions();
	});

document
	.querySelector('select[name="scene_same_hover_color_sections"]')
	.addEventListener('change', function () {
		tableOfContentsFieldOptions();
	});

document
	.querySelector('select[name="scene_section_number"]')
	.addEventListener('change', function () {
		const sceneSectionCount = document.getElementsByName(
			'scene_section_number'
		)[0].value;
		displaySceneEntries(sceneSectionCount);
	});

document
	.querySelector('select[name="scene_toc_style"]')
	.addEventListener('change', function () {
		tableOfContentsFieldOptions();
	});

// Add on change event handlers to the two "scene info number" entry fields
const sceneInfoRangeElement = document.querySelector(
	".range[data-depend-id='scene_info_entries']"
);
sceneInfoRangeElement.addEventListener('change', function () {
	const numberOfSceneInfoEntries = sceneInfoRangeElement.value;
	displayEntries(
		numberOfSceneInfoEntries,
		".text-class[data-depend-id='scene_info_"
	);
});

const sceneInfoRangeElement2 = sceneInfoRangeElement.nextElementSibling;
sceneInfoRangeElement2.addEventListener('change', function () {
	const numberOfSceneInfoEntries2 = sceneInfoRangeElement2.value;
	displayEntries(
		numberOfSceneInfoEntries2,
		".text-class[data-depend-id='scene_info_"
	);
});

// Add on change event handlers to the two "scene photo number" entry fields
const scenePhotoRangeElement = document.querySelector(
	".range[data-depend-id='scene_photo_entries']"
);
scenePhotoRangeElement.addEventListener('change', function () {
	const numberOfScenePhotoEntries = scenePhotoRangeElement.value;
	displayEntries(
		numberOfScenePhotoEntries,
		".text-class[data-depend-id='scene_photo_"
	);
});

const scenePhotoRangeElement2 = scenePhotoRangeElement.nextElementSibling;
scenePhotoRangeElement2.addEventListener('change', function () {
	const numberOfScenePhotoEntries2 = scenePhotoRangeElement2.value;
	displayEntries(
		numberOfScenePhotoEntries2,
		".text-class[data-depend-id='scene_photo_"
	);
});

const rangeElement = document.querySelector(
	".range[data-depend-id='scene_photo_entries']"
);
rangeElement.addEventListener('change', function () {
	const numberOfSceneInfoEntries = rangeElement.value;
	displayEntries(
		numberOfSceneInfoEntries,
		".text-class[data-depend-id='scene_photo_"
	);
});

/**
 * Controls the visibility of the "scene_orphan_icon_color" field based on the selected orphan icon action.
 *
 * This function shows or hides the color picker field for orphan icons in the scene editor form,
 * depending on the value selected in the "scene_orphan_icon_action" dropdown. If the action is set to "color",
 * the color field is displayed; otherwise, it is hidden.
 *
 * @function orphanColorFieldVisibility
 *
 * @description
 * - Retrieves the value of the "scene_orphan_icon_action" select field.
 * - If the value is "color", shows the "scene_orphan_icon_color" field.
 * - If the value is not "color", hides the "scene_orphan_icon_color" field.
 *
 * @modifies
 * - The display style of the field named "scene_orphan_icon_color" in the DOM.
 *
 * @example
 * // Update the visibility of the orphan icon color field when the action changes:
 * orphanColorFieldVisibility();
 *
 * Globals:
 * - Assumes the existence of form fields named "scene_orphan_icon_action" and "scene_orphan_icon_color" in the DOM.
 */
// make the field scene_orphan_icon_color visible or not visible based upon the value for the field scene_orphan_icon_action
export function orphanColorFieldVisibility() {
	const iconOrphanAction = document.getElementsByName(
		'scene_orphan_icon_action'
	)[0].value;
	if (iconOrphanAction === 'color') {
		document.getElementsByName(
			'scene_orphan_icon_color'
		)[0].parentElement.parentElement.style.display = 'block';
	} else {
		document.getElementsByName(
			'scene_orphan_icon_color'
		)[0].parentElement.parentElement.style.display = 'none';
	}
}

// Ensure that only plain text is pasted into the TinyMCE editor
// (scene_tagline).
// Both applyPlainTextPaste and bindPlainTextPaste are defined in utility.js.
document.addEventListener('DOMContentLoaded', function () {
	const sceneEditorIds = ['scene_tagline'];
	applyPlainTextPaste(sceneEditorIds);
});
