<p align="center">
  <img src="extension/icon.svg" alt="MessageClickAction" width="96">
</p>

<h1 align="center">MessageClickAction</h1>

<p align="center">
  <b>Click a message to act on it: edit, reply, delete, quote, copy, react, pin, open its thread</b><br>
  <a href="https://github.com/eurofutur/fluxer-message-click-action/releases"><img src="https://img.shields.io/github/v/release/eurofutur/fluxer-message-click-action?style=flat-square&label=Release" alt="Latest release"></a>
  <a href="https://github.com/eurofutur/fluxing"><img src="https://img.shields.io/badge/Fluxing-extension-4641d9?style=flat-square" alt="A Fluxing extension"></a>
  <img src="https://img.shields.io/badge/Linux-supported-2ea44f?style=flat-square" alt="Linux supported">
  <img src="https://img.shields.io/badge/Windows-experimental-f0b232?style=flat-square" alt="Windows experimental">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-yellow?style=flat-square" alt="AGPL-3.0"></a>
</p>

A [Fluxing](https://github.com/eurofutur/fluxing) extension for the Fluxer desktop app. A double click, a triple click or a modifier click (Shift by default) on the body of a message runs an action, one for your own messages and one for everyone else's:

| | Your message | Someone else's |
| --- | --- | --- |
| Shift + click | Reply | Reply |
| Double click | Edit | Open thread |
| Triple click | Delete | Delete |

Every slot can be set to any of: None, Delete, Reply, Edit, Quote, Copy Link, Copy ID, Copy User ID, React, Pin, Copy content, Open thread. The modifier key can be changed, the reply can mention the author or not (the *@ On* of the reply bar), and Delete can ask for confirmation or not. All of it in *Settings › Extensions › MessageClickAction*.

The actions are the app's own (the same the message menu runs), with the app's own permission check: an action you may not do on a message does nothing. Links, buttons, pictures, reactions and the edit box keep their normal click.

> [!NOTE]
> Unofficial, not affiliated with Fluxer. Makes no network request of its own. Settings are kept in `fluxer-message-click-action.json` in the Fluxer profile.

## Install

One line (needs `git`):

```sh
curl -fsSL https://raw.githubusercontent.com/eurofutur/fluxing/main/scripts/get.sh | bash -s -- fluxer-message-click-action
```

Or from a clone:

```sh
git clone --recursive https://github.com/eurofutur/fluxer-message-click-action.git
cd fluxer-message-click-action
scripts/install.sh
```

Then quit Fluxer completely (tray icon › Quit) and start it again. Windows: quit Fluxer, then `powershell -ExecutionPolicy Bypass -File scripts\install.ps1` from a clone (experimental, no admin rights). If Fluxing is already installed, the extension can also be installed from *Settings › Extensions*.

> [!TIP]
> Update from the app: *Settings › Extensions › MessageClickAction › Update*, or run the one line again. From a clone: `git pull --recurse-submodules && scripts/install.sh`. Remove with `scripts/uninstall.sh`.

## How it works

- The message under the click is found through the attributes Fluxer writes on it (`data-message-id`, `data-channel-id`, `data-flx-author-self`).
- The app functions (edit, reply, delete, pin, copy, react, thread) are resolved by source path through the `module-map.json` Fluxer ships, the first time a message is clicked; nothing in the app is patched.
- A triple click arrives after a double click: when a triple action is set, the double action waits 300 ms for a possible third click.
- *Quote* has no equivalent in Fluxer: the content is put in the composer as a block quote (`> …`).
- Fluxer has a double click of its own on messages (edit yours, reply to the others, when its "double click actions" setting is on). It is kept out of the way when the extension has an action for the double or the triple click; set both to *None* to get it back. Alt + click is Fluxer's *mark as unread*: keep that in mind if you choose Alt as the modifier key.

## Development

`node --test test/` (Node ≥ 22.5). No dependency, no build. The extension is in `extension/`: `page-*.js` and `style.css`, loaded in order in the page. There is no main-process part: Fluxing (1.3 or later) keeps the settings. `scripts/` holds the install, uninstall and doctor wrappers; `fluxing/` is the submodule. Built on [Fluxing](https://github.com/eurofutur/fluxing).
