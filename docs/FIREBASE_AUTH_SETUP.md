# Firebase Member Login Setup Guide (~10 Minutes)

Enable **real, invite-only login** for specific church members on GitHub Pages using **Firebase Authentication + Cloud Firestore** (free Spark tier, server-enforced security rules).

---

## 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) → **Create a project** (e.g., `elamthottam-pally`).
2. Inside the project, click **Web (`</>`)** to register a web app and copy the `firebaseConfig` object.
3. Paste those values into [`assets/js/firebase-config.js`](../assets/js/firebase-config.js) and push to `main`.
   *(Firebase Web `apiKey` / `projectId` are public identifiers — real access control is enforced by `firestore.rules`.)*

## 2. Enable Sign-In Providers & Authorized Domains
1. **Authentication → Get started → Sign-in method:**
   - Enable **Google** (recommended — emails are automatically verified!).
   - *(Optional)* Enable **Email/Password** (note: `firestore.rules` requires `email_verified == true`, so new email users click a verification link once).
2. **Authentication → Settings → Authorized domains → Add domain:**
   - `elamthottamchurch.github.io`
   - `localhost` *(already present by default — do NOT include `http://` or port numbers)*

## 3. Create Firestore Database & Deploy Security Rules
1. **Firestore Database → Create database** → choose a nearby region (e.g., `asia-south1` Mumbai) → start in **Production mode**.
2. Open the **Rules** tab, paste the full contents of [`firestore.rules`](../firestore.rules), and click **Publish**.
   *(Or deploy via CLI: `npx -y firebase-tools@latest deploy --only firestore:rules --project <PROJECT_ID>`.)*

## 4. Add Your First Admin Account
1. In **Firestore Database → Data**, click **Start collection**:
   - **Collection ID:** `allowedMembers`
   - **Document ID:** your email in **all lowercase** (e.g., `babbapallyelamthottam@gmail.com`)
   - **Fields:**
     | Field | Type | Value |
     | --- | --- | --- |
     | `email` | string | `babbapallyelamthottam@gmail.com` *(exact lowercase match)* |
     | `role` | string | `admin` |
     | `active` | boolean | `true` |
     | `displayName` | string | `Parish Admin` |
2. Open **`members.html`** on your site and sign in with that Google account!
3. Once inside as Admin, you can **post private notices**, **add private document links**, and **approve/remove members** right from the dashboard — no need to touch Firebase Console again.

---

## Security Notes
- **No public self-signup** is exposed on `members.html`.
- Even if someone signs in with a valid Google account, **Firestore denies all reads/writes** unless their lowercase email exists in `allowedMembers` with `active: true`.
- `members.html`, `firebase-config.js`, and `members.js` are **excluded from service worker caching** (`sw.js`) so private session screens never persist offline.
- To disable someone's access instantly, uncheck `active` or click **Remove** in the Admin panel.
