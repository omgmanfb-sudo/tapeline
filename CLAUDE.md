# Rules for working on Tapeline

These are the owner's rules. Follow them for every change.

1. **Keep it readable for a beginner.** Plain JavaScript, short files, clear names, a comment at the top of each file saying what it does.
2. **Screens go in `pages/`.** One file (or one small folder) per screen.
3. **Shared pieces go in `components/`.** Anything used by more than one screen: charts, the filter bar, the trade form, pop-up messages.
4. **Saving and loading goes in `data/`.** Supabase sync, this-device storage, CSV import and export, screenshots.
5. **One job per file.** If a file does two things, split it.
6. **No file over 300 lines.** Split it before it gets there.
7. **Check before writing new code.** Search the project for something that already does the job and reuse it.
8. **Clean up one folder at a time, without changing what the app does.**

## Where things live

| Folder / file | What goes there |
|---|---|
| `index.html` | Page layout and styles. Loads `config.js`, then `app.js`. |
| `app.js` | Starts the app. Sends every click, keypress, typing and form to the right file. |
| `router.js` | Picks the screen from the address (`#trades`, `#reports`...) and draws it. |
| `pages/` | One file per screen. `pages/reports/` has one file per Reports tab. |
| `components/` | Shared pieces: charts, filter bar, trade form, screenshots, pop-up message. |
| `data/` | Saving and loading. `data/state.js` holds everything the app remembers while running. |
| `utils/` | Small helpers with no screen of their own: dates, money, trade maths, filters, stats. |

## How the code fits together

- Files use plain ES modules (`import` / `export`). There is no build step: Netlify serves the files as they are.
- Values that several files change (the trade list, the current screen, and so on) live in `data/state.js` and are used as `state.trades`, `state.detailId`...
- Buttons say what they do with `data-act="..."`. Each screen has an `...Actions(a, b)` function that handles its own buttons, and `app.js` passes every click to them.
- When you add a new `.js` file, add it to the `SHELL` list in `sw.js` so the app still opens offline.

## Checking a change

Open the app locally (for example `npx serve .`) and click through every screen. Nothing should look or behave differently unless that was the point of the change.
