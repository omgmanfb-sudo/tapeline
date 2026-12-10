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
