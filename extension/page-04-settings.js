// fluxer-message-click-action, page side: the extension's page in Settings › Extensions.

const KEY_LABELS = {Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Meta: () => say('Super', 'Super'), ' ': () => say('Espace', 'Space')};

function keyLabel(key) {
	const label = KEY_LABELS[key];
	if (typeof label === 'function') return label();
	if (label) return label;
	return key.length === 1 ? key.toUpperCase() : key;
}

function el(tag, className, text) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text != null) node.textContent = text;
	return node;
}

function setAction(slot, action) {
	state.settings.actions[slot] = action;
	saveSettings();
}

/** A drop-down in the style of the app's selects: a button, and a floating list with a check on the current value. */
function select({value, options, onChange, label}) {
	const button = el('button', 'mca-select');
	button.type = 'button';
	button.setAttribute('aria-haspopup', 'listbox');
	button.setAttribute('aria-label', label);
	const text = el('span', 'mca-select-value', options.find((option) => option.id === value)?.label() ?? value);
	const chevron = el('span', 'mca-select-chevron');
	chevron.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
	button.append(text, chevron);
	let current = value;
	let list = null;
	const close = () => {
		list?.remove();
		list = null;
		button.setAttribute('aria-expanded', 'false');
		document.removeEventListener('mousedown', onOutside, true);
		document.removeEventListener('keydown', onKey, true);
		window.removeEventListener('resize', close);
		window.removeEventListener('scroll', onScroll, true);
	};
	const onOutside = (event) => {
		if (list && !list.contains(event.target) && !button.contains(event.target)) close();
	};
	// A scroll anywhere but in the list itself (the page behind it moved) closes it.
	const onScroll = (event) => {
		if (list && event.target !== list) close();
	};
	const onKey = (event) => {
		if (event.key === 'Escape') {
			event.stopPropagation();
			close();
			button.focus();
		}
	};
	const open = () => {
		if (list) return close();
		list = el('div', 'mca-select-list');
		list.setAttribute('role', 'listbox');
		for (const option of options) {
			const item = el('button', 'mca-select-item');
			item.type = 'button';
			item.setAttribute('role', 'option');
			item.setAttribute('aria-selected', String(option.id === current));
			item.append(el('span', null, option.label()));
			if (option.id === current) {
				const check = el('span', 'mca-select-check');
				check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
				item.append(check);
			}
			item.addEventListener('click', () => {
				current = option.id;
				text.textContent = option.label();
				close();
				onChange(option.id);
			});
			list.append(item);
		}
		const rect = button.getBoundingClientRect();
		list.style.left = `${rect.left}px`;
		list.style.minWidth = `${rect.width}px`;
		list.style.top = `${rect.bottom + 4}px`;
		list.style.maxHeight = `${Math.max(120, window.innerHeight - rect.bottom - 16)}px`;
		document.body.append(list);
		button.setAttribute('aria-expanded', 'true');
		list.querySelector('[aria-selected="true"]')?.focus();
		document.addEventListener('mousedown', onOutside, true);
		document.addEventListener('keydown', onKey, true);
		window.addEventListener('resize', close);
		window.addEventListener('scroll', onScroll, true);
	};
	button.addEventListener('click', open);
	return button;
}

function actionRow(slot, label, description) {
	const row = el('div', 'mca-row');
	const text = el('div', 'mca-row-text');
	text.append(el('span', 'mca-row-label', label));
	if (description) text.append(el('span', 'mca-row-description', description));
	row.append(text, select({value: state.settings.actions[slot], options: ACTIONS, label, onChange: (action) => setAction(slot, action)}));
	return row;
}

/**
 * Shows the modifier key and records the next key pressed. It is a read-only
 * text field, not a button: Fluxer takes every key typed outside a text field
 * (to send it to the message box), so a key pressed on a button never reaches it.
 */
function keyRecorder(onRecorded) {
	const input = el('input', 'mca-key');
	input.type = 'text';
	input.readOnly = true;
	input.spellcheck = false;
	input.setAttribute('aria-label', say('Touche du clic modifié', 'Modifier key'));
	let recording = false;
	const show = () => {
		input.value = recording ? say('Appuyez sur une touche…', 'Press a key…') : keyLabel(state.settings.modKey);
		input.classList.toggle('mca-key-recording', recording);
	};
	const start = () => {
		recording = true;
		show();
	};
	const stop = () => {
		recording = false;
		show();
	};
	input.addEventListener('mousedown', (event) => {
		event.preventDefault();
		if (recording) {
			stop();
			input.blur();
			return;
		}
		input.focus();
		start();
	});
	input.addEventListener('keydown', (event) => {
		if (!recording) {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				start();
			}
			return;
		}
		// The key is ours: nothing else in the app reacts to it (the Escape of the settings window included).
		event.preventDefault();
		event.stopPropagation();
		if (event.key === 'Escape') {
			stop();
			return;
		}
		if (event.key === 'Dead' || event.key === 'Unidentified' || event.isComposing) return;
		state.settings.modKey = event.key;
		saveSettings();
		stop();
		input.blur();
		onRecorded?.();
	});
	input.addEventListener('blur', () => {
		if (recording) stop();
	});
	show();
	return input;
}

