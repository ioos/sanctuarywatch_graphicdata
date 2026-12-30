// These functions only fire upon editing or creating a post of Instance custom content type

import {
	redText,
	applyPlainTextPaste,
	moveTitleIntoFormFields,
} from '@graphic-data/admin-utility';

// Move the post title into the form so it looks like the other fields.
moveTitleIntoFormFields(
	'Instance Title*',
	'What is the title of the instance?'
);

// Makes title text red if it ends with an asterisk in "exopite-sof-title" elements. Also adds a line giving the meaning of red text at top of form.
document.addEventListener('DOMContentLoaded', redText);

displayLegacyContentField();

displayFooterEntries();
document
	.querySelector('[data-depend-id="instance_footer_columns"]')
	.addEventListener('change', displayFooterEntries);
document
	.querySelector('[data-depend-id="instance_footer_columns"]')
	.nextElementSibling.addEventListener('change', displayFooterEntries);

// should the "legacy content url" field be shown?
export function displayLegacyContentField() {
	const legacyContent = document.getElementsByName(
		'instance_legacy_content'
	)[0].value;
	if (legacyContent === 'no') {
		document.getElementsByName(
			'instance_legacy_content_url'
		)[0].parentElement.parentElement.style.display = 'none';
		document.getElementsByName('instance_legacy_content_url')[0].value = '';
	} else {
		document.getElementsByName(
			'instance_legacy_content_url'
		)[0].parentElement.parentElement.style.display = 'block';
	}
}

document
	.querySelector('select[name="instance_legacy_content"]')
	.addEventListener('change', displayLegacyContentField);

// Show relevant footer entries
export function displayFooterEntries() {
	const footerColumnNumber = document.getElementsByName(
		'instance_footer_columns'
	)[0].value;
	for (let i = 3; i > footerColumnNumber; i--) {
		const targetTextTitle =
			'instance_footer_column' +
			i +
			'[instance_footer_column_title' +
			i +
			']';
		const targetTextTitleDiv =
			document.getElementsByName(targetTextTitle)[0];
		targetTextTitleDiv.value = '';
		const targetTextContent =
			'instance_footer_column' +
			i +
			'[instance_footer_column_content' +
			i +
			']';
		const targetTextContentDiv =
			document.getElementsByName(targetTextContent)[0];

		// Update the hidden textarea
		targetTextContentDiv.value = '';

		// Find the corresponding visual editor
		// Look for the .trumbowyg-editor that's a sibling of this textarea
		const trumbowygBox = targetTextContentDiv.closest('.trumbowyg-box');
		const visualEditor = trumbowygBox
			? trumbowygBox.querySelector(
					'.trumbowyg-editor[contenteditable="true"]'
				)
			: null;

		if (visualEditor) {
			visualEditor.innerHTML = '';
			// Trigger events to ensure synchronization
			visualEditor.dispatchEvent(new Event('input', { bubbles: true }));
			visualEditor.dispatchEvent(new Event('keyup', { bubbles: true }));
		}
		targetTextTitleDiv.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.style.display =
			'none';
	}

	for (let i = 1; i <= footerColumnNumber; i++) {
		const targetTextTitle =
			'instance_footer_column' +
			i +
			'[instance_footer_column_title' +
			i +
			']';
		const targetTextTitleDiv =
			document.getElementsByName(targetTextTitle)[0];
		targetTextTitleDiv.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.style.display =
			'block';
	}
}

// Ensure that only plain text is pasted into the TinyMCE editors
// (instance_footer_column_content1 through instance_footer_column_content3).
// Both applyPlainTextPaste and bindPlainTextPaste are defined in utility.js.
document.addEventListener('DOMContentLoaded', function () {
	const instanceEditorIds = [
		'instance_footer_column_content1',
		'instance_footer_column_content2',
		'instance_footer_column_content3',
	];
	applyPlainTextPaste(instanceEditorIds);
});
