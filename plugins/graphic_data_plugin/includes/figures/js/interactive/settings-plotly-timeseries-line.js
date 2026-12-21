// ---- globals used across your helpers
const jsonColumns = {};
let fieldValueSaved;

//Hide the Line Graph (Time Series) Arguments Editor row on load
document.addEventListener('DOMContentLoaded', function () {
	const row = document
		.getElementById('interactive_line_arguments_editor')
		.closest('tr');
	if (row) {
		row.style.display = 'none';
	}
});

// ====== Your functions (lightly tidied/safe-guarded) ======
async function loadJson(targetContainer) {
	// Only build GUI if we actually have columns
	const lengthJsonColumns = Object.keys(jsonColumns).length;
	if (lengthJsonColumns === 0) {
		// Clear any existing GUI
		const existing = document.getElementById('graphGUI');
		if (existing && existing.parentNode) {
			existing.parentNode.removeChild(existing);
		}

		// Create the GUI wrapper
		const targetElement = targetContainer;
		const newDiv = document.createElement('div');
		newDiv.id = 'graphGUI';
		newDiv.classList.add('container', 'graphGUI');

		// Label + select
		const labelGraphType = document.createElement('label');
		labelGraphType.setAttribute('for', 'graphType');
		labelGraphType.innerHTML = 'Graph Type';
		labelGraphType.style.display = 'none';

		const selectGraphType = document.createElement('select');
		selectGraphType.id = 'graphType';
		selectGraphType.name = 'plotFields';

		const optLine = new Option(
			'Plotly line graph (time series)',
			'Plotly line graph (time series)'
		);
		selectGraphType.append(optLine);

		selectGraphType.style.display = 'none';

		//Pull saved interactive args (if any)
		// const iaEl = <?php echo json_encode($interactive_line_arguments_value); ?>;
		const iaEl = document.getElementById('interactive_line_arguments_value')
			.dataset.value;
		const interactiveArguments = iaEl ? iaEl : '';

		//Restore saved selection (uses your own fill/log helpers)

		if (typeof fillFormFieldValues === 'function') {
			fieldValueSaved = fillFormFieldValues(selectGraphType.id);
			if (fieldValueSaved !== undefined) {
				selectGraphType.value = fieldValueSaved;
			}
		}

		// Layout
		const row = document.createElement('div');
		row.classList.add('row', 'fieldPadding');
		const col1 = document.createElement('div');
		col1.classList.add('col-3');
		const col2 = document.createElement('div');
		col2.classList.add('col');

		col1.appendChild(labelGraphType);
		col2.appendChild(selectGraphType);
		row.append(col1, col2);
		newDiv.append(row);

		targetElement.appendChild(newDiv);

		//Write button values is the fields do not have any saved values.
		if (
			(fieldValueSaved === undefined && interactiveArguments === '') ||
			interactiveArguments === undefined
		) {
			defaultLineParameterFields(jsonColumns, interactiveArguments);
			logFormFieldValues();
		}

		//Trigger secondaries if saved
		if (fieldValueSaved !== undefined) {
			secondaryGraphFields(interactiveArguments);
		}
	}
}

function secondaryGraphFields(interactiveArguments) {
	// Remove existing secondary fields wrapper if present
	const secondaryGraphDiv = document.getElementById('secondaryGraphFields');
	if (secondaryGraphDiv && secondaryGraphDiv.parentNode) {
		secondaryGraphDiv.parentNode.removeChild(secondaryGraphDiv);
	}

	clearPreviousGraphFields();
	defaultLineParameterFields(jsonColumns, interactiveArguments);
}

function clearPreviousGraphFields() {
	const assignColumnsToPlot = document.getElementById('assignColumnsToPlot');
	if (assignColumnsToPlot && assignColumnsToPlot.parentNode) {
		assignColumnsToPlot.parentNode.removeChild(assignColumnsToPlot);
	}
}

/**
 * Logs the values of form fields (inputs, selects, etc.) associated with
 * JavaScript figure parameters to a hidden input field, so that they are saved in the WordPress database.
 * This function finds all elements with the name "plotFields",
 * extracts their ID and value, and stores them as a JSON string in the
 * "figure_interactive_arguments" field.
 *
 * @function logFormFieldValues
 * Listens for `change` events.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotFields" id="xAxisTitle" value="Date">
 * // <input type="hidden" name="figure_interactive_arguments" value="">
 * logFormFieldValues(); // After a change to one of the above plotFields, the hidden input will be updated
 */
