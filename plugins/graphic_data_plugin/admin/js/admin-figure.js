import { getModalTabOrder } from '../../includes/modals/js/tab-order.js';
import { checkIfFileExistsAndLoadJson } from '@graphic-data/file-upload';

import {
	replaceFieldValuesWithTransientValues,
	redText,
	displayEntries,
	applyPlainTextPaste,
	moveTitleIntoFormFields,
} from '@graphic-data/admin-utility';

// the last stop in the field validation process (if needed)
replaceFieldValuesWithTransientValues();

// Move the post title into the form so it looks like the other fields.
moveTitleIntoFormFields('Figure Post Title*', 'What is the post title for the figure? Note that this title is for internal use only and will not be seen by site viewers. There is a separate Figure Title field, below, that will be seen by site viewers.');

run_admin_figures();

function run_admin_figures() {
	groupFigureTitleFormatting();
	displayCorrectImageField();
	let jsonColumns;
	let fieldLabelNumber;
	let fieldValueSaved;
	redText();

	// Hide the parent element of the "figure_interactive_arguments" and the "figure_interactive_args_rendered" field
	document.getElementsByName(
		'figure_interactive_arguments'
	)[0].parentElement.parentElement.style.display = 'none';

	document.getElementsByName(
		'figure_interactive_args_rendered'
	)[0].parentElement.parentElement.style.display = 'none';

	document.getElementsByName(
		'figure_iframe_code'
	)[0].parentElement.parentElement.style.display = 'none';

	/**
	 * Updates the figure scene, modal, and tab options dynamically when the figure instance changes.
	 * Fetches data from the REST API and populates the dropdowns accordingly.
	 */
	function figureInstanceChange() {
		const protocol = window.location.protocol; // Get the current protocol (e.g., http or https)
		const host = window.location.host; // Get the current host (e.g., domain name)
		const figureInstance = document.getElementsByName('location')[0].value;
		const restScene =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/scene?_fields=id,title&orderby=title&order=asc&per_page=100&scene_location=' +
			figureInstance;

		// Fetch scene data from the REST API
		fetch(restScene)
			.then((response) => response.json())
			.then((data) => {
				// Update the "figure_scene" dropdown with fetched scene data
				const figureScene =
					document.getElementsByName('figure_scene')[0];
				figureScene.value = ' ';
				figureScene.innerHTML = '';
				const optionScene1 = document.createElement('option');
				optionScene1.text = ' ';
				optionScene1.value = '';
				figureScene.add(optionScene1);

				// Populate the dropdown with scene options
				data.forEach((targetRow) => {
					const optionScene = document.createElement('option');
					optionScene.value = targetRow.id;
					const tmp = document.createElement('textarea');
					tmp.innerHTML = targetRow.title.rendered;
					optionScene.text = tmp.value;
					figureScene.appendChild(optionScene);
				});

				// Reset and update the "figure_modal" dropdown
				const figureModal =
					document.getElementsByName('figure_modal')[0];
				figureModal.value = ' ';
				figureModal.innerHTML = '';
				const optionModal = document.createElement('option');
				optionModal.text = ' ';
				optionModal.value = '';
				figureModal.add(optionModal);

				// Reset and update the "figure_tab" dropdown
				const figureTab = document.getElementsByName('figure_tab')[0];
				figureTab.value = ' ';
				figureTab.innerHTML = '';
				const optionTab = document.createElement('option');
				optionTab.text = ' ';
				optionTab.value = '';
				figureTab.add(optionTab);
			})
			// Log any errors that occur during the fetch process
			.catch((err) => {
				console.error(err);
			});
	}

	// reset icons on scene change
	function figureSceneChange() {
		const protocol = window.location.protocol;
		const host = window.location.host;
		const figureScene = document.getElementsByName('figure_scene')[0].value;

		//FIX: the REST API for modal is retrieving all records even when icon_function and modal_scene are set for some reason
		// CHECK - THIS IS FIXED I THINK?
		const restModal =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/modal?_fields=id,title,modal_scene,icon_function&orderby=title&order=asc&per_page=100&modal_scene=' +
			figureScene;
		fetch(restModal)
			.then((response) => response.json())
			.then((data) => {
				const figureModal =
					document.getElementsByName('figure_modal')[0];
				figureModal.value = ' ';
				figureModal.innerHTML = '';
				const optionIcon1 = document.createElement('option');
				optionIcon1.text = ' ';
				optionIcon1.value = '';
				figureModal.add(optionIcon1);

				data.forEach((targetRow) => {
					if (
						targetRow.icon_function == 'Modal' &&
						targetRow.modal_scene == figureScene
					) {
						const optionIcon = document.createElement('option');
						const tempTitleDiv = document.createElement('div');
						tempTitleDiv.innerHTML = targetRow.title.rendered;
						optionIcon.value = targetRow.id;

						const tmp = document.createElement('textarea');
						tmp.innerHTML = targetRow.title.rendered;
						optionIcon.text = tmp.value;
						//optionIcon.text = tempTitleDiv.textContent;
						figureModal.appendChild(optionIcon);
					}
				});
				const figureTab = document.getElementsByName('figure_tab')[0];
				figureTab.value = ' ';
				figureTab.innerHTML = '';
				const optionTab = document.createElement('option');
				optionTab.text = ' ';
				optionTab.value = '';
				figureTab.add(optionTab);
			})
			.catch((err) => {
				console.error(err);
			});
	}

	/**
	 * Resets the tabs in the figure modal when the icon is changed.
	 * Fetches modal data from the REST API and updates the tab options dynamically.
	 */
	function figureIconChange() {
		const figureModal = document.getElementsByName('figure_modal')[0].value;
		const protocol = window.location.protocol;
		const host = window.location.host;
		const restModal =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/modal/' +
			figureModal +
			'?per_page=100';

		fetch(restModal)
			.then((response) => response.json())
			.then((data) => {
				// Clear existing tab options
				const figureTab = document.getElementsByName('figure_tab')[0];
				figureTab.value = ' ';
				figureTab.innerHTML = '';

				// Add default "Tabs" option
				const optionTab = document.createElement('option');
				optionTab.text = ' ';
				optionTab.value = '';
				figureTab.add(optionTab);

				if (figureModal != ' ' && figureModal != '') {
					let targetField = '';
					for (const i of getModalTabOrder(data.modal_tab_order, data.modal_tab_number)) {
						targetField = 'modal_tab_title' + i;
						if (data[targetField] != '') {
							const optionTitleTab =
								document.createElement('option');
							const tmp = document.createElement('textarea');
							tmp.innerHTML = data[targetField];
							optionTitleTab.text = tmp.value;
							//optionTitleTab.text = data[targetField];
							optionTitleTab.value = i;
							figureTab.appendChild(optionTitleTab);
						}
					}
				}
			})
			.catch((err) => {
				console.error(err);
			});
	}

	/**
	 * Dynamically displays the correct image field based on the selected image type.
	 * Handles the visibility of fields for "Internal", "External", "Interactive", and "Code" image types.
	 */
	// Should the image be an external URL or an internal URL? Show the relevant fields either way
	function displayCorrectImageField() {
		// Get the selected image type from the "figure_path" dropdown
		const imageType = document.getElementsByName('figure_path')[0].value;

		// Select the nested container with class "exopite-sof-field-ace_editor"
		const codeContainer = document.querySelector(
			'.exopite-sof-field-ace_editor'
		);

		// Select the nested container with class "exopite-sof-field-upload"
		const uploadFileContainer = document.querySelector(
			'.exopite-sof-field-upload'
		);

		// Select the nested container with class ".exopite-sof-btn.figure_preview"
		const figure_interactive_settings = document.querySelector(
			'.exopite-sof-field.exopite-sof-field-button'
		); // Add an ID or a unique class

		// The options framework also inserts a hidden input with this name.
		const checkbox = document.querySelector(
			'input[type="checkbox"][name="figure_internal_url_checkbox"]'
		);

		const urlField = document.getElementsByName('figure_internal_url')[0];

		const figure_interactive_settings2 =
			Array.from(
				document.querySelectorAll(
					'.exopite-sof-field.exopite-sof-field-button'
				)
			).find((el) => {
				const h4 = el.querySelector(
					'h4.exopite-sof-title, .exopite-sof-title h4'
				);
				return (
					h4 &&
					h4.textContent.trim().replace(/\s+/g, ' ') ===
						'Interactive Figure Settings'
				);
			}) || null;

		// const figure_image_field = //document.querySelectorAll('.exopite-sof-field.exopite-sof-field-image')
		// Array.from(document.querySelectorAll('.exopite-sof-field.exopite-sof-field-image'))
		//     .find(el => {
		//     const h4 = el.querySelector('h4.exopite-sof-title, .exopite-sof-title h4');
		//     return h4 && h4.textContent.trim().replace(/\s+/g, ' ') === 'Figure image*';
		//     }) || null;

		// Handle the visibility of fields based on the selected image type
		switch (imageType) {
			case 'Internal':
				//Show the fields we want to see
				document.getElementsByName(
					'figure_image'
				)[0].parentElement.parentElement.parentElement.style.display =
					'block';

				checkbox.parentElement.parentElement.parentElement.style.display = 'block';

				//Hide the fields we do not want to see
				urlField.parentElement.parentElement.style.display = 'none';
				codeContainer.style.display = 'none';
				uploadFileContainer.style.display = 'none';

				if (!window.location.href.includes('post-new.php')) {
					figure_interactive_settings.style.display = 'none';
				}

				document.getElementsByName(
					'figure_external_alt'
				)[0].parentElement.parentElement.style.display = 'none';
				document.getElementsByName('figure_external_alt')[0].value = '';
				document.getElementsByName(
					'figure_external_url'
				)[0].parentElement.parentElement.style.display = 'none';
				document.getElementsByName('figure_external_url')[0].value = '';

				document.querySelectorAll(
					'[data-depend-id="figure_preview"]'
				)[0].parentElement.parentElement.style.display = 'block';

				function toggleInternalUrl() {
					urlField.parentElement.parentElement.style.display =
						checkbox.checked ? 'block' : 'none';
				}

				checkbox.addEventListener('change', toggleInternalUrl);
				toggleInternalUrl();
				break;

			case 'External':
				//Show the fields we want to see
				document.getElementsByName(
					'figure_external_alt'
				)[0].parentElement.parentElement.style.display = 'block';
				document.getElementsByName(
					'figure_external_url'
				)[0].parentElement.parentElement.style.display = 'block';

				//Hide the fields we do not want to see
				checkbox.parentElement.parentElement.parentElement.style.display = 'none';
				urlField.parentElement.parentElement.style.display = 'none';
				codeContainer.style.display = 'none';
				uploadFileContainer.style.display = 'none';
				if (!window.location.href.includes('post-new.php')) {
					figure_interactive_settings.style.display = 'none';
				}
				document.getElementsByName(
					'figure_image'
				)[0].parentElement.parentElement.parentElement.style.display =
					'none';
				document.getElementsByName('figure_image')[0].value = '';

				document.querySelectorAll(
					'[data-depend-id="figure_preview"]'
				)[0].parentElement.parentElement.style.display = 'block';
				break;

			case 'Interactive':
				//Show the fields we want to see
				codeContainer.style.display = 'none';
				checkbox.parentElement.parentElement.parentElement.style.display = 'none';
				urlField.parentElement.parentElement.style.display = 'none';
				uploadFileContainer.style.display = ['Image Carousel', 'Image Comparison Slider'].includes(document.getElementById('graphType')?.value) ? 'none' : 'block';
				figure_interactive_settings.style.display = 'block';

				//Hide the fields we do not want to see and show the fields we want to see
				document.getElementsByName(
					'figure_external_alt'
				)[0].parentElement.parentElement.style.display = 'none';
				document.getElementsByName('figure_external_alt')[0].value = '';
				document.getElementsByName(
					'figure_external_url'
				)[0].parentElement.parentElement.style.display = 'none';
				document.getElementsByName('figure_external_url')[0].value = '';

				//figure_image_field.style.display = "none";
				document.getElementsByName(
					'figure_image'
				)[0].parentElement.parentElement.parentElement.style.display =
					'none';
				document.getElementsByName('figure_image')[0].value = '';

				document.querySelectorAll(
					'[data-depend-id="figure_preview"]'
				)[0].parentElement.parentElement.style.display = 'block';
				break;

			case 'Code':
				//Show the fields we want to see
				codeContainer.style.display = 'block';

				//Hide the fields we do not want to see
				checkbox.parentElement.parentElement.parentElement.style.display = 'none';
				urlField.parentElement.parentElement.style.display = 'none';
				uploadFileContainer.style.display = 'none';
				if (!window.location.href.includes('post-new.php')) {
					figure_interactive_settings.style.display = 'none';
				}
				document.getElementsByName(
					'figure_image'
				)[0].parentElement.parentElement.parentElement.style.display =
					'none';
				document.getElementsByName(
					'figure_external_url'
				)[0].parentElement.parentElement.style.display = 'none';
				document.getElementsByName(
					'figure_external_alt'
				)[0].parentElement.parentElement.style.display = 'none';

				document.querySelectorAll(
					'[data-depend-id="figure_preview"]'
				)[0].parentElement.parentElement.style.display = 'block';

				//figure_image_field.style.display = "none";
				// document.getElementsByName("figure_image")[0].parentElement.parentElement.parentElement.style.display = "none";
				// document.getElementsByName("figure_image")[0].value = "";
				break;
		}
	}
	// Add event listeners to dynamically update fields based on user interactions
	document
		.getElementsByName('figure_path')[0]
		.addEventListener('change', displayCorrectImageField);
	document
		.getElementsByName('figure_modal')[0]
		.addEventListener('change', figureIconChange);
	document
		.getElementsByName('figure_scene')[0]
		.addEventListener('change', figureSceneChange);
	document
		.getElementsByName('location')[0]
		.addEventListener('change', figureInstanceChange);

	// Load the interactive figure settings if an uploaded file exists
	checkIfFileExistsAndLoadJson();

}

