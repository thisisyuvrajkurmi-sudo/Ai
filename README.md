# AI Command Center

Four agents (Email, YouTube, Instagram, Messages) in one installable PWA. Only real data is shown. Disconnected or unsupported services say so.

## What works today
- **Email**: Gmail read-only via Google OAuth. Important, unread and promotional flags, search, AI-drafted replies you approve.
- **YouTube**: uploads from your subscriptions, watchlist. The API does not expose private recommendations or the notification bell.
- **Instagram**: shown as unavailable. Meta only exposes Business/Creator data after app review (see "Finishing Instagram").
- **Messages**: shown as unavailable. Browsers cannot read SMS or WhatsApp (see "Finishing Messages").
- Universal command box with routing, combined report and AI summary, voice input/output, notification centre, activity history, settings.

## 1. Download and upload to GitHub
1. Unzip the project. 2. On github.com click **New repository**, name it `ai-command-center`, leave it empty.
3. Click **uploading an existing file**, drag in the *contents* of the folder (api, public, package.json, vercel.json, .env.example, README.md), then **Commit changes**.
Make sure `.env` files with real secrets are never uploaded.

## 2. Deploy on Vercel
1. vercel.com > **Add New > Project** > import the repo. Framework preset: **Other**. Click Deploy.
2. Note your URL, e.g. `https://ai-command-center.vercel.app`.

## 3. Google OAuth credentials
1. console.cloud.google.com > create a project.
2. **APIs & Services > Library**: enable **Gmail API** and **YouTube Data API v3**.
3. **OAuth consent screen**: External, add yourself under **Test users**. Add scopes `gmail.readonly` and `youtube.readonly`.
4. **Credentials > Create credentials > OAuth client ID** > Web application. Authorized redirect URI: `https://YOUR-URL/api/auth?action=callback`.
5. Copy the Client ID and secret.

## 4. Environment variables (Vercel > Settings > Environment Variables)
See `.env.example`: `APP_URL`, `SESSION_SECRET` (long random string), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`. The AI layer works with any OpenAI-compatible endpoint. Redeploy after saving.

## 5. Install on Android
Open the Vercel URL in Chrome, tap **⋮ > Install app** (or Add to Home screen). It opens full-screen with the app icon. Tokens stay in an encrypted httpOnly cookie, never in frontend code.

## Finishing Instagram
Convert the account to Business/Creator, link a Facebook Page, create an app at developers.facebook.com, request `instagram_basic`, `instagram_manage_comments`, `instagram_manage_insights`, add `api/instagram.js` calling the Graph API, and replace the `off` entry for `instagram` in `public/app.js`.

## Finishing Messages
Android SMS: build a small native companion app that POSTs messages to your own `api/messages.js`. WhatsApp: WhatsApp Business Cloud API webhook storing messages in a database (e.g. Vercel Postgres). Then replace the `off` entry for `messages` in `public/app.js`.

## Notes
Google shows an "unverified app" warning while the app is in testing. That is normal for personal use. Notification read/clear state is stored in the browser only.