function logFormFieldValues() {
	const allFields = document.getElementsByName('plotFields');
	const fieldValues = [];
	allFields.forEach((uniqueField) => {
		fieldValues.push([uniqueField.id, uniqueField.value]);
	});
	document.getElementById('interactive_line_arguments_editor').value =
		JSON.stringify(fieldValues);
}

/**
 * Fills in the values of form fields associated with JavaScript figure
 * parameters. It retrieves the values from the hidden
 * "figure_interactive_arguments" field and populates the corresponding
 * form fields.
 *
 * @function fillFormFieldValues
 * @param {string} elementID - The ID of the form field to fill.
 * @return {string|undefined} The value of the form field if found, or
 *   `undefined` if the field or its value is not found.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotFields" id="xAxisTitle" value="">
 * // <input type="hidden" name="figure_interactive_arguments" value="[['xAxisTitle', 'Date'], ['yAxisTitle', 'Value']]">
 * const xAxisTitle = fillFormFieldValues('xAxisTitle'); // xAxisTitle will be set to "Date"
 */
function fillFormFieldValues(elementID) {
	// const interactiveFields = <?php echo json_encode($interactive_line_arguments_value); ?>; //only for php scripts
	try {
		const interactiveFields = document.getElementById(
			'interactive_line_arguments_value'
		).dataset.value;
		if (
			interactiveFields !== '' &&
			interactiveFields !== null &&
			interactiveFields !== undefined
		) {
			const resultJSON = Object.fromEntries(
				JSON.parse(interactiveFields)
			);
			if (
				resultJSON[elementID] !== null &&
				resultJSON[elementID] !== undefined &&
				resultJSON[elementID] !== ''
			) {
				return resultJSON[elementID];
			}
		}
	} catch {
		const interactiveFields = document.getElementById(
			'interactive_line_arguments_editor'
		).value;
		if (
			interactiveFields !== '' &&
			interactiveFields !== null &&
			interactiveFields !== undefined
		) {
			const resultJSON = Object.fromEntries(
				JSON.parse(interactiveFields)
			);
			if (
				resultJSON[elementID] !== null &&
				resultJSON[elementID] !== undefined &&
				resultJSON[elementID] !== ''
			) {
				return resultJSON[elementID];
			}
		}
	}
}

function defaultLineParameterFields(lineColumns, interactiveArguments) {
	const newDiv = document.createElement('div');
	newDiv.id = 'secondaryGraphFields';
	const targetElement = document.getElementById('graphGUI');

	//Add checkboxes for showgrid
	const features = ['showGrid', 'graphTicks'];
	const featureNames = [
		'Show X&Y Lines on Grid',
		'Remove Outside Graph Ticks',
	];
	for (let i = 0; i < features.length; i++) {
		const feature = features[i];
		const featureName = featureNames[i];

		const fieldRow = document.createElement('div');
		fieldRow.classList.add('row', 'fieldPadding');

		const fieldLabelColumn = document.createElement('div');
		fieldLabelColumn.classList.add('col-3');
		const fieldInputColumn = document.createElement('div');
		fieldInputColumn.classList.add('col');

		const label = document.createElement('label');
		label.htmlFor = feature;
		label.innerHTML = `${featureName}`;
		const checkbox = document.createElement('input');
		checkbox.type = 'checkbox';
		checkbox.id = feature;
		checkbox.name = 'plotFields';

		const savedFieldValue = fillFormFieldValues(
			checkbox.id,
			interactiveArguments
		);
		checkbox.value = savedFieldValue === 'on' ? 'on' : '';
		checkbox.checked = savedFieldValue === 'on';

		// Toggle visibility dynamically
		checkbox.addEventListener('change', function () {
			checkbox.value = checkbox.checked ? 'on' : '';
			logFormFieldValues();
		});

		fieldLabelColumn.appendChild(label);
		fieldInputColumn.appendChild(checkbox);
		fieldRow.append(fieldLabelColumn, fieldInputColumn);
		newDiv.append(fieldRow);
	}

	//X Axis Date Format
	const labelSelectXAxisFormat = document.createElement('label');
	labelSelectXAxisFormat.htmlFor = 'XAxisFormat';
	labelSelectXAxisFormat.innerHTML = 'X Axis Date Format';
	const selectXAxisFormat = document.createElement('select');
	selectXAxisFormat.id = 'XAxisFormat';
	selectXAxisFormat.name = 'plotFields';
	selectXAxisFormat.addEventListener('change', function () {
		logFormFieldValues();
	});

	const dateFormats = ['YYYY', 'YYYY-MM-DD'];

	dateFormats.forEach((dateFormat) => {
		const selectXAxisFormatOption = document.createElement('option');
		selectXAxisFormatOption.value = dateFormat;
		selectXAxisFormatOption.innerHTML = dateFormat;
		selectXAxisFormat.appendChild(selectXAxisFormatOption);
	});
	fieldValueSaved = fillFormFieldValues(
		selectXAxisFormat.id,
		interactiveArguments
	);
	if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
		selectXAxisFormat.value = fieldValueSaved;
	}

	const newRow = document.createElement('div');
	newRow.classList.add('row', 'fieldPadding');
	const newColumn1 = document.createElement('div');
	newColumn1.classList.add('col-3');
	const newColumn2 = document.createElement('div');
	newColumn2.classList.add('col');

	newColumn1.appendChild(labelSelectXAxisFormat);
	newColumn2.appendChild(selectXAxisFormat);
	newRow.append(newColumn1, newColumn2);
	newDiv.append(newRow);

	targetElement.appendChild(newDiv);

	// Run display line fields
	displayLineFields(14, lineColumns, interactiveArguments); //set the number of lines here
}