function groupFigureTitleFormatting() {
	const titleRow = document
		.querySelector('input[name="figure_title"]')
		?.closest('.exopite-sof-field');
	const formattingRows = [
		'select[name="figure_title_alignment"]',
		'input[name="figure_title_bold"]',
		'input[name="figure_title_large"]',
	].map((selector) =>
		document.querySelector(selector)?.closest('.exopite-sof-field')
	);

	if (!titleRow || formattingRows.some((row) => !row)) {
		return;
	}

	const details = document.createElement('details');
	details.className = 'gd-figure-title-formatting';
	const summary = document.createElement('summary');
	summary.textContent = 'Figure Title Formatting';
	details.append(summary, ...formattingRows);
	titleRow.after(details);
}

// Ensure that only plain text is pasted into the TinyMCE editors
// (figure_caption_short, figure_caption_long).
// Both applyPlainTextPaste and bindPlainTextPaste are defined in utility.js.
document.addEventListener('DOMContentLoaded', function () {
	const figureEditorIds = ['figure_caption_short', 'figure_caption_long'];

	if (typeof applyPlainTextPaste === 'function') {
		applyPlainTextPaste(figureEditorIds);
	} else {
		console.error(
			'Trouble with plain-text paste in TinyMCE fields: applyPlainTextPaste not found. Ensure utility.js is loaded correctly.'
		);
	}
});

