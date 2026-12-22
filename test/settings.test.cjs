'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const EXTENSION = path.join(__dirname, '..', 'extension');

/** Runs the core of the page part with a stand-in for Fluxing. */
function core(saved = null) {
	const written = [];
	const fluxing = {
		say: (_fr, en) => en,
		settings: {read: async () => saved, write: async (value) => written.push(structuredClone(value))},
		log: () => {},
		refreshSettings: () => {},
	};
	const source = fs.readFileSync(path.join(EXTENSION, 'page-01-core.js'), 'utf8');
	const run = new Function('fluxing', 'window', `${source}\nreturn {state, applySettings, saveSettings, ACTION_IDS, SLOTS, DEFAULTS};`);
	return {...run(fluxing, {}), written};
}

const clean = (value) => {
	const page = core();
	page.applySettings(value);
	return page.state.settings;
};

test('empty settings give the defaults', () => {
	const {DEFAULTS} = core();
	assert.deepEqual(clean(null), DEFAULTS);
	assert.deepEqual(clean({}), DEFAULTS);
});

test('unknown actions and keys fall back to the defaults', () => {
	const settings = clean({actions: {doubleOwn: 'explode', modOther: 'pin'}, modKey: '', replyMention: 'yes', confirmDelete: false});
	assert.equal(settings.actions.doubleOwn, 'edit');
	assert.equal(settings.actions.modOther, 'pin');
	assert.equal(settings.modKey, 'Shift');
	assert.equal(settings.replyMention, true);
	assert.equal(settings.confirmDelete, false);
});

test('every slot accepts every action', () => {
	const {SLOTS, ACTION_IDS} = core();
	for (const slot of SLOTS) for (const action of ACTION_IDS) assert.equal(clean({actions: {[slot]: action}}).actions[slot], action);
});

test('nothing else is kept', () => {
	const settings = clean({token: 'secret', modKey: 'Control'});
	assert.deepEqual(Object.keys(settings).sort(), ['actions', 'confirmDelete', 'modKey', 'replyMention']);
	assert.equal(settings.modKey, 'Control');
});

test('settings saved by the versions before 1.1 are read, and written back through Fluxing', async () => {
	const page = core({actions: {doubleOwn: 'pin'}, modKey: 'Alt', replyMention: false, confirmDelete: true});
	await new Promise(setImmediate);
	assert.equal(page.state.settingsLoaded, true);
	assert.equal(page.state.settings.actions.doubleOwn, 'pin');
	page.saveSettings();
	assert.equal(page.written[0].modKey, 'Alt');
	assert.equal(page.written[0].replyMention, false);
});

test('no main-process part, and every listed file exists', () => {
	const manifest = JSON.parse(fs.readFileSync(path.join(EXTENSION, 'manifest.json'), 'utf8'));
	assert.equal(manifest.main, undefined);
	assert.equal(manifest.diagnostics, undefined);
	for (const file of manifest.files) assert.ok(fs.existsSync(path.join(EXTENSION, file)), `${file} exists`);
});
