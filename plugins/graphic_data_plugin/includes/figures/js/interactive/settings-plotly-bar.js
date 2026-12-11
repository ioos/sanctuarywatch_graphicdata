// ---- globals used across your helpers

//These are already called in settings-plotly-timeseries-bar.js
const jsonBarColumns = {};
let fieldValueBarSaved;

//Hide the Bar Graph (Time Series) Arguments Editor row on load
document.addEventListener('DOMContentLoaded', function () {
	const row = document
		.getElementById('interactive_bar_arguments_editor')
		.closest('tr');
	if (row) {
		row.style.display = 'none';
	}
});

// ====== Your functions (lightly tidied/safe-guarded) ======
async function loadBarJson(targetBarContainer) {
	// Only build GUI if we actually have columns
	const lengthJsonColumns = Object.keys(jsonBarColumns).length;
	if (lengthJsonColumns === 0) {
		// Clear any existing GUI
		const existing = document.getElementById('graphBarGUI');
		if (existing && existing.parentNode) {
			existing.parentNode.removeChild(existing);
		}

		// Create the GUI wrapper
		const targetBarElement = targetBarContainer;
		const newDiv = document.createElement('div');
		newDiv.id = 'graphBarGUI';
		newDiv.classList.add('container', 'graphBarGUI');

		// Label + select
		const labelGraphType = document.createElement('label');
		labelGraphType.setAttribute('for', 'graphTypeBar');
		labelGraphType.innerHTML = 'Graph Type';

		const selectGraphType = document.createElement('select');
		selectGraphType.id = 'graphTypeBar';
		selectGraphType.name = 'plotBarFields';

		const optBar = new Option('Plotly bar graph', 'Plotly bar graph');
		selectGraphType.append(optBar);

		//Pull saved interactive args (if any)
		// const iaEl = <?php echo json_encode($interactive_bar_arguments_value); ?>;
		const iaEl = document.getElementById('interactive_bar_arguments_value')
			.dataset.value;
		const interactiveArguments = iaEl ? iaEl : '';

		////console.log('interactive_arguments', interactive_arguments);

		//Restore saved selection (uses your own fill/log helpers)
		if (typeof fillFormFieldBarValues === 'function') {
			fieldValueBarSaved = fillFormFieldBarValues(selectGraphType.id);
			if (fieldValueBarSaved !== undefined) {
				selectGraphType.value = fieldValueBarSaved;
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

		targetBarElement.appendChild(newDiv);

		//console.log('fieldValueBarSaved', fieldValueBarSaved);

		//Write button values is the fields do not have any saved values.
		if (fieldValueBarSaved === null || fieldValueBarSaved === undefined) {
			plotlyBarParameterFields(jsonBarColumns, interactiveArguments);
			logFormFieldBarValues();
		}

		//Trigger secondaries if saved
		if (fieldValueBarSaved !== undefined) {
			secondaryGraphBarFields(interactiveArguments);
		}
	}
}

function secondaryGraphBarFields(interactiveArguments) {
	// Remove existing secondary fields wrapper if present
	const secondaryGraphDiv = document.getElementById(
		'secondaryGraphBarFields'
	);
	if (secondaryGraphDiv && secondaryGraphDiv.parentNode) {
		secondaryGraphDiv.parentNode.removeChild(secondaryGraphDiv);
	}

	clearPreviousGraphFields();
	plotlyBarParameterFields(jsonBarColumns, interactiveArguments);
}

function clearPreviousGraphFields() {
	const assignBarColumnsToPlot = document.getElementById(
		'assignBarColumnsToPlot'
	);
	if (assignBarColumnsToPlot && assignBarColumnsToPlot.parentNode) {
		assignBarColumnsToPlot.parentNode.removeChild(assignBarColumnsToPlot);
	}
}

/**
 * Logs the values of form fields (inputs, selects, etc.) associated with
 * JavaScript figure parameters to a hidden input field, so that they are saved in the WordPress database.
 * This function finds all elements with the name "plotBarFields",
 * extracts their ID and value, and stores them as a JSON string in the
 * "figure_interactive_arguments" field.
 *
 * @function logFormFieldBarValues
 * Listens for `change` events.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotBarFields" id="xAxisTitle" value="Date">
 * // <input type="hidden" name="figure_interactive_arguments" value="">
 * logFormFieldBarValues(); // After a change to one of the above plotBarFields, the hidden input will be updated
 */
function logFormFieldBarValues() {
	const allFields = document.getElementsByName('plotBarFields');
	const fieldValues = [];
	allFields.forEach((uniqueField) => {
		//console.log([uniqueField.id, uniqueField.value]);
		fieldValues.push([uniqueField.id, uniqueField.value]);
	});
	document.getElementById('interactive_bar_arguments_editor').value =
		JSON.stringify(fieldValues);
}

/**
 * Fills in the values of form fields associated with JavaScript figure
 * parameters. It retrieves the values from the hidden
 * "figure_interactive_arguments" field and populates the corresponding
 * form fields.
 *
 * @function fillFormFieldBarValues
 * @param {string} elementID - The ID of the form field to fill.
 * @return {string|undefined} The value of the form field if found, or
 *   `undefined` if the field or its value is not found.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotBarFields" id="xAxisTitle" value="">
 * // <input type="hidden" name="figure_interactive_arguments" value="[['xAxisTitle', 'Date'], ['yAxisTitle', 'Value']]">
 * const xAxisTitle = fillFormFieldBarValues('xAxisTitle'); // xAxisTitle will be set to "Date"
 */
function fillFormFieldBarValues(elementID) {
	// const interactiveBarFields = <?php echo json_encode($interactive_bar_arguments_value); ?>;
	// const interactiveBarFields = document.getElementById("interactive_bar_arguments_value").dataset.value;
	const interactiveBarFields = document.getElementById(
		'interactive_bar_arguments_editor'
	).value;
	//console.log('interactiveBarFields', interactiveBarFields);
	if (
		interactiveBarFields !== '' &&
		interactiveBarFields !== null &&
		interactiveBarFields !== undefined
	) {
		const resultJSON = Object.fromEntries(JSON.parse(interactiveBarFields));

		if (
			resultJSON[elementID] !== null &&
			resultJSON[elementID] !== undefined &&
			resultJSON[elementID] !== ''
		) {
			return resultJSON[elementID];
		}
	}
}

function plotlyBarParameterFields(barColumns, interactiveArguments) {
	const newDiv = document.createElement('div');
	newDiv.id = 'secondaryGraphBarFields';
	const targetBarElement = document.getElementById('graphBarGUI');

	//Add checkboxes for showgrid
	const features = ['showGrid', 'graphTicks'];
	const featureNames = [
		'Show X&Y Bars on Grid',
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
		checkbox.name = 'plotBarFields';

		const savedBarFieldValue = fillFormFieldBarValues(
			checkbox.id,
			interactiveArguments
		);
		checkbox.value = savedBarFieldValue === 'on' ? 'on' : '';
		checkbox.checked = savedBarFieldValue === 'on';

		// Toggle visibility dynamically
		checkbox.addEventListener('change', function () {
			checkbox.value = checkbox.checked ? 'on' : '';
			logFormFieldBarValues();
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
	selectXAxisFormat.name = 'plotBarFields';
	selectXAxisFormat.addEventListener('change', function () {
		logFormFieldBarValues();
	});

	const dateFormats = ['YYYY', 'YYYY-MM-DD'];

	dateFormats.forEach((dateFormat) => {
		const selectXAxisFormatOption = document.createElement('option');
		selectXAxisFormatOption.value = dateFormat;
		selectXAxisFormatOption.innerHTML = dateFormat;
		selectXAxisFormat.appendChild(selectXAxisFormatOption);
	});
	fieldValueBarSaved = fillFormFieldBarValues(
		selectXAxisFormat.id,
		interactiveArguments
	);
	if (fieldValueBarSaved !== null && fieldValueBarSaved !== undefined) {
		selectXAxisFormat.value = fieldValueBarSaved;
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

	targetBarElement.appendChild(newDiv);

	// Run display bar fields
	displayBarFields(14, barColumns, interactiveArguments); //set the number of bars here
}

// generate the form fields needed for users to indicate preferences for how a figure should appear
function displayBarFields(numBars, barColumns, interactiveArguments) {
	const assignBarColumnsToPlot = document.getElementById(
		'assignBarColumnsToPlot'
	);
	// If the element exists
	if (assignBarColumnsToPlot) {
		// Remove the scene window
		assignBarColumnsToPlot.parentNode.removeChild(assignBarColumnsToPlot);
	}

	if (numBars > 0) {
		const newDiv = document.createElement('div');
		newDiv.id = 'assignBarColumnsToPlot';

		const fieldLabels = [['XAxis', 'X Axis Column']];
		for (let i = 1; i <= numBars; i++) {
			fieldLabels.push(['Bar' + i, 'Bar ' + i + ' Column']);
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

			// Add bar label and color fields, bar type, marker type, and marker size
			if (fieldLabel[0] !== 'XAxis') {
				// Add bar label field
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
				inputColor.name = 'plotBarFields';
				inputColor.type = 'color';
				fieldValueBarSaved = fillFormFieldBarValues(
					inputColor.id,
					interactiveArguments
				);
				if (
					fieldValueBarSaved !== null &&
					fieldValueBarSaved !== undefined
				) {
					inputColor.value = fieldValueBarSaved;
				}
				inputColor.addEventListener('change', function () {
					logFormFieldBarValues();
				});

				newColumn1.appendChild(labelInputColor);
				newColumn2.appendChild(inputColor);
				newRow.append(newColumn1, newColumn2);
				newDiv.append(newRow);

				// Add barType type dropdown
				const barTypeRow = document.createElement('div');
				barTypeRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					barTypeRow.classList.add('fieldBackgroundColor');
				}

				const barTypeCol1 = document.createElement('div');
				barTypeCol1.classList.add('col-3');
				const barTypeCol2 = document.createElement('div');
				barTypeCol2.classList.add('col');

				const barTypeLabel = document.createElement('label');
				barTypeLabel.textContent = fieldLabel[1] + ' Bar Type';
				barTypeLabel.htmlFor = fieldLabel[0] + 'BarType';
				const barTypeSelect = document.createElement('select');
				barTypeSelect.id = fieldLabel[0] + 'BarType';
				barTypeSelect.name = 'plotBarFields';

				// Create pattern/fill select field
				const labelPatternSelect = document.createElement('label');
				labelPatternSelect.htmlFor = fieldLabel[0] + 'FillType';
				labelPatternSelect.innerHTML = fieldLabel[1] + ' Fill Type';

				const selectColumnPattern = document.createElement('select');
				selectColumnPattern.id = fieldLabel[0] + 'FillType'; // use consistent key
				selectColumnPattern.name = 'plotBarFields';
				selectColumnPattern.addEventListener('change', function () {
					logFormFieldBarValues();
				});

				const patternJsonColumns = {
					Solid: '',
					'Slanted Line': '/',
					Crosshatch: 'x',
					Dots: '.',
					'Horizontal Line': '-',
					'Vertical Line': '|',
				};

				Object.entries(patternJsonColumns).forEach(([label, value]) => {
					const option = document.createElement('option');
					option.value = value;
					option.innerHTML = label;
					selectColumnPattern.appendChild(option);
				});

				fieldValueBarSaved = fillFormFieldBarValues(
					selectColumnPattern.id,
					interactiveArguments
				);
				if (fieldValueBarSaved !== undefined) {
					selectColumnPattern.value = fieldValueBarSaved;
				}

				// Create and append row
				newRow = document.createElement('div');
				newRow.classList.add('row', 'fieldPadding');

				if (fieldLabel[0] !== 'XAxis') {
					fieldLabelNumber = parseInt(fieldLabel[0].slice(-1));
					if (fieldLabelNumber % 2 !== 0) {
						newRow.classList.add('row', 'fieldBackgroundColor');
					}
				}

				newColumn1 = document.createElement('div');
				newColumn1.classList.add('col-3');
				newColumn2 = document.createElement('div');
				newColumn2.classList.add('col');

				newColumn1.appendChild(labelPatternSelect);
				newColumn2.appendChild(selectColumnPattern);
				newRow.append(newColumn1, newColumn2);
				newDiv.append(newRow);

				//Add checkboxes for error bars, standard deviation, mean, and percentiles
				const features = ['Legend', 'ErrorBars', 'Stacked'];
				const featureNames = [
					'Add Bar to Legend',
					'Symmetric Error Bars',
					'Group Bar X Axis By Category',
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

					if (feature === 'Legend') {
						const checkbox = document.createElement('input');
						checkbox.type = 'checkbox';
						checkbox.id = fieldLabel[0] + feature;
						checkbox.name = 'plotBarFields';

						const savedBarFieldValue = fillFormFieldBarValues(
							checkbox.id,
							interactiveArguments
						);
						checkbox.value =
							savedBarFieldValue === 'on' ? 'on' : '';
						checkbox.checked = savedBarFieldValue === 'on';

						// Toggle visibility dynamically
						checkbox.addEventListener('change', function () {
							checkbox.value = checkbox.checked ? 'on' : '';
							logFormFieldBarValues();
						});
						fieldInputColumn.appendChild(checkbox);
					}

					fieldRow.append(fieldLabelColumn, fieldInputColumn);
					newDiv.append(fieldRow);

					// === Add dropdowns for feature-specific data ===
					if (['ErrorBars', 'Stacked'].includes(feature)) {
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
							input.name = 'plotBarFields';

							const saved = fillFormFieldBarValues(
								input.id,
								interactiveArguments
							);
							if (saved) {
								input.value = saved;
							}

							input.addEventListener(
								'change',
								logFormFieldBarValues
							);
							return { label: fieldLabelEl, input };
						}

						const controls = [];

						if (feature === 'Stacked') {
							const { label: labelColor, input: ColorValue } =
								createColorfield(
									`Separator Line Color`,
									fieldLabel[0] +
										feature +
										'SeparatorLineColor'
								);
							controls.push(
								labelColor,
								document.createElement('br'),
								ColorValue
							);
						}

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

						controls.forEach((control) =>
							dropdownInputCol.appendChild(control)
						);
						dropdownContainer.append(
							dropdownLabelCol,
							dropdownInputCol
						);
						newDiv.append(dropdownContainer);
					} else {
					}
				}
			}

			const targetBarElement = document.getElementById('graphBarGUI');
			targetBarElement.appendChild(newDiv);

			const newHR = document.createElement('hr');
			newHR.style = 'margin-top:15px';
			newDiv.append(newHR);
		});
	}
}

// ====== Boot: run loadBarJson with targetBarContainer = #barDefaultSelector ======
function startLoadBarJson() {
	const targetBar = document.getElementById('barDefaultSelector');
	////console.log('targetBar', targetBar);
	if (!targetBar) {
		return;
	}

	// If your other helpers are loaded asynchronously, delay slightly:
	// setTimeout(() => loadBarJson(targetBar), 50);
	loadBarJson(targetBar);
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', startLoadBarJson);
} else {
	//startLoadBarJson();
}
