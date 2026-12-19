# Tilawah (تلاوة)

A Quran reader, recitation and memorization companion built with Next.js and Firebase. The app is a static frontend; Firebase Authentication identifies users and Cloud Firestore stores account workspaces. Quran text and indexes are generated from the bundled archives at build time and served as static files, avoiding per-verse Firestore reads.

## Run locally

Requires Node.js 20 or newer.

```bash
npm ci
npm run dev
```

The `predev` and `prebuild` scripts generate the Quran files under `public/data/` from the bundled source archives. Those generated files are not committed. `npm run build` creates a static export in `out/`.

## Firebase setup

The included public web configuration identifies the `tilawahh` Firebase project. It is not a service-account credential. `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID` can override it at build time; see `.env.example`. Restrict the Firebase API key appropriately in Google Cloud and never add service-account credentials to client-side variables.

1. In Firebase Console, enable **Email/Password** and **Google** under Authentication and add each app domain to Authentication's authorized domains.
2. Create the project's **default Cloud Firestore database**. Review `firestore.rules` before deploying it. Deploying rules replaces the existing rules; merge them first if the database already contains other data.
3. Install the Firebase CLI and sign in to an account with access to the project. Then run:

   ```bash
   npm run build
   firebase deploy --only firestore:rules,hosting
   ```

   `firebase.json` serves the static `out/` directory and `.firebaserc` selects `tilawahh`. The Firebase CLI login and deployment must be performed by someone with the necessary Firebase project permissions.

The private circles rules are merged into `firestore.rules` (see `docs/circles-plan.md`). They are covered by emulator tests (`npm run test:emulator`; the "Circles rules (emulator)" workflow) and must pass before deployment; deploy them to a staging project before production.

Authentication, Firestore and Firebase Hosting are compatible with the Spark plan, subject to Firebase's free quotas and restrictions. Monitor usage in Firebase Console; quota exhaustion or network failure prevents account changes from syncing. No Cloud Functions or paid compute service is required.

## Account data and offline behavior

Signed-in users store preferences, Salah plans, wirds, Hifz ranges, vocabulary, threads, bookmarks, notes, mistake markers, Khatam plans, reading history and custom verse pairs in Firestore under their Firebase user ID. Rules restrict workspace access to the signed-in owner. Changes require a network connection. Reopen or reload on another device to fetch the latest workspace; changes are not pushed live between already-open devices. Conflicting writes are checked before saving, and errors are shown instead of silently treating a failed sync as successful. Each workspace category is limited to 850 KB by the client and Firestore document limits also apply.

From **Profile → Your data**, signed-in users can export their workspace as JSON and permanently delete their account. Deletion re-authenticates the user, leaves any circles they belong to (it is blocked while they still own one), removes the cloud workspace documents, deletes the Firebase sign-in account, then clears this device's copy; it needs no rule changes. Offline audio packs stay on the device until site data is cleared.

An account is required to use the app. Existing guest data remains on that device and is not automatically imported into an account. Audio and offline packs remain device-specific. Public thread sharing is currently unavailable. JSON backup import/export is available from the library. Firebase preview notes created under the earlier experimental notes path are not automatically imported into the new workspace.

## Private circles

Signed-in members can create or join invite-only circles from **Circles** in the sidebar. A circle shares one weekly page goal; members only ever see the group total ("3 of 5 reached this week's goal"). The only per-member signal stored is `reachedGoal` (true/false) and its `weekStart` — page counts, verses, and notes stay on the device. Invite links are long random codes expiring within 7 days and cannot be listed by clients. The circle rules in `firestore.rules` are merged but must be emulator-tested and deployed to staging first; see `docs/circles-plan.md` for the rollout steps and design notes.

## Checks

```bash
npm test
npm run test:emulator # circles rules in the Firestore emulator (needs Java); also runs in CI
npm run typecheck
npm run lint
npm run build
```

The tests mock Firestore requests; they do not replace an integration test against a configured Firebase project and deployed rules.

## GitHub Pages

The Pages workflow builds the static site and deploys it on pushes to `main`. To enable it:

1. Merge `.github/workflows/deploy-pages.yml` into `main`.
2. In the repository’s **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions** (not “Deploy from a branch”).
3. Run **Build and deploy GitHub Pages** from the Actions tab if it did not run after the merge. Once the deployment succeeds, open `https://bakar-star.github.io/tilawah/`.
4. Add `bakar-star.github.io` to Firebase Authentication’s authorized domains for sign-in.

For a local build, run `node scripts/build-gh-pages.mjs --base-path=/tilawah`. The static export is written to `/tmp/tilawah-gh-pages/out`. Public Firebase configuration is embedded at build time.

## Content sources

Quran text and metadata: Quran.com and bundled archives. Tajweed: AlQuran Cloud. Warsh and translations: fawazahmed0/quran-api. Morphology: mustafa0x/quran-morphology. Audio and optional live services use the providers listed in the app.