// generate the form fields needed for users to indicate preferences for how a figure should appear
function displayLineFields(numLines, lineColumns, interactiveArguments) {
	const assignColumnsToPlot = document.getElementById('assignColumnsToPlot');
	// If the element exists
	if (assignColumnsToPlot) {
		// Remove the scene window
		assignColumnsToPlot.parentNode.removeChild(assignColumnsToPlot);
	}

	if (numLines > 0) {
		const newDiv = document.createElement('div');
		newDiv.id = 'assignColumnsToPlot';

		const fieldLabels = [['XAxis', 'X Axis Column']];
		for (let i = 1; i <= numLines; i++) {
			fieldLabels.push(['Line' + i, 'Line ' + i + ' Column']);
		}

		fieldLabels.forEach((fieldLabel) => {
			//Select the data source from dropdown menu
			//labelSelectColumn.htmlFor = fieldLabel[0];
			//labelSelectColumn.innerHTML = fieldLabel[1];

			let newRow = document.createElement('div');
			newRow.classList.add('row', 'fieldPadding');

			let fieldLabelNumber;
			if (fieldLabel[0] !== 'XAxis') {
				fieldLabelNumber = parseInt(fieldLabel[0].slice(-1));
				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}
			}

			let newColumn1 = document.createElement('div');
			newColumn1.classList.add('col-3');
			let newColumn2 = document.createElement('div');
			newColumn2.classList.add('col');

			//newColumn1.appendChild(labelSelectColumn);
			//newColumn2.appendChild(selectColumn);
			newRow.append(newColumn1, newColumn2);
			newDiv.append(newRow);

			// Add line label and color fields, line type, marker type, and marker size
			if (fieldLabel[0] !== 'XAxis') {
				// Add line label field
				newRow = document.createElement('div');
				newRow.classList.add('row', 'fieldPadding');

				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}

				// Add color field
				newRow = document.createElement('div');
				newRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}
				newColumn1 = document.createElement('div');
				newColumn1.classList.add('col-3');
				newColumn2 = document.createElement('div');
				newColumn2.classList.add('col');

				const labelInputColor = document.createElement('label');
				labelInputColor.htmlFor = fieldLabel[0] + 'Color';
				labelInputColor.innerHTML = fieldLabel[1] + ' Color';
				const inputColor = document.createElement('input');
				inputColor.id = fieldLabel[0] + 'Color';
				inputColor.name = 'plotFields';
				inputColor.type = 'color';
				fieldValueSaved = fillFormFieldValues(
					inputColor.id,
					interactiveArguments
				);
				if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
					inputColor.value = fieldValueSaved;
				}
				inputColor.addEventListener('change', function () {
					logFormFieldValues();
				});

				newColumn1.appendChild(labelInputColor);
				newColumn2.appendChild(inputColor);
				newRow.append(newColumn1, newColumn2);
				newDiv.append(newRow);

				// Add lineType type dropdown
				const lineTypeRow = document.createElement('div');
				lineTypeRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					lineTypeRow.classList.add('fieldBackgroundColor');
				}

				const lineTypeCol1 = document.createElement('div');
				lineTypeCol1.classList.add('col-3');
				const lineTypeCol2 = document.createElement('div');
				lineTypeCol2.classList.add('col');

				const lineTypeLabel = document.createElement('label');
				lineTypeLabel.textContent = fieldLabel[1] + ' Line Type';
				lineTypeLabel.htmlFor = fieldLabel[0] + 'LineType';
				const lineTypeSelect = document.createElement('select');
				lineTypeSelect.id = fieldLabel[0] + 'LineType';
				lineTypeSelect.name = 'plotFields';

				//line types
				[
					'solid',
					'dash',
					'dot',
					'dashdot',
					'longdash',
					'longdashdot',
				].forEach((type) => {
					const opt = document.createElement('option');
					opt.value = type;
					opt.innerHTML =
						type.charAt(0).toUpperCase() + type.slice(1);
					lineTypeSelect.appendChild(opt);
				});

				const lineTypeSaved = fillFormFieldValues(
					lineTypeSelect.id,
					interactiveArguments
				);
				if (lineTypeSaved) {
					lineTypeSelect.value = lineTypeSaved;
				}

				lineTypeSelect.addEventListener('change', logFormFieldValues);
				lineTypeCol1.appendChild(lineTypeLabel);
				lineTypeCol2.appendChild(lineTypeSelect);
				lineTypeRow.append(lineTypeCol1, lineTypeCol2);
				newDiv.append(lineTypeRow);

				// Add marker type dropdown
				const markerRow = document.createElement('div');
				markerRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					markerRow.classList.add('fieldBackgroundColor');
				}

				const markerCol1 = document.createElement('div');
				markerCol1.classList.add('col-3');
				const markerCol2 = document.createElement('div');
				markerCol2.classList.add('col');

				const markerLabel = document.createElement('label');
				markerLabel.textContent = fieldLabel[1] + ' Marker Type';
				markerLabel.htmlFor = fieldLabel[0] + 'MarkerType';
				const markerSelect = document.createElement('select');
				markerSelect.id = fieldLabel[0] + 'MarkerType';
				markerSelect.name = 'plotFields';

				[
					'circle',
					'square',
					'diamond',
					'x',
					'triangle-up',
					'triangle-down',
					'pentagon',
					'hexagon',
					'star',
					'hourglass',
					'bowtie',
					'cross',
				].forEach((type) => {
					const opt = document.createElement('option');
					opt.value = type;
					opt.innerHTML =
						type.charAt(0).toUpperCase() + type.slice(1);
					markerSelect.appendChild(opt);
				});

				const markerSaved = fillFormFieldValues(
					markerSelect.id,
					interactiveArguments
				);
				if (markerSaved) {
					markerSelect.value = markerSaved;
				}

				markerSelect.addEventListener('change', logFormFieldValues);
				markerCol1.appendChild(markerLabel);
				markerCol2.appendChild(markerSelect);
				markerRow.append(markerCol1, markerCol2);
				newDiv.append(markerRow);

				// Add markerSize type dropdown
				const markerSizeRow = document.createElement('div');
				markerSizeRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					markerSizeRow.classList.add('fieldBackgroundColor');
				}

				const markerSizeCol1 = document.createElement('div');
				markerSizeCol1.classList.add('col-3');
				const markerSizeCol2 = document.createElement('div');
				markerSizeCol2.classList.add('col');

				const markerSizeLabel = document.createElement('label');
				markerSizeLabel.textContent = fieldLabel[1] + ' Marker Size';
				markerSizeLabel.htmlFor = fieldLabel[0] + 'MarkerSize';
				const markerSizeSelect = document.createElement('select');
				markerSizeSelect.id = fieldLabel[0] + 'MarkerSize';
				markerSizeSelect.name = 'plotFields';

				// Sizes 1 through 20
				[0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20].forEach(
					(size) => {
						const opt = document.createElement('option');
						opt.value = size;
						opt.innerHTML = size + ' px';
						markerSizeSelect.appendChild(opt);
					}
				);

				const markerSizeSaved = fillFormFieldValues(
					markerSizeSelect.id,
					interactiveArguments
				);
				if (markerSizeSaved) {
					markerSizeSelect.value = markerSizeSaved;
				}

				markerSizeSelect.addEventListener('change', logFormFieldValues);
				markerSizeCol1.appendChild(markerSizeLabel);
				markerSizeCol2.appendChild(markerSizeSelect);
				markerSizeRow.append(markerSizeCol1, markerSizeCol2);
				newDiv.append(markerSizeRow);

				//Add checkboxes for error bars, standard deviation, mean, and percentiles
				const features = [
					'RemoveLine',
					'Legend',
					'StdDev',
					'ErrorBars',
				];
				const featureNames = [
					'Scatter Mode (Remove Line)',
					'Add Line to Legend',
					'+-1 Std Dev Fill ',
					'Symmetric Error Bars',
				];
				for (let i = 0; i < features.length; i++) {
					const feature = features[i];
					const featureName = featureNames[i];

					const fieldRow = document.createElement('div');
					fieldRow.classList.add('row', 'fieldPadding');
					if (fieldLabelNumber % 2 !== 0) {
						fieldRow.classList.add('row', 'fieldBackgroundColor');
					}

					const fieldLabelColumn = document.createElement('div');
					fieldLabelColumn.classList.add('col-3');
					const fieldInputColumn = document.createElement('div');
					fieldInputColumn.classList.add('col');

					const label = document.createElement('label');
					label.htmlFor = fieldLabel[0] + feature;
					label.innerHTML = `${featureName}`;
					fieldLabelColumn.appendChild(label);

					if (feature === 'Legend' || feature === 'RemoveLine') {
						const checkbox = document.createElement('input');
						checkbox.type = 'checkbox';
						checkbox.id = fieldLabel[0] + feature;
						checkbox.name = 'plotFields';

						const savedFieldValue = fillFormFieldValues(
							checkbox.id,
							interactiveArguments
						);
						checkbox.value = savedFieldValue === 'on' ? 'on' : '';
						checkbox.checked = savedFieldValue === 'on';

						// Toggle visibility dynamically
						checkbox.addEventListener('change', function () {
							checkbox.value = checkbox.checked ? 'on' : '';
							logFormFieldValues();
						});
						fieldInputColumn.appendChild(checkbox);
					}

					fieldRow.append(fieldLabelColumn, fieldInputColumn);
					newDiv.append(fieldRow);

					// === Add dropdowns for feature-specific data ===
					if (['Mean', 'ErrorBars', 'StdDev'].includes(feature)) {
						const dropdownContainer = document.createElement('div');
						dropdownContainer.classList.add('row', 'fieldPadding');
						if (fieldLabelNumber % 2 !== 0) {
							dropdownContainer.classList.add(
								'row',
								'fieldBackgroundColor'
							);
						}

						const dropdownLabelCol = document.createElement('div');
						dropdownLabelCol.classList.add('col-3');
						const dropdownInputCol = document.createElement('div');
						dropdownInputCol.classList.add('col');

						function createColorfield(labelText, inputId) {
							const fieldLabelEl =
								document.createElement('label');
							fieldLabelEl.textContent = labelText;
							fieldLabelEl.htmlFor = inputId; // Link label to input

							const input = document.createElement('input'); // Correct element
							input.type = 'color';
							input.id = inputId;
							input.name = 'plotFields';

							const saved = fillFormFieldValues(
								input.id,
								interactiveArguments
							);
							if (saved) {
								input.value = saved;
							}

							input.addEventListener(
								'change',
								logFormFieldValues
							);
							return { label: fieldLabelEl, input };
						}

						const controls = [];

						// if (feature === "Mean") {
						//     const { label, select } = createDropdown("Mean Source Column", fieldLabel[0] + feature + "Field");
						//     controls.push(label, select);
						// }

						if (feature === 'ErrorBars' || feature === 'StdDev') {
							//const { label: labelValues, select: selectValues } = createDropdown(`${featureName} Input Column Values`, fieldLabel[0] + feature + "InputValues");
							const { label: labelColor, input: ColorValue } =
								createColorfield(
									`Color`,
									fieldLabel[0] + feature + 'Color'
								);
							controls.push(
								labelColor,
								document.createElement('br'),
								ColorValue
							);
						}

						// Initially hide the dropdown container
						//dropdownContainer.style.display = checkbox.checked ? "flex" : "none";

						controls.forEach((control) =>
							dropdownInputCol.appendChild(control)
						);
						dropdownContainer.append(
							dropdownLabelCol,
							dropdownInputCol
						);
						newDiv.append(dropdownContainer);

						// // Toggle visibility dynamically
						// checkbox.addEventListener('change', function () {
						//     checkbox.value = checkbox.checked ? 'on' : "";
						//     dropdownContainer.style.display = checkbox.checked ? "flex" : "none";
						//     logFormFieldValues();
						// });
					} else {
						// checkbox.addEventListener('change', function () {
						//     checkbox.value = checkbox.checked ? 'on' : "";
						//     logFormFieldValues();
						// });
					}
				}
			}

			const targetElement = document.getElementById('graphGUI');
			targetElement.appendChild(newDiv);

			const newHR = document.createElement('hr');
			newHR.style = 'margin-top:15px';
			newDiv.append(newHR);
		});
	}
}

// ====== Boot: run loadJson with targetContainer = #lineDefaultSelector ======
function startLoadJson() {
	const target = document.getElementById('lineDefaultSelector');
	if (!target) {
		return;
	}

	// If your other helpers are loaded asynchronously, delay slightly:
	// setTimeout(() => loadJson(target), 50);
	loadJson(target);
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', startLoadJson);
} else {
	startLoadJson();
}
