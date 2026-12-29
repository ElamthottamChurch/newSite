# Parish Directory (Phone OTP) Setup Guide

Secure, invite-only **Parish Directory** (`directory.html`) powered by **Firebase Phone Authentication (SMS OTP) + Cloud Firestore**.

> **Privacy First:** Real parishioners' phone numbers, house names, and addresses are **never committed to this public GitHub repository**. Everything lives inside your **private Cloud Firestore** database protected by server-enforced `firestore.rules`.

---

## 1. Firebase Console Setup
1. Open your Firebase project (or create one at [Firebase Console](https://console.firebase.google.com/)).
2. **Billing note:** Firebase Phone Auth (SMS OTP) requires the **Blaze (pay-as-you-go)** plan (includes free daily quota for testing/low volume). For free local testing before enabling SMS, add test phone numbers under **Authentication → Sign-in method → Phone → Phone numbers for testing**.
3. **Authentication → Sign-in method → Enable `Phone`**.
4. **Authentication → Settings → Authorized domains → Add:**
   - `elamthottamchurch.github.io`
   - `localhost`
5. Paste your Web App `firebaseConfig` into [`assets/js/firebase-config.js`](../assets/js/firebase-config.js).
6. **Firestore Database → Rules:** Paste and publish [`firestore.rules`](../firestore.rules).

## 2. Seed Initial Admin (`+917034863808`)
In **Firestore Database → Data → Start collection:**
- **Collection ID:** `directoryAuth`
- **Document ID:** `+917034863808`
- **Fields:**
  | Field | Type | Value |
  | --- | --- | --- |
  | `phone` | string | `+917034863808` |
  | `role` | string | `admin` |
  | `active` | boolean | `true` |
  | `name` | string | `Parish Admin` |

## 3. Import All 393 Directory Entries (One Click!)
1. Open **`directory.html`** and sign in with **`+917034863808`** via SMS OTP.
2. Click **Admin Panel → Bulk Import & Backup → Import Seed JSON**.
3. Select your private local file **`directory-seed.local.json`** *(kept strictly gitignored on your computer — contains 50 consecrated religious + 310 families across Wards 1–17 + 33 cooperating/outside families from *Bava Spandhanam* pp. 66–77)*.
4. Every family's valid mobile number is **automatically mapped to `/directoryAuth/{+91...}`** so registered members can immediately sign in via OTP — and `+917034863808` stays `admin`.

## 4. Two Minor Printed-PDF Items to Check After Import
- **Ward 12 #16 (`സോജോ, പുഷ്പമംഗലം`):** Printed in the PDF as `9.71508E+11` (Excel scientific notation — likely a UAE `+971 508...` number). Click **Edit** in the Admin panel to fill in the full number.
- **Ward 5 Cooperating #6 (`ഫ്രാങ്ക്ളിൻ ജെ. കൈതത്തറ`):** Printed as `+1408542062` (10 digits instead of 11 for US `+1`). Click **Edit** if you have the full number.
