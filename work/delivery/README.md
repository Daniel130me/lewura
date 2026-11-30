# Lewura — Updated Clickable Prototype

**Arrive well. Stay beautifully.** — now with the complete onboarding journey and the full listing-creation wizard integrated into the original experience.

## Launch

Open **`lewura.html`** in any modern browser (double-click, or serve the folder and open the file). No build step, no server and no backend required — it is one self-contained HTML file, exactly like the original prototype.

> An internet connection is needed only for the Google font and Unsplash placeholder photos; the UI falls back gracefully without them.

## What is new

| Journey | Entry points | Route |
|---|---|---|
| **Onboarding** (Create account → Verify email → Create password → Complete your account → personalised home) | Header **Sign up** buttons, menu, profile "Log in or sign up" row, locked-page Sign up | `#/onboarding` |
| **Listing wizard** (Location → Utility bill → Capacity → Amenities → Photos → Photo review → Title → Price → Discounts → House rules → Safety → Preview → Create) | Host dashboard **Create New Listing**, top bar **+ Add a New Listing**, bottom-nav **New Listing**, provider success modal **List a property**, Listings page **Add New Listing / + Add new** | `#/host/new` (preview at `#/host/preview`) |

Everything else from the original prototype (search, stays, services, checkout, payments, My Trip, inbox, host dashboard, admin verification console) is untouched and still works.

The pre-integration original source is preserved at `original/lewura-original.html` for review or rollback. The `flow/` and `Listing/` reference screenshots from the original archive are kept alongside.

## Try the two new journeys

1. **Onboarding:** click **Sign up** → enter an email (the simulated 4-digit code is shown in a purple banner — no real email is sent) → set a password (8+ characters) → complete your account (name, country, phone, date of birth 18+, 11-digit NIN, accept terms) or press **Skip** → you land on the home page with a personal greeting.
2. **Listing:** from your account choose **Become a Provider → Property host or manager** → **List a property** → complete the 11 steps (each has **Save & Skip**, which preserves progress; photos are uploaded from your device and previewed instantly) → **Review** shows the guest-facing preview with **Create listing / Edit** → after creating, the listing appears under **My listings** with status chips and goes through the existing Lewura verification flow (Admin console at `#/admin` can approve it, after which it appears publicly with your photos).

## Notes

- Accounts, drafts, listings, bookings and photos are simulated in `localStorage` only — no real backend, payment, verification or messaging service is connected (consistent with the original prototype).
- The classic one-page listing form from the original prototype is still available at `#/host/classic` (linked from the wizard footer).
