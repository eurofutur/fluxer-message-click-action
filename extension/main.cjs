'use strict';
// fluxer-message-click-action, main-process side. A Fluxing extension;
// unofficial, not affiliated with Fluxer. It only keeps the settings of the
// page part in a small file in the Fluxer profile. No network request.

const ACTIONS = ['none', 'delete', 'reply', 'edit', 'quote', 'copyLink', 'copyId', 'copyUserId', 'react', 'pin', 'copyContent', 'thread'];
const SLOTS = ['modOwn', 'modOther', 'doubleOwn', 'doubleOther', 'tripleOwn', 'tripleOther'];
const DEFAULTS = {
	actions: {modOwn: 'reply', modOther: 'reply', doubleOwn: 'edit', doubleOther: 'thread', tripleOwn: 'delete', tripleOther: 'delete'},
	modKey: 'Shift',
	replyMention: true,
	confirmDelete: true,
};

/** Keeps only what the extension stores, with a known value for every field. */
function cleanSettings(value) {
	const actions = {};
	for (const slot of SLOTS) {
		const action = value?.actions?.[slot];
		actions[slot] = ACTIONS.includes(action) ? action : DEFAULTS.actions[slot];
	}
	const modKey = typeof value?.modKey === 'string' && value.modKey.length > 0 && value.modKey.length <= 32 ? value.modKey : DEFAULTS.modKey;
	return {
		actions,
		modKey,
		replyMention: value?.replyMention !== false,
		confirmDelete: value?.confirmDelete !== false,
	};
}

function start(ctx) {
	ctx.handle('load', () => cleanSettings(ctx.settings.read()));
	ctx.handle('save', (value) => {
		ctx.settings.write(cleanSettings(value));
		return true;
	});
	// The page reports what it could not do (app functions not found, an action that failed) to the Fluxing log.
	ctx.handle('log', (value) => {
		ctx.log(String(value?.text ?? '').slice(0, 2000));
		return true;
	});
}

module.exports = {start, cleanSettings, ACTIONS, SLOTS, DEFAULTS};
