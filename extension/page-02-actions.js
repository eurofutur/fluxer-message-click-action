// fluxer-message-click-action, page side: the actions, each one a call to the
// app's own function (the same the message menu calls), gated on the app's own
// permission check for that message.

/** The message element around a click target, with the ids the app writes on it. */
function messageElementOf(target) {
	const element = target instanceof Element ? target.closest('[role="article"][data-message-id][data-channel-id]') : null;
	if (!element) return null;
	return {element, messageId: element.dataset.messageId, channelId: element.dataset.channelId, own: element.dataset.flxAuthorSelf === 'true'};
}

async function runAction(action, hit) {
	if (action === 'none') return;
	const internals = await ensureInternals();
	if (!internals) return;
	const message = internals.messages.getMessage(hit.channelId, hit.messageId);
	if (!message) {
		report(`message ${hit.messageId} not in the store`);
		return;
	}
	const channel = internals.channels.getChannel(hit.channelId) ?? null;
	const can = internals.getMessagePermissions(message, channel ?? undefined) ?? {};
	const i18n = internals.i18n;
	const settings = state.settings;
	try {
		switch (action) {
			case 'edit':
				if (can.canEditMessage) internals.startMessageEdit(message);
				break;
			case 'reply':
				if (!can.canSendMessages) break;
				internals.requestMessageReply(message, {mention: settings.replyMention, sourceChannel: channel ?? undefined});
				// A member may ask to be mentioned in replies; the switch of the extension wins when it is off.
				if (!settings.replyMention) internals.setReplyMentioning(message.channelId, false);
				break;
			case 'delete':
				if (can.canDeleteMessage) internals.requestDeleteMessage(message, i18n, !settings.confirmDelete);
				break;
			case 'pin':
				if (can.canPinMessage) internals.requestMessagePin(message, i18n, {shiftKey: false});
				break;
			case 'copyLink':
				internals.requestCopyMessageLink(message, i18n, channel ?? undefined);
				break;
			case 'copyId':
				internals.requestCopyMessageId(message, i18n);
				break;
			case 'copyUserId':
				internals.copy(i18n, String(message.author?.id ?? ''));
				break;
			case 'copyContent':
				if (internals.getEffectiveContent(message)) internals.requestCopyMessageText(message, i18n);
				break;
			case 'react':
				if (can.canAddReactions) internals.triggerAddReaction(message);
				break;
			case 'thread':
				openThreadOf(internals, message, channel, can);
				break;
			case 'quote':
				await quote(internals, message);
				break;
			default:
				break;
		}
	} catch (error) {
		state.lastError = `${action}: ${error?.message ?? error}`;
		report(`${action} failed: ${error?.message ?? error}`);
	}
}

/** The thread started from this message, or the "new thread" pane when there is none yet. */
function openThreadOf(internals, message, channel, can) {
	// A thread started from a message has the id of that message.
	const thread = internals.threads.getThread(message.id);
	if (thread) {
		internals.openThread(thread);
		return;
	}
	if (channel && can.canCreateThread) internals.openCreateThread(channel, message.id);
}

// Fluxer has no quote action: the content is put in the composer as a block
// quote, through the paste path of the editor (text with line breaks), or
// else as typed text.
const QUOTE_FOCUS_WAIT_MS = 60;

async function quote(internals, message) {
	const content = internals.getEffectiveContent(message);
	if (!content) return;
	const text = `${content.split('\n').map((line) => `> ${line}`).join('\n')}\n`;
	internals.bus.dispatch('FOCUS_TEXTAREA', {channelId: message.channelId});
	await new Promise((resolve) => setTimeout(resolve, QUOTE_FOCUS_WAIT_MS));
	const active = document.activeElement;
	const box = active instanceof HTMLElement && active.matches('[data-channel-textarea]') ? active : document.querySelector('[data-channel-textarea]');
	if (!(box instanceof HTMLElement)) {
		report('quote: composer not found');
		return;
	}
	box.focus();
	const before = box.textContent;
	try {
		const data = new DataTransfer();
		data.setData('text/plain', text);
		box.dispatchEvent(new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: data}));
	} catch {}
	await new Promise((resolve) => setTimeout(resolve, 0));
	if (box.textContent === before) document.execCommand('insertText', false, text);
}
