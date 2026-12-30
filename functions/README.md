# Sakura CRM password functions

The Functions use Node.js 22, Firebase Admin SDK, Firebase Functions v2, and Argon2id. The frontend expects these callable function names:

- `submitWorkerRequest`
- `verifyWorkerPassword`
- `changeWorkerPassword`
- `initializeLegacyWorkerPassword`

`deliverTemporaryPassword` reacts to an approved `workerRequests` document and sends a one-time code to its verified Telegram ID. The plaintext code only exists in function memory and the Telegram message; Firestore stores its Argon2id hash.

## Secrets and deployment

From the project root, select the `carpet-crm-1fc8a` Firebase project (the checked-in `.firebaserc` currently selects it), then set the secrets through the Firebase CLI prompts:

```powershell
firebase functions:secrets:set TELEGRAM_BOT_TOKEN
firebase functions:secrets:set TEMP_PASSWORD_HMAC_KEY
```

Use the bot token already used by the Sakura Telegram bot. Set `TEMP_PASSWORD_HMAC_KEY` to a fresh random secret of at least 32 bytes. Do not put either value in source control or send it in chat.

Install/build the Functions and frontend, then deploy only after confirming the Firebase CLI is signed into the intended project:

```powershell
Set-Location functions
npm ci
Set-Location ..
npm run build
firebase deploy --only functions,hosting
```

## Legacy workers

Workers without a `passwordHash` can use “Eski profil uchun parol o‘rnatish” inside the Telegram Mini App. The backend verifies Telegram `initData` and requires its Telegram ID to match the existing `workers.telegramId`. A profile without a verified Telegram ID needs an admin-managed identity pairing before this flow can work.

## Access boundary

These Functions validate passwords, but the rest of the app still uses the Firestore client directly. No Firestore rules file is checked into this repository, and Firebase Authentication is not enabled. The password flow is therefore an app login barrier, not a complete Firestore authorization boundary.
