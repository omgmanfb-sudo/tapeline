# Tapeline

Tapeline is a personal trade journal. It runs in the browser, installs on your phone and computer like an app, and syncs your trades, daily journal and screenshots between devices. Claude, or any AI app that supports MCP, can connect to it to read your journal and leave suggestions.

It's plain HTML and JavaScript with no build step. It's hosted for free on Netlify (or any static host) and uses a free Supabase project for sign-in, sync and storage.

## What's in this repository

| Path | What it is |
|---|---|
| `index.html` | The page layout and styles |
| `app.js` | Starts the app and connects clicks, typing and forms to the right screen |
| `router.js` | Picks which screen to show from the address (`#trades`, `#reports`...) |
| `pages/` | One file per screen (Dashboard, Trades, Calendar, Journal, Reports, Coach, Import, Settings) |
| `components/` | Pieces shared by several screens: charts, filter bar, trade form, pop-up messages |
| `data/` | Saving and loading: Supabase sync, this-device storage, CSV import/export, screenshots |
| `utils/` | Small helpers: dates, money, trade maths, filters, statistics |
| `CLAUDE.md` | The rules for keeping the code tidy |
| `config.js` | Your Supabase project address and public key (fill in once) |
| `manifest.webmanifest`, `sw.js`, `icons/` | What makes it installable and work offline |
| `supabase/schema.sql` | Creates the database tables, security rules and screenshot storage |
| `supabase/functions/mcp/index.ts` | The AI connection point (MCP server) |
| `netlify.toml` | Hosting settings |

## Setup (about 20 minutes, once)

### 1. Create the Supabase project (sync and sign-in)

1. Sign up at [supabase.com](https://supabase.com) and create a new project (the free plan is enough). Pick a region near you and save the database password somewhere safe.
2. In the project, open **SQL Editor**, paste the whole of `supabase/schema.sql`, and press **Run**.
3. Open **Project Settings > API**. Copy the **Project URL** and the **anon public** key into `config.js`.

### 2. Put the app online (Netlify)

1. Sign up at [netlify.com](https://www.netlify.com) with your GitHub account.
2. Choose **Add new site > Import an existing project > GitHub**, and pick the `tapeline` repository. Leave the build command empty and the publish directory as `.`, then deploy.
3. Copy your site address, for example `https://your-tapeline.netlify.app`.
4. Back in Supabase, open **Authentication > URL Configuration**. Set **Site URL** to your site address, and add the same address under **Redirect URLs**.

### 3. Create your account and install the app

1. Open your site address, go to **Settings** and choose **Create account**. Confirm the email Supabase sends you, then sign in.
2. Install it:
   - **iPhone or iPad:** open the site in Safari, tap Share, then **Add to Home Screen**.
   - **Android:** open it in Chrome and tap **Install app** (or the menu, then **Add to Home screen**).
   - **Computer:** in Chrome or Edge, click the install icon in the address bar.
3. Sign in on each device. Everything stays in step from then on.

### 4. Connect Claude or another AI (optional)

1. In Supabase, open **Edge Functions** and create a function named `mcp`. Paste in the contents of `supabase/functions/mcp/index.ts` and deploy it. In the function's settings, turn **Verify JWT** off. The function checks its own Tapeline keys instead.
   (With the Supabase CLI: `supabase functions deploy mcp --no-verify-jwt`.)
2. In Tapeline, go to **Settings > AI access**, type a name such as "Claude" and choose **Create key**. Copy the key. It is shown only once.
3. Add the connection in your AI app:
   - **Claude (web, desktop or mobile):** Settings > Connectors > **Add custom connector**. Paste the **URL with key** that Tapeline shows.
   - **Apps that accept headers** (Claude Code, Claude Desktop's config file, other MCP clients): use the server address `https://<your-project>.supabase.co/functions/v1/mcp` with the header `Authorization: Bearer <your key>`.

Then you can ask, for example, "Look at my Tapeline journal and tell me what's costing me the most money." The AI can read your trades, stats, journal and earlier suggestions, and can add suggestions to your inbox (the **AI coach** page). It can't change or delete trades. Revoke a key in Settings at any time.

### 5. In-app coach and price charts (optional)

- **AI coach:** paste an Anthropic API key under **Settings > AI coach** to chat about your trading inside Tapeline. The key is stored only in that browser, and you pay per use on your Anthropic account.
- **Price charts:** a free key from [alphavantage.co](https://www.alphavantage.co/support/#api-key) under **Settings > Price charts** shows daily price charts on each stock trade. Intraday charts need their paid plan.

## Keeping a backup

**Import and settings > Download CSV** saves every trade to a file that Tapeline can import again.

## Privacy and security notes

- Every table is protected by row-level security, so a signed-in person can only ever reach their own rows. The anon key in `config.js` is designed to be public.
- AI keys are stored only as SHA-256 hashes. A "URL with key" contains the key itself, so treat that URL like a password and revoke it if it leaks.
- The Anthropic and Alpha Vantage keys never leave your browser, except in calls to those services.
