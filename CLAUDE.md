# Hearth 2.0: notes for Claude

- The owner uses Hearth mostly on iPhone as a home-screen web app, and on a computer for planning.
  It is meant to replace Apple Calendar and Reminders completely. No native app, no Reminders sync.
- Keep it simple. Don't add features that weren't asked for; for bigger things, propose options first.
- End every answer with follow-up questions or suggestions.
- The design decisions come from three review rounds (artifacts "Hearth interview", "Hearth round two",
  "Hearth round three"). The README has the build steps and where they stand.

## Gotchas

- iPhone: inputs must be 16px or larger (or it zooms); nothing may be wider than the screen; respect safe areas;
  focus a field inside the tap itself or the keyboard won't open (see `src/shell/addSheet.ts`).
- The app must open without the network: never make startup wait for Supabase.
- Check changes in an emulated iPhone (Playwright `devices['iPhone 13']`) and at desktop width, in both looks.
- Run `npm test`, `npm run lint` and `npm run build` before pushing.
