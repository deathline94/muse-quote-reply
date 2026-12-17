# Muse.ai Quote Selected Text & Partial Reply

**Quote-reply to just one part of a Muse answer — highlight the text, click Quote, done.**

Muse (muse.ai) lets you reply to a whole message, but there's no built-in way to highlight one sentence or paragraph from an agent response and quote only that part. I kept copy-pasting excerpts and manually adding `>` in front of every line, so I wrote this little userscript to do it for me.

Select any text in a response, a floating **Quote** button appears above your selection, click it and the excerpt lands in the chat composer as a Markdown blockquote with the cursor right below it, ready for your reply. That's it. No frameworks, no tracking, no bloat — one file, zero dependencies.

## Install

You need a userscript manager first: [Violentmonkey](https://violentmonkey.github.io/) (what I use) or [Tampermonkey](https://www.tampermonkey.net/). Then pick whichever mirror you like — they all auto-update from this repo:

| Where | Link |
|---|---|
| GreasyFork | [Install from GreasyFork](https://greasyfork.org/en/scripts/611213-muse-ai-quote-selected-text-partial-reply) |
| ScriptCat | [Install from ScriptCat](https://scriptcat.org/en/script-show-page/9676) |
| OpenUserJS | [Install from OpenUserJS](https://openuserjs.org/scripts/deathline94/Muse.ai_Quote_Selected_Text_Partial_Reply) |
| Direct | [muse-quote-reply.user.js](https://raw.githubusercontent.com/deathline94/muse-quote-reply/main/muse-quote-reply.user.js) |

## How it works

1. Highlight any part of a Muse response — one line or twenty.
2. A compact **Quote** button pops up right above your selection.
3. Click it. The text is inserted into the composer like this, and the input is focused right under it:

   > the exact part you highlighted

4. Type your reply underneath and send. Want to quote another part too? Highlight, Quote again — each quote gets its own block with clean spacing.

Press `Escape`, click outside, or clear the selection and the button goes away.

## Features

- **Partial replies** — quote a single sentence instead of the whole message, like quote-reply in a forum or chat app.
- **Multi-line and multiple quotes** in the same reply, appended cleanly.
- **Dark/light aware** — adapts to your theme automatically.
- **Shadow DOM isolated** — page styles can't break it, and it can't break the page.
- **Smart about what to ignore** — sidebars, buttons, search boxes, the chat input itself, and login screens never trigger it.
- **Works with Muse's composer** — both standard React textareas and rich `contenteditable` / Lexical editors, keeping the native undo stack.
- **Private by design** — `@grant none`, no network calls, no tracking, no storage. It never reads or sends your chats anywhere; it only touches your selection and the composer.
- **CSP-friendly** — no `innerHTML`/`outerHTML`, so strict Content Security Policy and Trusted Types setups stay happy.

## Compatibility

- Tested on **Firefox + Violentmonkey** (my daily setup). Works with **Tampermonkey** too, including Chromium browsers.
- Runs on `muse.ai` and its subdomains only.

## FAQ

**Is this an official Muse/Meta feature?**
No. It's a small open-source userscript I wrote for myself and shared. Not affiliated with Meta.

**Does it send my conversations anywhere?**
No. There's no server, no analytics, no network code at all. Open the file and check — it's one readable script.

**Why doesn't the Quote button show up?**
Make sure you're selecting text inside an agent response (not the sidebar, buttons, or the input box), and that your userscript manager has the script enabled for muse.ai. If Muse changes its page layout, open an issue and I'll fix it.

**Can I quote from my own messages too?**
Yes — any selectable text in the conversation works, not just agent responses.

**Does it work on mobile?**
Userscript managers are mainly a desktop thing. If your mobile browser supports Violentmonkey/Tampermonkey, it should work the same way, but I haven't tested it there.

## Contributing / issues

Bug, idea, or Muse changed something and it broke? [Open an issue](https://github.com/deathline94/muse-quote-reply/issues). If it saves you the copy-paste dance, a ⭐ on the repo helps other Muse users find it.

## Licence

[MIT](LICENSE) — do what you want with it.
