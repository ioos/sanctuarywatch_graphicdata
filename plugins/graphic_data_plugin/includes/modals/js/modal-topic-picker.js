function mountFigureJump(tabs) {
	const doc = tabs.ownerDocument;
	const view = doc.defaultView;
	const holder = doc.createElement('div');
	holder.className = 'gd-modal-figure-jump';
	holder.hidden = true;
	const button = doc.createElement('button');
	button.type = 'button';
	const caption = doc.createTextNode('View figures ');
	const arrow = doc.createElement('span');
	arrow.textContent = '↓';
	arrow.setAttribute('aria-hidden', 'true');
	button.append(caption, arrow);
	holder.append(button);
	tabs.after(holder);

	let pane;
	let figure;
	const minimumVisibleFraction = 0.25;
	const visibility = new view.IntersectionObserver(entries => {
		for (const entry of entries) {
			if (entry.target === figure) {
				holder.hidden = entry.boundingClientRect.height === 0 || entry.intersectionRatio >= minimumVisibleFraction;
			}
		}
	}, { threshold: minimumVisibleFraction });
	function syncFigure() {
		const figures = pane?.querySelectorAll(':scope > .figure');
		const count = figures?.length ?? 0;
		caption.data = count ? `View ${count} ${count === 1 ? 'figure' : 'figures'} ` : 'View figures ';
		const firstFigure = figures?.[0];
		if (firstFigure === figure) return;
		visibility.disconnect();
		holder.hidden = true;
		figure = firstFigure;
		if (figure) visibility.observe(figure);
	}
	const content = new view.MutationObserver(syncFigure);

	button.addEventListener('click', () => {
		if (!figure) return;
		const target = figure.querySelector('.figureTitle') || figure;
		if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
		target.focus({ preventScroll: true });
		target.scrollIntoView({
			block: 'start',
			behavior: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
		});
	});

	return {
		update(tab) {
			const nextPane = tab ? doc.getElementById(tab.getAttribute('aria-controls')) : undefined;
			if (nextPane === pane) return;
			content.disconnect();
			pane = nextPane;
			syncFigure();
			if (pane) content.observe(pane, { childList: true });
		},
		destroy() {
			content.disconnect();
			visibility.disconnect();
			holder.remove();
		},
	};
}

/** Present the existing tab actions as a native select in mobile modals. */
export function mountModalTopicPicker(tabs) {
	const doc = tabs.ownerDocument;
	const view = doc.defaultView;
	const settingsStyleId = 'graphic-data-desktop-modal-tab-size';
	if (!doc.getElementById(settingsStyleId)) {
		// Block and editor iframes have their own stylesheets and root variables.
		let parentDocument = view.frameElement?.ownerDocument;
		while (parentDocument) {
			const settingsStyle = parentDocument.getElementById(settingsStyleId);
			if (settingsStyle) {
				doc.head.append(settingsStyle.cloneNode(true));
				break;
			}
			parentDocument = parentDocument.defaultView.frameElement?.ownerDocument;
		}
	}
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
			.gd-modal-figure-jump {
				position: relative;
				width: 98%;
				height: 0;
				margin-inline: auto;
			}
			.gd-modal-figure-jump button {
				position: absolute;
				inset-inline: 0;
				inset-block-end: 5px;
				width: max-content;
				margin-inline: auto;
				padding: 0 2px;
				border: 0;
				background: transparent;
				color: var(--bs-link-color, #024880);
				font-size: 0.8em;
				line-height: 1.25;
			}
		`;
		doc.head.append(style);
	}

	const picker = doc.createElement('li');
	picker.className = 'gd-modal-topic-picker';
	picker.setAttribute('role', 'presentation'); // Not an item of a list: the tabs are a tablist or a group.
	picker.hidden = true;
	const label = doc.createElement('label');
	const prompt = doc.createElement('strong');
	prompt.textContent = doc.getElementById(settingsStyleId)?.dataset.topicPrompt || 'Select a Topic:';
	const select = doc.createElement('select');
	select.className = 'form-select';
	label.append(prompt, select);
	picker.append(label);
	tabs.append(picker);
	const figureJump = mountFigureJump(tabs);

	const tabRole = tabs.getAttribute('role');
	let buttons = [];
	function sync() {
		const mobile = view.innerWidth <= 768 ||
			Boolean(tabs.closest('.gd-mobile-modal-preview')) ||
			Boolean(view.frameElement && view.mobileBool);
		buttons = Array.from(tabs.querySelectorAll('.nav-item > button[role="tab"]')).filter(button => (
			!button.disabled && !button.hidden && !button.parentElement.hidden && button.style.display !== 'none'
		));
		const showPicker = mobile && buttons.length > 0;
		const active = buttons.find(button => button.classList.contains('active'));
		figureJump.update(mobile ? null : active);
		picker.hidden = !showPicker;
		tabs.classList.toggle('gd-modal-topic-mode', showPicker);
		tabs.setAttribute('role', showPicker ? 'group' : tabRole || 'tablist');
		if (!showPicker) return;

		const optionsMatch = buttons.length === select.options.length && buttons.every((button, index) =>
			select.options[index].value === button.id && select.options[index].text === button.textContent.trim()
		);
		if (!optionsMatch) {
			select.replaceChildren(...buttons.map(button => {
				const option = doc.createElement('option');
				option.value = button.id;
				option.text = button.textContent.trim();
				return option;
			}));
		}
		select.value = (active || buttons[0]).id;
	}

	select.addEventListener('change', () => {
		buttons.find(button => button.id === select.value)?.click();
	});
	const observer = new view.MutationObserver(records => {
		if (records.some(record => !picker.contains(record.target) && (record.target !== tabs || record.type === 'childList'))) {
			sync();
		}
	});
	observer.observe(tabs, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'disabled'] });
	view.addEventListener('resize', sync);
	tabs.addEventListener('shown.bs.tab', sync);
	sync();

	return () => {
		observer.disconnect();
		view.removeEventListener('resize', sync);
		tabs.removeEventListener('shown.bs.tab', sync);
		tabs.classList.remove('gd-modal-topic-mode');
		if (tabRole) tabs.setAttribute('role', tabRole);
		else tabs.removeAttribute('role');
		picker.remove();
		figureJump.destroy();
	};
}
