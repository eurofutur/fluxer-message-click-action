// fluxer-message-click-action, page side. A Fluxing extension; unofficial,
// not affiliated with Fluxer. Runs in the app page, inside a function that
// receives `fluxing`. A double click, a triple click or a modifier click on a
// message runs an action of the app (edit, reply, delete, …), chosen in
// Settings › Extensions › MessageClickAction.

if (window.__fluxerMessageClickAction) return;

const say = fluxing.say;
const TAG = '[fluxer-message-click-action]';

const ACTIONS = [
	{id: 'none', label: () => say('Aucune', 'None')},
	{id: 'delete', label: () => say('Supprimer', 'Delete')},
	{id: 'reply', label: () => say('Répondre', 'Reply')},
	{id: 'edit', label: () => say('Modifier', 'Edit')},
	{id: 'quote', label: () => say('Citer', 'Quote')},
	{id: 'copyLink', label: () => say('Copier le lien', 'Copy Link')},
	{id: 'copyId', label: () => say("Copier l'ID", 'Copy ID')},
	{id: 'copyUserId', label: () => say("Copier l'ID de l'utilisateur", 'Copy User ID')},
	{id: 'react', label: () => say('Réagir', 'React')},
	{id: 'pin', label: () => say('Épingler', 'Pin')},
	{id: 'copyContent', label: () => say('Copier le contenu', 'Copy content')},
	{id: 'thread', label: () => say('Ouvrir le fil', 'Open thread')},
];
const ACTION_IDS = ACTIONS.map((action) => action.id);
const SLOTS = ['modOwn', 'modOther', 'doubleOwn', 'doubleOther', 'tripleOwn', 'tripleOther'];
const DEFAULTS = {
	actions: {modOwn: 'reply', modOther: 'reply', doubleOwn: 'edit', doubleOther: 'thread', tripleOwn: 'delete', tripleOther: 'delete'},
	modKey: 'Shift',
	replyMention: true,
	confirmDelete: true,
};

const state = {
	settings: structuredClone(DEFAULTS),
	settingsLoaded: false,
	internals: null,
	internalsError: null,
	internalsPromise: null,
	lastError: null,
};

// --- App internals, resolved by source path through the app's own module map ---

// The modules are asked for only after the app has booted (the first click on
// a message, or the Check button of the settings page). Asking the module
// loader too early would run a module before its dependencies exist and could
// prevent the app from starting; Fluxing's risky() marker makes the next start
// skip this step if this one did not survive it.
const SOURCES = {
	actions: 'fluxer_app/src/features/channel/components/MessageActionUtils.tsx',
	commands: 'fluxer_app/src/features/messaging/commands/MessageCommands.tsx',
	messages: 'fluxer_app/src/features/messaging/state/MessagingMessages.ts',
	channels: 'fluxer_app/src/features/channel/state/Channels.ts',
	threads: 'fluxer_app/src/features/threads/state/ChannelThreads.ts',
	threadNav: 'fluxer_app/src/features/threads/commands/ThreadNavigation.ts',
	copy: 'fluxer_app/src/features/ui/commands/TextCopyCommands.ts',
	bus: 'fluxer_app/src/features/platform/utils/ComponentBus.ts',
};

async function loadInternals() {
	const map = await (await fetch('/module-map.json')).json();
	let require = null;
	globalThis[map.chunkLoadingGlobal].push([[Symbol('fluxer-message-click-action')], {}, (r) => (require = r)]);
	if (typeof require !== 'function') throw new Error('module loader not found');
	const load = async (source) => {
		const entry = map.modules[source];
		if (!entry || entry.id == null) throw new Error(`module not found: ${source}`);
		if (Array.isArray(entry.chunkIds)) await Promise.all(entry.chunkIds.map((chunk) => require.e(chunk)));
		if (!require.m || !(entry.id in require.m)) throw new Error(`module not loaded: ${source}`);
		const exports = require(entry.id);
		return (name) => exports[entry.exportMap?.[name] ?? name];
	};
	const lingui = map.packages?.['@lingui/core'];
	if (!lingui) throw new Error('@lingui/core not in the module map');
	const [actions, commands, messages, channels, threads, threadNav, copy, bus, i18n] = await Promise.all([
		...Object.values(SOURCES).map(load),
		load(lingui),
	]);
	const internals = {
		getMessagePermissions: actions('getMessagePermissions'),
		getEffectiveContent: actions('getEffectiveContent'),
		startMessageEdit: actions('startMessageEdit'),
		requestMessageReply: actions('requestMessageReply'),
		requestDeleteMessage: actions('requestDeleteMessage'),
		requestMessagePin: actions('requestMessagePin'),
		requestCopyMessageLink: actions('requestCopyMessageLink'),
		requestCopyMessageId: actions('requestCopyMessageId'),
		requestCopyMessageText: actions('requestCopyMessageText'),
		triggerAddReaction: actions('triggerAddReaction'),
		setReplyMentioning: commands('setReplyMentioning'),
		messages: messages('default'),
		channels: channels('default'),
		threads: threads('default'),
		openThread: threadNav('openThread'),
		openCreateThread: threadNav('openCreateThread'),
		copy: copy('copy'),
		bus: bus('ComponentBus'),
		i18n: i18n('i18n'),
	};
	for (const [name, value] of Object.entries(internals)) {
		if (value == null) throw new Error(`${name} not found`);
	}
	if (typeof internals.messages.getMessage !== 'function') throw new Error('messages.getMessage not found');
	if (typeof internals.i18n._ !== 'function') throw new Error('i18n not found');
	return internals;
}

/** The app functions, loaded once; null when they could not be loaded (the reason is in state.internalsError). */
function ensureInternals() {
	if (state.internals) return Promise.resolve(state.internals);
	if (state.internalsPromise) return state.internalsPromise;
	if (fluxing.skipRisky) {
		state.internalsError = say('étape sautée : le démarrage précédent ne s\'est pas terminé', 'skipped once: the previous start did not finish');
		return Promise.resolve(null);
	}
	fluxing.risky('start');
	state.internalsPromise = loadInternals()
		.then((internals) => {
			state.internals = internals;
			state.internalsError = null;
			return internals;
		})
		.catch((error) => {
			state.internalsError = String(error?.message ?? error);
			report(`app functions unavailable: ${state.internalsError}`);
			return null;
		})
		.finally(() => {
			fluxing.risky('done');
			state.internalsPromise = null;
			fluxing.refreshSettings();
		});
	return state.internalsPromise;
}

function report(text) {
	console.warn(`${TAG} ${text}`);
	fluxing.log(text);
}

// --- Settings, kept by Fluxing in a small file in the Fluxer profile ---

/** Keeps only what the extension stores, with a known value for every field. */
function applySettings(value) {
	const next = structuredClone(DEFAULTS);
	for (const slot of SLOTS) {
		const action = value?.actions?.[slot];
		if (ACTION_IDS.includes(action)) next.actions[slot] = action;
	}
	if (typeof value?.modKey === 'string' && value.modKey.length > 0 && value.modKey.length <= 32) next.modKey = value.modKey;
	next.replyMention = value?.replyMention !== false;
	next.confirmDelete = value?.confirmDelete !== false;
	state.settings = next;
}

function saveSettings() {
	fluxing.settings.write(state.settings).catch((error) => report(`save failed: ${error?.message ?? error}`));
}

fluxing.settings
	.read()
	.then((value) => {
		applySettings(value);
		state.settingsLoaded = true;
		fluxing.refreshSettings();
	})
	.catch((error) => report(`load failed: ${error?.message ?? error}`));
