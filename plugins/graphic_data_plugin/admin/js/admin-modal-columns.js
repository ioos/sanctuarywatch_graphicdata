// These functions only fire on the Modal admin columns screen
import { rememberChoice } from '@graphic-data/admin-utility';

// change contents of Scenes dropdown filter based on instance
function modalInstanceChange() {
	const modalInstanceValue = document.getElementById('modal_instance').value;
	const modalScene = document.getElementById('modal_scene_filter');
	modalScene.innerHTML = null;
	const modalSceneFirstOption = document.createElement('option');
	modalSceneFirstOption.value = '';
	modalSceneFirstOption.text = 'All Scenes';
	modalScene.appendChild(modalSceneFirstOption);

	if (modalInstanceValue !== '') {
		const protocol = window.location.protocol;
		const host = window.location.host;
		const restURL =
			protocol +
			'//' +
			host +
			'/wp-json/wp/v2/scene?_fields=id,title&per_page=100&scene_location=' +
			modalInstanceValue;
		const isStillChosen = rememberChoice('modal_instance');
		fetch(restURL)
			.then((response) => response.json())
			.then((data) => {
				if (!isStillChosen()) {
					return;
				}
				modalScene.replaceChildren(modalSceneFirstOption);
				data.sort((a, b) =>
					a.title.rendered.localeCompare(b.title.rendered)
				);
				data.forEach((targetRow) => {
					const optionScene = document.createElement('option');
					optionScene.value = targetRow.id;
					const tempDiv = document.createElement('div');
					tempDiv.innerHTML = targetRow.title.rendered;
					optionScene.text = tempDiv.textContent;
					modalScene.appendChild(optionScene);
				});
			})
			.catch((err) => {
				console.error(err);
			});
	}
}

document.addEventListener('DOMContentLoaded', function () {
	document
		.getElementById('modal_instance')
		.addEventListener('change', modalInstanceChange);
});
