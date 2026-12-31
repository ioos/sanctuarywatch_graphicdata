// These functions only fire on the Figure admin columns screen
import { rememberChoice, titleToText } from '@graphic-data/admin-utility';

// change contents of Scenes dropdown filter based on instance
function figureInstanceChange() {
	const figureInstanceValue = document.getElementById(
		'figure_instance_filter'
	).value;
	const figureScene = document.getElementById('figure_scene_filter');
	figureScene.innerHTML = null;
	const figureSceneFirstOption = document.createElement('option');
	figureSceneFirstOption.value = '';
	figureSceneFirstOption.text = 'All Scenes';
	figureScene.appendChild(figureSceneFirstOption);

	if (figureInstanceValue !== '') {
		const protocol = window.location.protocol;
		const host = window.location.host;
		const restURL =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/scene?_fields=id,title&per_page=100&scene_location=' +
			figureInstanceValue;
		const isStillChosen = rememberChoice('figure_instance');
		fetch(restURL)
			.then((response) => response.json())
			.then((data) => {
				if (!isStillChosen()) {
					return;
				}
				figureScene.replaceChildren(figureSceneFirstOption);
				data.sort((a, b) =>
					a.title.rendered.localeCompare(b.title.rendered)
				);
				data.forEach((targetRow) => {
					const optionScene = document.createElement('option');
					optionScene.value = targetRow.id;
					optionScene.text = titleToText(targetRow.title.rendered);
					figureScene.appendChild(optionScene);
				});
			})
			.catch((err) => {
				console.error(err);
			});
	}
	figureSceneChange();
}

// change contents of Icons dropdown filter based on scene
function figureSceneChange() {
	const figureSceneValue = document.getElementById(
		'figure_scene_filter'
	).value;
	const figureIcon = document.getElementById('figure_icon');
	figureIcon.innerHTML = null;
	const figureIconFirstOption = document.createElement('option');
	figureIconFirstOption.value = '';
	figureIconFirstOption.text = 'All Icons';
	figureIcon.appendChild(figureIconFirstOption);

	if (figureSceneValue !== '') {
		const protocol = window.location.protocol;
		const host = window.location.host;
		const restURL =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/modal?_fields=id,title&per_page=100&icon_function=Modal&modal_scene=' +
			figureSceneValue;
		const isStillChosen = rememberChoice('figure_instance', 'figure_scene');
		fetch(restURL)
			.then((response) => response.json())
			.then((data) => {
				if (!isStillChosen()) {
					return;
				}
				figureIcon.replaceChildren(figureIconFirstOption);
				data.sort((a, b) =>
					a.title.rendered.localeCompare(b.title.rendered)
				);
				data.forEach((targetRow) => {
					const optionIcon = document.createElement('option');
					optionIcon.value = targetRow.id;
					optionIcon.text = titleToText(targetRow.title.rendered);
					figureIcon.appendChild(optionIcon);
				});
			})
			.catch((err) => {
				console.error(err);
			});
	}
}

document.addEventListener('DOMContentLoaded', function () {
	document
		.getElementById('figure_instance_filter')
		.addEventListener('change', figureInstanceChange);
	document
		.getElementById('figure_scene_filter')
		.addEventListener('change', figureSceneChange);
});
