import { applyPlainTextPaste } from '@graphic-data/admin-utility';

// The following code changes the number of visible about boxes depending on the value of "Number of About Boxes"
displayAboutBoxes();

export function displayAboutBoxes() {
	const numAboutBoxes =
		document.getElementsByName('numberAboutBoxes')[0].value;
	let targetElement = '';
	for (let i = 10; i > numAboutBoxes; i--) {
		targetElement = 'aboutBoxMain' + i;
		document
			.getElementById(targetElement)
			.closest('.exopite-sof-field-fieldset').style.display = 'none';
		document.getElementsByName(
			'aboutBox' + i + '[aboutBoxTitle' + i + ']'
		)[0].value = '';
		if (
			document.getElementById('aboutBoxMain' + i).previousElementSibling
		) {
			document.getElementById(
				'aboutBoxMain' + i
			).previousElementSibling.innerText = '';
			document.getElementById(
				'aboutBoxDetail' + i
			).previousElementSibling.innerText = '';
		}
	}

	for (let i = 1; i <= numAboutBoxes; i++) {
		targetElement = 'aboutBoxMain' + i;
		document
			.getElementById(targetElement)
			.closest('.exopite-sof-field-fieldset').style.display = 'block';
	}
}

const aboutInfoRangeElement = document.querySelector(
	".range[data-depend-id='numberAboutBoxes']"
);
aboutInfoRangeElement.addEventListener('change', displayAboutBoxes);
// The number next to the slider: once it is typed in full, as a lower number empties the boxes after it.
aboutInfoRangeElement.nextElementSibling.addEventListener(
	'change',
	displayAboutBoxes
);

// Ensure that only plain text is pasted into the TinyMCE editors
// (aboutMain, aboutDetail, plus aboutBoxMain and aboutBoxDetail 1 through 10).
// Both applyPlainTextPaste and bindPlainTextPaste are defined in utility.js.
// Define the specific Trumbowyg editor IDs for the 'about' post type
const editorBoxType = ['aboutBoxMain', 'aboutBoxDetail'];
const aboutEditorIDs = ['aboutMain', 'aboutDetail'];
for (let i = 1; i <= 10; i++) {
	editorBoxType.forEach((element) => aboutEditorIDs.push(element + i));
}

applyPlainTextPaste(aboutEditorIDs);
