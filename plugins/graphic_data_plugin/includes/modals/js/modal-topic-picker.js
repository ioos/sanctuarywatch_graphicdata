/**
 * Present the existing tab actions as a native select in mobile modals.
 * @param {*} tabs
 */
export function mountModalTopicPicker(tabs) {
	const doc = tabs.ownerDocument;
	const view = doc.defaultView;
	if (!doc.getElementById('gd-modal-topic-picker-styles')) {
		const style = doc.createElement('style');
		style.id = 'gd-modal-topic-picker-styles';
		style.textContent = `
			.nav-tabs.gd-modal-topic-mode > .nav-item,
			.gd-modal-topic-picker[hidden] { display: none !important; }
			.nav-tabs > .gd-modal-topic-picker {
				grid-column: 1 / -1;
				width: 100%;
				max-width: 100%;
				margin: 0;
				list-style: none;
			}
			.gd-modal-topic-picker label {
				display: grid;
				gap: 0.5rem;
				padding: 0.75rem 1.125rem;
				border-radius: 0.75rem;
				background-color: var(--gd-modal-control-background, #03386c);
				color: var(--gd-modal-control-text, #fff);
				font-size: large;
			}
			.gd-modal-topic-picker select {
				width: 100%;
				font-size: 1rem;
				background-color: #fff;
				color: #03386c;
			}
		`;
		doc.head.append(style);
	}

	const picker = doc.createElement('li');
	picker.className = 'gd-modal-topic-picker';
	picker.hidden = true;
	const label = doc.createElement('label');
	const prompt = doc.createElement('strong');
	prompt.textContent = 'Select a topic:';
	const select = doc.createElement('select');
	select.className = 'form-select';
	label.append(prompt, select);
	picker.append(label);
	tabs.append(picker);

	const tabRole = tabs.getAttribute('role');
	let buttons = [];
	function sync() {
		const mobile =
			view.innerWidth <= 768 ||
			Boolean(tabs.closest('.gd-mobile-modal-preview')) ||
			Boolean(view.frameElement && view.mobileBool);
		buttons = Array.from(
			tabs.querySelectorAll('.nav-item > button[role="tab"]')
		).filter(
			(button) =>
				!button.disabled &&
				!button.hidden &&
				!button.parentElement.hidden &&
				button.style.display !== 'none'
		);
		const showPicker = mobile && buttons.length > 0;
		picker.hidden = !showPicker;
		tabs.classList.toggle('gd-modal-topic-mode', showPicker);
		tabs.setAttribute('role', showPicker ? 'group' : tabRole || 'tablist');
		if (!showPicker) {
			return;
		}

		const optionsMatch =
			buttons.length === select.options.length &&
			buttons.every(
				(button, index) =>
					select.options[index].value === button.id &&
					select.options[index].text === button.textContent.trim()
			);
		if (!optionsMatch) {
			select.replaceChildren(
				...buttons.map((button) => {
					const option = doc.createElement('option');
					option.value = button.id;
					option.text = button.textContent.trim();
					return option;
				})
			);
		}
		const active = buttons.find((button) =>
			button.classList.contains('active')
		);
		select.value = (active || buttons[0]).id;
	}

	select.addEventListener('change', () => {
		buttons.find((button) => button.id === select.value)?.click();
	});
	const observer = new view.MutationObserver((records) => {
		if (
			records.some(
				(record) =>
					!picker.contains(record.target) &&
					(record.target !== tabs || record.type === 'childList')
			)
		) {
			sync();
		}
	});
	observer.observe(tabs, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ['class', 'style', 'hidden', 'disabled'],
	});
	view.addEventListener('resize', sync);
	tabs.addEventListener('shown.bs.tab', sync);
	sync();

	return () => {
		observer.disconnect();
		view.removeEventListener('resize', sync);
		tabs.removeEventListener('shown.bs.tab', sync);
		tabs.classList.remove('gd-modal-topic-mode');
		if (tabRole) {
			tabs.setAttribute('role', tabRole);
		} else {
			tabs.removeAttribute('role');
		}
		picker.remove();
	};
}
