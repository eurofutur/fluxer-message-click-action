'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {cleanSettings, DEFAULTS, ACTIONS, SLOTS} = require('../extension/main.cjs');

test('empty settings give the defaults', () => {
	assert.deepEqual(cleanSettings(null), DEFAULTS);
	assert.deepEqual(cleanSettings({}), DEFAULTS);
});

test('unknown actions and keys fall back to the defaults', () => {
	const clean = cleanSettings({actions: {doubleOwn: 'explode', modOther: 'pin'}, modKey: '', replyMention: 'yes', confirmDelete: false});
	assert.equal(clean.actions.doubleOwn, 'edit');
	assert.equal(clean.actions.modOther, 'pin');
	assert.equal(clean.modKey, 'Shift');
	assert.equal(clean.replyMention, true);
	assert.equal(clean.confirmDelete, false);
});

test('every slot accepts every action', () => {
	for (const slot of SLOTS) {
		for (const action of ACTIONS) assert.equal(cleanSettings({actions: {[slot]: action}}).actions[slot], action);
	}
});

test('nothing else is kept', () => {
	const clean = cleanSettings({token: 'secret', modKey: 'Control'});
	assert.deepEqual(Object.keys(clean).sort(), ['actions', 'confirmDelete', 'modKey', 'replyMention']);
	assert.equal(clean.modKey, 'Control');
});

test('the page and the main process agree on the actions', () => {
	const fs = require('node:fs');
	const page = fs.readFileSync(`${__dirname}/../extension/page-01-core.js`, 'utf8');
	const ids = Array.from(page.matchAll(/\{id: '([a-zA-Z]+)', label:/g)).map((match) => match[1]);
	assert.deepEqual(ids, ACTIONS);
	const manifest = JSON.parse(fs.readFileSync(`${__dirname}/../extension/manifest.json`, 'utf8'));
	for (const file of manifest.files) assert.ok(fs.existsSync(`${__dirname}/../extension/${file}`), `${file} exists`);
});