fluxing.registerSettings((container, ui) => {
	const mod = keyLabel(state.settings.modKey);
	const clicks = ui.section(
		say('Actions', 'Actions'),
		say('Ce que fait un clic sur le corps d\'un message. Les liens, boutons, images et réactions gardent leur propre clic. Une action que vous n\'avez pas le droit de faire sur ce message ne fait rien. « Aucune » pour le double et le triple clic laisse le double clic de Fluxer (modifier ou répondre, selon son réglage).', 'What a click on the body of a message does. Links, buttons, pictures and reactions keep their own click. An action you may not do on that message does nothing. "None" on both the double and the triple click leaves Fluxer\'s own double click (edit or reply, per its setting).'),
	);
	clicks.content.append(
		el('h4', 'mca-group', say(`${mod} + clic`, `${mod} + click`)),
		actionRow('modOwn', say('Sur mon message', 'On my message')),
		actionRow('modOther', say("Sur le message d'un autre", "On someone else's message")),
		el('h4', 'mca-group', say('Double clic', 'Double click')),
		actionRow('doubleOwn', say('Sur mon message', 'On my message')),
		actionRow('doubleOther', say("Sur le message d'un autre", "On someone else's message")),
		el('h4', 'mca-group', say('Triple clic', 'Triple click')),
		actionRow('tripleOwn', say('Sur mon message', 'On my message')),
		actionRow('tripleOther', say("Sur le message d'un autre", "On someone else's message")),
	);
	container.append(clicks.element);

	const key = ui.section(say('Touche du clic modifié', 'Modifier key'), say('La touche à tenir pendant un clic simple. Shift par défaut.', 'The key to hold during a single click. Shift by default.'));
	const keyRow = el('div', 'mca-row');
	const keyText = el('div', 'mca-row-text');
	keyText.append(el('span', 'mca-row-label', say('Touche', 'Key')), el('span', 'mca-row-description', say('Cliquez, puis appuyez sur la touche. Échap annule.', 'Click, then press the key. Escape cancels.')));
	keyRow.append(keyText, keyRecorder(() => fluxing.refreshSettings()));
	key.content.append(keyRow);
	container.append(key.element);

	const options = ui.section(say('Options', 'Options'));
	options.content.append(
		ui.switchRow({
			label: say('Mentionner l\'auteur dans la réponse (@)', 'Mention the author in the reply (@)'),
			description: say('Le « @ On » de la barre de réponse. Désactivé : la réponse ne notifie pas l\'auteur.', 'The "@ On" of the reply bar. Off: the reply does not notify the author.'),
			checked: state.settings.replyMention,
			onChange: (value) => {
				state.settings.replyMention = value;
				saveSettings();
			},
		}),
		ui.switchRow({
			label: say('Confirmer avant de supprimer', 'Confirm before deleting'),
			description: say('Désactivé : l\'action Supprimer efface le message sans demander.', 'Off: the Delete action removes the message without asking.'),
			checked: state.settings.confirmDelete,
			onChange: (value) => {
				state.settings.confirmDelete = value;
				saveSettings();
			},
		}),
	);
	container.append(options.element);

	const checks = ui.section(say('Diagnostic', 'Diagnostics'));
	const status = state.internals ? say('trouvées', 'found') : state.internalsError ?? (state.internalsPromise ? say('chargement…', 'loading…') : say('chargées au premier clic', 'loaded on the first click'));
	checks.content.append(ui.row(say('Fonctions internes de Fluxer', 'Fluxer internals'), status, state.internals ? 'ok' : state.internalsError ? 'error' : undefined));
	if (state.lastError) checks.content.append(ui.row(say('Dernière erreur', 'Last error'), state.lastError, 'error'));
	if (!state.internals) {
		const actions = el('div', 'fluxing-actions');
		actions.append(ui.button(say('Vérifier maintenant', 'Check now'), () => {
			ensureInternals();
			fluxing.refreshSettings();
		}, {disabled: Boolean(state.internalsPromise)}));
		checks.content.append(actions);
	}
	container.append(checks.element);
});

window.__fluxerMessageClickAction = {version: 1, state};