// //this is for rendering figure and saving them into an html file when the save button is hit. 
// (function () {
// 	// Only run on WordPress post edit screens
// 	if (!window.location.pathname.includes('post.php')) return;
  
// 	// Create hidden container if it doesn't exist
// 	let previewDiv = document.getElementById('figure-preview-container');
// 	if (!previewDiv) {
// 	  previewDiv = document.createElement('div');
// 	  previewDiv.id = 'figure-preview-container';
// 	  previewDiv.style.display = 'none';
// 	  document.body.appendChild(previewDiv);
// 	}
  
// 	// Get the Save/Publish button
// 	const saveBtn = document.getElementById('publish');
// 	if (!saveBtn) return;
  
// 	saveBtn.addEventListener('click', function (event) {
// 	  console.log('Save button clicked on post.php');
  
// 	  // Make sure savedFigure exists
// 	  if (!window.savedFigure) {
// 		console.warn('No savedFigure object found');
// 		return;
// 	  }
  
// 	  // Render the Plotly graph into the hidden div
// 	  Plotly.react(
// 		previewDiv,
// 		window.savedFigure.data,
// 		window.savedFigure.layout,
// 		window.savedFigure.config
// 	  );
  
// 	  // Generate HTML from the savedFigure object
// 	  const figureID = 'plotly-preview-' + window.savedFigure.id;
// 	  const htmlContent = `
//   <!doctype html>
//   <html>
//   <head>
//   <meta charset="utf-8">
//   <title>Plotly Embed</title>
//   <style>
//   html, body { width:100%; height:100%; margin:0; padding:0; }
//   #${figureID} { width:100%; height:500px; }
//   </style>
//   </head>
//   <body>
//   <div id="${figureID}"></div>
//   <script src="https://cdn.plot.ly/plotly-2.35.2.min.js"></script>
//   <script>
// 	const fig = ${JSON.stringify(window.savedFigure)};
// 	Plotly.react(document.getElementById("${figureID}"), fig.data, fig.layout, fig.config);
//   </script>
//   </body>
//   </html>
// 	  `;
  
// 	  // Send the HTML to your PHP handler via AJAX
// 	  const formData = new FormData();
// 	  formData.append('action', 'custom_file_upload');
// 	  formData.append('post_id', window.savedFigure.id);
// 	  formData.append('figure_nonce', my_ajax_obj.nonce);
// 	  formData.append(
// 		'uploaded_file',
// 		new Blob([htmlContent], { type: 'text/html' }),
// 		`plotly-${window.savedFigure.id}.html`
// 	  );
  
// 	  fetch(my_ajax_obj.ajax_url, {
// 		method: 'POST',
// 		body: formData,
// 		credentials: 'same-origin'
// 	  })
// 		.then(r => r.json())
// 		.then(result => {
// 		  if (result.success) {
// 			console.log('HTML saved on server:', result.data.path);
// 		  } else {
// 			console.error('Error saving HTML:', result.data.message);
// 		  }
// 		})
// 		.catch(err => console.error('AJAX error saving HTML:', err));
// 	});
//   })();
