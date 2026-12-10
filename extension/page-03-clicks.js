// fluxer-message-click-action, page side: which click does what.
//
// A click on a message carries its count in event.detail: 1, 2 (double), 3
// (triple). The double click arrives before the triple one, so when a triple
// action is set the double action waits a moment to see whether a third click
// follows. The modifier click is a single click with the chosen key held.

const TRIPLE_WAIT_MS = 300;
// Things inside a message that have their own click: links, buttons, media, the edit box, reactions, spoilers.
const OWN_CLICK = 'a, button, input, textarea, select, summary, img, video, audio, [role="button"], [role="link"], [role="textbox"], [role="menuitem"], [contenteditable="true"], [data-channel-textarea]';
const MODIFIER_FLAGS = {Shift: 'shiftKey', Control: 'ctrlKey', Alt: 'altKey', Meta: 'metaKey'};

const held = new Set();
let pending = null;

function actionOf(kind, own) {
	return state.settings.actions[`${kind}${own ? 'Own' : 'Other'}`] ?? 'none';
}

/** True when the chosen modifier key is held during this mouse event. */
function modHeld(event) {
	const key = state.settings.modKey;
	const flag = MODIFIER_FLAGS[key];
	if (flag) return event[flag] === true;
	return held.has(key);
}

/** The message under a plain click on its body, or null when the click belongs to something else. */
function hitOf(event) {
	if (event.button !== 0) return null;
	const target = event.target instanceof Element ? event.target : null;
	if (!target || target.closest(OWN_CLICK)) return null;
	return messageElementOf(target);
}

function kindOf(event) {
	if (event.detail >= 3) return 'triple';
	if (event.detail === 2) return 'double';
	if (event.detail === 1 && modHeld(event)) return 'mod';
	return null;
}

function clearPending() {
	if (!pending) return;
	clearTimeout(pending.timer);
	pending = null;
}

function fire(kind, hit) {
	const action = actionOf(kind, hit.own);
	if (action === 'none') return;
	runAction(action, hit).catch((error) => report(`${action} failed: ${error?.message ?? error}`));
}

// The second and third clicks would select a word, then a paragraph; the
// modifier click (shift) would extend the selection. Not when they mean an action.
document.addEventListener(
	'mousedown',
	(event) => {
		const hit = hitOf(event);
		if (!hit) return;
		const kind = kindOf(event);
		if (!kind) return;
		const wanted = kind === 'mod' ? actionOf('mod', hit.own) !== 'none' : actionOf('double', hit.own) !== 'none' || actionOf('triple', hit.own) !== 'none';
		if (wanted) event.preventDefault();
	},
	true,
);

// Fluxer has a double click of its own on messages (edit yours, reply to the
// others; its "double click actions" setting). It is kept out of the way only
// when this extension has an action for that double or triple click; with
// both set to None, the app's own double click still applies.
document.addEventListener(
	'dblclick',
	(event) => {
		const hit = hitOf(event);
		if (!hit) return;
		if (actionOf('double', hit.own) !== 'none' || actionOf('triple', hit.own) !== 'none') event.stopPropagation();
	},
	true,
);

// Capture phase: the app's own click handlers never see a click that means an action.
document.addEventListener('click', (event) => {
	const hit = hitOf(event);
	if (!hit) return;
	const kind = kindOf(event);
	if (!kind) return;
	if (kind === 'triple') {
		clearPending();
		fire('triple', hit);
		return;
	}
	if (kind === 'double') {
		clearPending();
		if (actionOf('triple', hit.own) === 'none') {
			fire('double', hit);
			return;
		}
		pending = {
			timer: setTimeout(() => {
				pending = null;
				fire('double', hit);
			}, TRIPLE_WAIT_MS),
		};
		return;
	}
	fire('mod', hit);
}, true);

// Keys other than Shift, Ctrl, Alt and Meta are not reported by mouse events: they are tracked here.
window.addEventListener('keydown', (event) => held.add(event.key), true);
window.addEventListener('keyup', (event) => held.delete(event.key), true);
window.addEventListener('blur', () => held.clear());
