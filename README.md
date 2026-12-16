# Muse.ai Quote Selected Text & Partial Reply

Muse.ai (Meta Muse) lets you reply to an entire message, but there is no built-in way to highlight just one sentence or paragraph from an agent response and quote only that part in your reply. This lightweight userscript adds a floating Quote button whenever you select text in a response and drops it straight into the chat input as a Markdown blockquote.

No frameworks, no tracking, no bloat. Just one small script for Firefox and Chromium browsers.

## Install

You need a userscript manager first: [Violentmonkey](https://violentmonkey.github.io/) or [Tampermonkey](https://www.tampermonkey.net/). Then install the script:

[Install muse-quote-reply.user.js](https://raw.githubusercontent.com/deathline94/muse-quote-reply/main/muse-quote-reply.user.js)

## What it does

- Highlight any part of a response on `muse.ai` and a compact **Quote** button appears right above your selection.
- Click **Quote** to insert the selected lines as a Markdown blockquote (`> ...`) into the chat composer and focus the input right below it so you can type your answer right away.
- Handles single-line and multi-line selections cleanly.
- Lets you quote multiple different parts in the same reply, appending each new quote on its own block with clean spacing.
- Adapts automatically to dark and light page themes and renders inside an isolated Shadow DOM so page styles never break it.
- Dismisses cleanly when you press `Escape`, click outside, or clear the selection.
- Ignores navigation sidebars, buttons, search boxes, the chat input itself, and login screens without a chat composer.

## Notes

- Tested primarily on Firefox with Violentmonkey. Works with Tampermonkey too.
- Supports both standard React textareas and rich `contenteditable` / Lexical editors.
- Uses `@grant none`, zero external dependencies, and no `innerHTML` / `outerHTML` so strict CSP and Trusted Types policies stay happy.
- MIT licensed.
