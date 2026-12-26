# Hearth 2.0

Your calendar, tasks, goals and pages in one place, built to replace Apple Calendar and Reminders.
It's a web app: add it to the iPhone home screen, and use it in a browser on a computer.

## Where it stands

| Step | What | State |
| --- | --- | --- |
| 0 | Foundation: always opens (even offline), tabs and Add, Paper and Night looks, sign-in, sync | ✅ |
| 1 | Calendar: events and tasks, Apple-style repeats, Day / 3 days / Week / Month, sheets ✅ · calendar import ✅ | done |
| 2 | Adding: English + Russian smart line with highlights and Undo, lists as Inbox tabs, ticked tasks stay a day, long-press / right-click menu, keyboard shortcuts, voice via the keyboard mic | done |
| 3 | ~~Alerts (push notifications)~~: skipped, not needed for now | skipped |
| 4 | Goals, morning home, Pages, personal touches, a color for each sphere of life (colors done) | in progress |
| 5 | Computer extras: week planning with the Inbox beside it, the year view, dragging tasks onto the calendar | |

### Spheres of life (step 4)

Events, tasks and goals get a sphere from Goals 2027, shown by color: 📚 Growth, 🌿 Health & Body, 🫂 Family,
🥂 Socializing, 💋 Love, 🌸 Live for myself, 💵 Finances, 🗺️ Travel, 🏠 Home, 💼 Work.

- Ten colors, each easy to read in both Paper and Night, checked for contrast before they ship.
- Hearth sets the sphere by itself (from the imported calendar, the title or an emoji); you change it when it's wrong.
- In Month view the whole chip takes the color.

## Setting it up

1. **Database (once).** In Supabase → SQL Editor → New query, paste all of `supabase/schema.sql` and press Run.
   It adds a new `records` table and leaves the old Hearth's data alone. Sign-in uses the same account as before.
2. **Hosting.** In Cloudflare → Workers & Pages → Create → Import a repository, pick this repository.
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy` (settings are in `wrangler.jsonc`)
   - Preview command (if asked): `npx wrangler versions upload`
   - Path (under Advanced settings): leave empty, so commands run from the repository's top folder
   - Build variables (copy them from the old Hearth's project): `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
     They are needed while building. If Settings in the app has no Sync section, they were missing.
3. **Password reset links.** In Supabase → Authentication → URL Configuration, add the new site's address
   (for example `https://hearth2.pages.dev`) to the redirect URLs.

hearth-app.dev keeps pointing at the old Hearth until you move it.

## Working on it

```bash
npm install
npm run dev      # without a .env.local the app runs on this device only
npm test
npm run lint
npm run build
```

Copy `.env.example` to `.env.local` to sign in and sync during development.

## How it's built

- React 19, TypeScript, Vite, Zustand, Supabase. Fonts: Fraunces and Inter.
- **Records.** Everything is a small record (`src/data/types.ts`) saved on the device first and synced one by one
  (`src/data/sync.ts`). The newer edit of a record wins, on the device and on the server.
- **Always opens.** Signed in on a device, the app opens at once with the copy saved there and never waits for Supabase.
  The service worker (`public/sw.js`) gives the network 3 seconds, never saves error pages, and falls back to the saved copy.
- **Looks.** Paper from 07:00, Night from 19:00, or a fixed choice in Settings (`src/lib/look.ts`).
