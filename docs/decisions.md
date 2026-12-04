# Decisions — Furry Tales

These decisions override the PRD, UI brief and tech spec where they differ.

---

## 1. One Photo Per Animal

Each animal has exactly **one** photo. The same photo is used for the small card, the expanded detail card and the admin screens. No galleries, no extra photos, no cover selection, no photo reordering.

The PRD and UI brief mention multiple photos; this decision replaces that.

**Implementation:** Use the existing `animal_photos` table with exactly ONE row per animal (`is_primary = true`, `position = 0`). The table structure is unchanged.

---

## 2. No Photo-Delete Endpoint

The `DELETE /api/center/animals/:id/photos/:photoId` endpoint is **NOT built**, because a photo is required for every animal.

The only photo actions are:
- **Set it when creating** — photo is required when `POST /api/center/animals` is called.
- **Replace it** — `POST /api/center/animals/:id/photos` replaces the single photo.

---

## 3. Allowed Values for gender, size and category

These fields are stored in lowercase exactly as listed below. Zod validation on the server is the only guard; anything else is rejected with 400.

| Field | Allowed values |
|---|---|
| `gender` | `"male"`, `"female"` |
| `size` | `"small"`, `"medium"`, `"large"` |
| `category` | `"dog"`, `"cat"`, `"other"` |

The database columns for `gender` and `size` are plain text columns; there is no database-level enum for them, so server-side Zod validation is the only enforcement.

---

## 4. Photo File Rules

- Allowed formats: **JPG, PNG, WebP** only (detected from file contents using `file-type`, not the extension).
- Maximum size: **5 MB**.
- Re-encoding: All uploads are re-encoded with **sharp** — auto-rotated from EXIF, resized to longest side ≤ 1600 px (never upscaled), all metadata stripped, output as WebP quality 80.

---

## 5. Animal Removal (Soft Delete)

Animals are **never hard-deleted**. "Remove" sets `status = "removed"`. The photo is kept in storage.

---

## 6. Animal Status Transitions

- `POST /api/center/animals` always creates with `status = "available"`.
- `PATCH /api/center/animals/:id/status` accepts `status` of `"adopted"` or `"available"` only when the animal is currently `"pending_pickup"`.
- `DELETE /api/center/animals/:id` (soft remove) is blocked if the animal is `"pending_pickup"` — returns 409.

---

## Phase 4 decisions

- **One photo per animal:** The same `photo_url` is used on the small card and, larger, in the detail panel. No galleries, carousels or thumbnail strips.
- **Age filter values:** Whole months (`animals.age_months`, 0 to 360). Age band mapping: Any age (no filter), Under 1 year (0 to 11), 1 to under 3 years (12 to 35), 3 to under 8 years (36 to 95), 8 years and over (96 to 360).
- **Visibility rule:** An animal is visible to adopters ONLY when `animal.status = 'available'` AND its center's status is `center.status = 'approved'`. No request parameter can override this.
- **Animal fields sent to adopters:**
  - List cards: `id`, `name`, `category`, `age_months`, `gender`, `size`, `photo_url`, `distance_km`, `center_name`, `center_city`.
  - Detail panel: those same fields plus `breed`, `good_with_kids`, `good_with_pets`, `vaccinated`, `neutered`, `description`, `story`, `status`. Nothing else (no center contact details, no center id, no document paths, no other users' data).
- **Detail view layout:** A full-width panel opened directly beneath the row of the clicked card (beneath the card itself on a one-column phone layout), so the order of cards never changes and no empty gaps appear.
- **Actions in detail panel:** "Add to favorites" and "Fill adoption form" are displayed as disabled buttons with visible text "Coming soon" until Phases 5 and 6. The small cards have no heart icon yet.
- **Food store card:** Displayed on the Home page as a non-clickable "Coming soon" card.
- **Navigation:** Navigation links only to pages that exist (`/home` and `/animals`). No links for Favorites, Food Store, or My Applications.
- **Center vs Adopter animal endpoints:** Center pages use only `/api/center/*` for animals. Adopter pages use only `/api/animals`. Never share one client helper between the two areas.

---

## Phase 5A decisions

- **Application form fields:** Exactly these sections, in order: Applicant Details (full name, phone, email prefilled, address, confirm age 18+), Home & Lifestyle (house or apartment, owned or rented, landlord permission if rented, outdoor space), Household (number of adults, children ages free-text, other pets free-text), Experience (pets owned before, hours alone daily), Motivation & Care (why adopting, who cares for pet, vet-care commitment), Consent (agree to home/center visit AND adoption policy). All required unless noted.
- **Re-applying after rejection/cancellation:** An adopter may submit a new application after a previous application for the same animal became `rejected`, `not_selected`, or `cancelled`. The only block is an existing `pending` application for the same animal. The database unique index enforces this; the server maps Prisma P2002 error to HTTP 409.
- **Email recipients:** Application-received confirmation → logged-in adopter's own account email. New-application notification → center's `contact_email` (loaded fresh from DB, never from the browser).
- **Center contact details in applications:** Center address, phone, and contact_email are shown to an adopter ONLY inside an application whose status is `approved`. Not shown for pending, rejected, not_selected, or cancelled applications.
- **Phone field:** Not prefilled. Adopter must type it in the form.
- **Name and email fields:** Prefilled from the logged-in user's account data (`req.user.name`, `req.user.email`). Adopter may edit the name; email is read-only.
- **No persistent form state:** The in-progress form lives in React component state only. No localStorage, no sessionStorage. If the page is refreshed, the form resets.
- **Animal availability check:** `POST /api/applications` rejects with 409 if the animal's status is not `available` or its center's status is not `approved`. The check is done inside the database query (no two-step check-then-insert).
- **Withdraw (cancel) rule:** Only the adopter who owns the application can cancel it, and only while it is `pending`. Status is set to `cancelled`. No email is sent on cancellation (adopter initiated it).
- **"Fill adoption form" button:** Enabled in `AnimalDetailPanel` when the detail panel is loaded. Navigates to `/apply/:animalId`. A "pending application" indicator is shown if the adopter already has a pending application for that animal (detected from `GET /api/applications/mine` cached in the page).
- **My Applications navigation link:** Added to `AdopterLayout` nav (desktop and mobile). It links to `/my-applications` and is visible now that the page exists.
- **Scope:** Phase 5A covers only the adopter side. `GET /api/center/applications`, `PATCH /api/center/applications/:id/approve`, and `PATCH /api/center/applications/:id/reject` are NOT built in this phase (Phase 5B). The existing "PHASE 5" TODO comments in center animal code are left untouched.

---

## Phase 5A final application form fields

These field names are final and canonical. They are used identically in the server's `form_data` Zod schema, the database's `form_data` JSON column, and the React form's payload. A mismatch is a 400.

| Field | Server type | Rule |
|---|---|---|
| `full_name` | string | Required, trimmed, 2–100 chars |
| `phone` | string | Required, trimmed, min 7 chars (auth rule, required) |
| `email` | string | Required, valid RFC email, max 150, lowercased |
| `address` | string | Required, trimmed, 5–300 chars |
| `is_adult` | boolean | Must be literal `true` |
| `home_type` | enum | `"house"` or `"apartment"` |
| `ownership` | enum | `"owned"` or `"rented"` |
| `landlord_permission` | boolean \| null | `true` or `false` when ownership = "rented"; `null` when "owned" |
| `outdoor_space` | boolean | Required boolean (not a string "yes"/"no") |
| `adults_count` | integer | Real JS number (no string coerce), integer, 1–20 |
| `children` | string | Required, trimmed, 1–100 chars; write "none" if no children |
| `other_pets` | string | Required, trimmed, 1–300 chars; write "none" if no pets |
| `had_pets_before` | boolean | Required boolean |
| `pet_details` | string \| null | Required, non-empty, max 300 when `had_pets_before = true`; `null` otherwise |
| `hours_alone` | integer | Real JS number, integer, 0–24 |
| `reason` | string | Required, trimmed, 20–1000 chars |
| `caregiver` | string | Required, trimmed, 5–300 chars |
| `vet_commitment` | boolean | Must be literal `true` (checkbox, not free-text) |
| `consent_visit` | boolean | Must be literal `true` |
| `consent_policy` | boolean | Must be literal `true` |

### Decisions from the Phase 5A fix (2026-11-03)

- **Nested body structure:** The server now expects `{ animal_id, form_data: {...} }` at the top level (strict — unknown top-level keys → 400). Previously the body was flat; the flat structure caused every console `POST` to fail with 400.
- **Children and other-pets fields:** Stay as free-text strings named `children` and `other_pets` (not yes/no toggles). Both are required and non-empty; the adopter writes "none" if inapplicable.
- **Vet-care commitment:** Changed back to a required boolean checkbox (`vet_commitment: true`). The previous textarea is removed from both the form and the server schema.
- **Landlord permission:** Changed from string enum ("yes"/"no"/"na") to a real boolean (`true`/`false`) when rented, or `null` when owned.
- **Outdoor space:** Changed from string enum ("yes"/"no") to a real boolean.
- **No string coercion:** `adults_count` and `hours_alone` reject string values like `"2"`. The React form must send `Number(...)` explicitly.
- **Withdraw (cancel):** Now a single atomic `updateMany` with all three conditions in the `WHERE` clause. This prevents a race condition in Phase 5B where a center could approve an application at the same time the adopter cancels it.
- **Cancelled vs Withdrawn:** The status value in the database is `cancelled`. The UI label is "Cancelled" (not "Withdrawn") with a ✕ icon. The withdraw button still says "Withdraw application".
- **Pending indicator in detail panel:** Changed from plain text to a link ("You've applied: view your application") pointing to `/my-applications`.
- **Focus management:** When a step is blocked by validation, the browser moves focus to the first invalid field, which also has `aria-invalid` and `aria-describedby` set.


---

## Phase 5B decisions

These override the docs where they differ.

- **Application status and animal status are different things.** They are always shown separately in the UI and in API responses. The animal's status changes when an application is approved (animal → pending_pickup) or when the admin returns the animal to available (animal → available). The application's status changes independently.

- **Sort order:** Pending applications list is sorted oldest first (so the admin sees the most urgent/earliest first). Every other status list is sorted newest first.

- **Approving an application (atomic transaction):**
  1. Update animal: `WHERE id = animal_id AND center_id = req.center.id AND status = 'available'` → `status = 'pending_pickup'`. This runs FIRST to take a database lock. If 0 rows change, abort with 409 "This animal is no longer available, so this application can't be approved."
  2. Update the application: `WHERE id AND center_id AND status = 'pending'` → `status = 'approved'`. If 0 rows change (adopter withdrew at the same moment), abort and roll back step 1.
  3. Find other pending applications for this animal, then `updateMany WHERE animal_id AND status = 'pending' AND id != this` → `status = 'not_selected'`.
  All three steps are inside ONE `prisma.$transaction`. Emails fire AFTER the commit.

- **Returning to available (atomic transaction):**
  1. Update the animal: `WHERE id AND center_id AND status = 'pending_pickup'` → `status = 'available'` (existing behavior, keeps existing 404/409 guard).
  2. Find applications for this animal with `status = 'approved'`, then `updateMany WHERE animal_id AND status = 'approved'` → `status = 'cancelled'`.
  Both steps are in ONE transaction. After commit, email each cancelled applicant. Applications that were `not_selected` are NOT restored — they can apply again if the animal is re-listed.

- **Marking as adopted:** Changes only the animal (`pending_pickup → adopted`). The approved application stays `approved`. No application changes are made.

- **Rejecting an application:** Single atomic `updateMany WHERE id AND center_id AND status = 'pending'` → `status = 'rejected'`. Never changes the animal status.

- **Admin note:** Optional on approve and reject. Max 500 characters. An empty or all-whitespace note is stored as `null`. The note is shown to the adopter on My Applications.

- **The center is never taken from the request.** `center_id` always comes from `req.center.id` (set by `requireCenterAdmin`, which loads the center fresh from the database on every request). Every query reading or changing an application or animal includes `center_id = req.center.id` in its WHERE clause.

- **No user fields sent to center.** The center sees only what the adopter typed into `form_data`. Never return the adopter's account user id, account email, or password_hash to the center admin.

- **competing_pending_count:** For a pending application in the GET response, this is the count of OTHER pending applications for the same animal (not counting the one being returned). For non-pending applications it is 0.

- **counts in GET /api/center/applications response:** Always returns all five statuses (pending, approved, rejected, not_selected, cancelled) each with a count, even when count is 0. The `all` tab uses `SUM` of all five.

- **GET works for any center status; PATCH routes require approved center** (enforced by `requireApprovedCenter`).

- **Email recipients and content:**
  - **Application approved** → approved applicant's account email: congratulations, animal name, center name, center address/phone/contact_email, optional note, instruction to contact the center to arrange pickup.
  - **Application rejected** → rejected applicant's account email: sorry message, animal name, center name, optional note.
  - **Not selected** → each not-selected applicant's account email: another applicant was chosen, animal name, encourage browsing other animals. No center contact details.
  - **Application cancelled by center** (return to available) → applicant whose application was cancelled: pickup did not go ahead, animal name, they may apply again if the animal is listed again. No center contact details.
  All email failures are caught and logged; they never block or roll back the action.

- **Scope:** Phase 5B covers only the center admin side. Phase 5C (cancelling applications when an animal is removed or a center is suspended) is NOT built. The existing "PHASE 5" comment in the remove-animal route is left unchanged.

---

## Phase 5C decisions

These override the docs where they differ.

- **Animal removal allowed statuses:** Removing an animal (DELETE /api/center/animals/:id) is allowed only while its status is `'available'` or `'adopted'`. `'pending_pickup'` stays blocked with 409. Animals are never hard-deleted and their photos are kept.

- **Applications cancelled on removal:** When an animal is removed, all PENDING applications for it become `'cancelled'` (decided_at = now) and each applicant is emailed the "Animal no longer available" email. An APPROVED application (the animal was in `'adopted'` status) stays `'approved'` — do not cancel it.

- **Applications cancelled on center suspension:** When the owner suspends a center, all PENDING applications of that center become `'cancelled'` (decided_at = now) and each applicant is emailed the "Center not accepting applications" email. APPROVED applications (animals awaiting pickup) and every animal's status are left unchanged. The center's animals are hidden from adopters by the existing visibility rule.

- **Reinstating a center does NOT restore cancelled applications.** Applicants whose applications were cancelled on suspension may apply again once the center is reinstated and the animal is still listed.

- **Email wording on suspension:** The "Center not accepting applications" email must NEVER use the word "suspended" or give any reason. The only permitted description is that the center "is not currently accepting applications on Furry Tales". No email goes to the center admin on suspension (unchanged from Phase 2).

- **Remove transaction (atomic):** One `prisma.$transaction` with 15-second timeout: (a) `updateMany WHERE id AND center_id AND status IN ('available','adopted')` → `'removed'`; if zero rows changed, abort and do one follow-up read to choose 409 (pending_pickup) vs 404 (all other cases); (b) if one row changed, read PENDING applications, then `updateMany WHERE animal_id AND status='pending'` → `'cancelled'`. Return 200 with `cancelled_applications_count`.

- **Suspend transaction (atomic):** One `prisma.$transaction` with 15-second timeout: (a) `updateMany WHERE id AND status='approved'` → `'suspended'`; if zero rows changed, abort with existing 409; (b) read PENDING applications for this center; (c) `updateMany WHERE center_id AND status='pending'` → `'cancelled'`. Return 200 with `cancelled_applications_count`.

- **Emails sent one at a time, after commit:** Each applicant email is sent in a `for` loop (not `Promise.all`) after the transaction commits. A failure on one email must not stop the others. `sendEmail` never throws.

- **Return to available — atomicity fix (Task 2):** The existing `tx.animal.update({ where: { id } })` inside the available-branch transaction must be replaced with `tx.animal.updateMany({ where: { id, center_id, status: 'pending_pickup' } })`. This removes the remaining read-then-update pattern and makes the conditional check the update itself.

---

## Phase 6 decisions

These override the docs where they differ.

- **Only adopters have favorites.** The favorites endpoints are protected by `requireAuth` + `requireRole('adopter')`. Other roles receive 403.
- **Idempotent toggle operations:**
  - Saving an already-saved animal is a success (200 `{ "favorited": true }`) and changes nothing.
  - Removing a favorite that is not saved is a success (200 `{ "favorited": false }`) and changes nothing.
- **Creation visibility check:** A favorite can be CREATED only for a currently visible animal (`status = 'available'` AND center `status = 'approved'`). If the animal does not exist or fails this visibility rule, return identical 404 `{ "error": "Animal not found" }` (matching `GET /api/animals/:id`).
- **Removal without visibility restriction:** Removing a favorite always works, even if the animal is no longer visible, adopted, or removed.
- **Visible-only list with unavailable count:** `GET /api/favorites` returns only currently visible animals, sorted by the favorite's `created_at` newest first (ties broken by `id`). Favorites of animals that are currently hidden stay saved quietly in the database and will reappear if the animal becomes visible again.
- **Capacity:** Maximum 200 favorites are returned in `GET /api/favorites`.
- **Response shape for GET /api/favorites:** `{ animals, unavailable_count, has_location }`. Each animal contains identical fields to `GET /api/animals` list cards. `unavailable_count` is the adopter's total saved favorites minus the count of currently visible saved animals (never below 0).
- **User scope:** The user is always `req.user.id` from the authenticated session; never accepted from request parameters or body. All queries scope `user_id = req.user.id`.

---

## Phase 7 decisions

These override the docs where they differ.

- **Product categories:** Exactly 8 allowed values: `dog_food`, `cat_food`, `treats`, `toys`, `accessories`, `grooming`, `health`, `other`. Stored lowercase. Validated by Zod enum on the server. No other categories allowed.

- **Currency and formatting:** Indian rupees (₹). Prices displayed with `en-IN` number grouping (e.g. ₹1,299.00). No currency conversion.

- **Price validation:** String matching `^\d{1,5}(\.\d{1,2})?$`, range 0.01–99999.99. The server uses Prisma's `Decimal` type or string representations. The browser uses whole paise (integers) for all arithmetic — never JavaScript floating-point.

- **Stock rules:** `stock_count` can never go below 0 (enforced by a database CHECK constraint). Stock changes only in: (1) owner create product (absolute), (2) owner edit product (absolute), (3) order placement (atomic decrement via `updateMany WHERE stock_count >= qty`), (4) order cancellation (atomic increment). Never read-then-write.

- **Products are never hard-deleted.** `DELETE /api/owner/products/:id` archives the product by setting `is_active = false`. A subsequent edit can set `is_active = true` to restore it.

- **Cart lives in localStorage.** Key: `furrytales_cart_v1_<userId>`. Stores only `[{ productId, quantity }]` — no prices, names, or images. No cart tables, no cart endpoints. `POST /api/orders` receives only product IDs and quantities. The server re-reads prices and stock from the database and never trusts prices sent by the browser.

- **Orders: pay on delivery.** No payment gateway in v1. The checkout page states "Pay on delivery or pickup. There is no online payment."

- **Max order size:** 20 distinct products per order, quantity 1–20 per item. No duplicate `product_id` values in one order.

- **Order statuses:** `placed` → `confirmed` → `completed`, or `placed` → `cancelled`, or `confirmed` → `cancelled`. Only the owner changes order status. Adopters cannot cancel orders in v1.

- **Order number:** Last 8 characters of the order UUID, uppercased. Display-only; the full UUID is the real ID.

- **Order email:** Only the "order placed" email is sent (to the adopter's account email). Contains item list with quantities and line totals, order total, delivery address. States "Pay on delivery or pickup. There is no online payment." Email failure never blocks the order.

- **Deadlock prevention:** Items are sorted by `product_id` before stock decrement updates inside the order placement transaction (15-second timeout).

- **computeOrderTotal:** A pure exported function that takes an array of `{ price, quantity }` objects and returns a `Prisma.Decimal` total. Used in the transaction and tested independently.

- **Helper isolation updated:** Adopter pages use only `/api/animals`, `/api/applications`, `/api/favorites`, `/api/me`, `/api/products`, and `/api/orders`. Center pages use only `/api/center/*`. Owner pages use only `/api/owner/*`. Never share one client helper between areas.

- **Owner frontend styling:** Grey `#F4F5F6` background, forest-green `#355C4A` accents, compact professional layout. OwnerLayout provides shared sidebar with Centers, Products, and Orders nav links.

- **Store page filters:** Category and search query stored in URL search params (`useSearchParams`) so links and browser back/forward work correctly.

- **Phone validation in orders:** Same rule as signup — trimmed string, minimum 7 characters.

---

## Phase 8A decisions

These override the docs where they differ.

- **Image processing & failure handling:**
  - One shared helper `processImage(buffer)` handles all image re-encoding (auto-rotate, longest side ≤ 1600 px, never upscale, strip metadata, WebP quality 80, `limitInputPixels` 40,000,000).
  - Any sharp failure (corrupt bytes, truncated data, unreadable file, pixel limit exceeded) throws a typed `ImageError`. Upload controllers catch `ImageError` and return 400 `{ "error": "We couldn't read that image. Please upload a valid JPG, PNG or WebP photo." }`.
  - On image failure, nothing is uploaded to storage and no database record is created or modified.
  - Allowed MIME types remain JPG, PNG, and WebP, checked from buffer contents with `file-type` `fromBuffer`. Max upload size remains 5 MB.

- **Rate limiting rules & limits:**
  - Standard headers enabled (`RateLimit-*` and `Retry-After`). Limited responses return 429 `{ "error": "Too many attempts. Please wait a few minutes and try again." }`.
  - Global API safety net: 300 requests per 15 minutes per IP on all `/api/*`.
  - `POST /api/auth/login`:
    - Per (IP, email) pair: key = `ip + "|" + email.trim().toLowerCase()` (or just `ip` if email missing/invalid, capped at 150 chars). 8 failed attempts per 15 minutes (`skipSuccessfulRequests: true`).
    - Per IP: 30 failed attempts per 15 minutes (`skipSuccessfulRequests: true`).
  - `POST /api/auth/signup/adopter` and `POST /api/auth/signup/center`: 5 requests per hour per IP (counts all requests; runs before multer and validation).
  - User-scoped limiters (after `requireAuth` + `requireRole`, key = `req.user.id`):
    - `POST /api/applications`: 10 per hour per user.
    - `POST /api/orders`: 10 per hour per user.
    - `PATCH /api/me/location`: 10 per hour per user.
    - `POST` / `DELETE /api/favorites/:animalId`: 120 per hour per user.
  - In-memory store: counters reset on server restart and are not shared across cluster instances.
  - Development helper: `RATE_LIMIT_MULTIPLIER` (integer 1–100, default 1) multiplies every limit; strictly ignored in production (`NODE_ENV === "production"`).
  - Proxy trust: `TRUST_PROXY` (integer 0–3, default 0) configured via `app.set('trust proxy', n)`. Set to 1 on live host.

- **Security headers & payload limits:**
  - `helmet()` middleware enabled with defaults.
  - `x-powered-by` header disabled.
  - `express.json({ limit: '100kb' })` and `express.urlencoded({ extended: true, limit: '100kb' })`.
  - CORS allows only the exact `FRONTEND_URL` with `credentials: true`.

- **Environment validation at startup:**
  - `validateEnv(env)` checks required environment variables before server boots.
  - Always required: `DATABASE_URL`, `JWT_SECRET`.
  - Production requirements: `JWT_SECRET` ≥ 32 characters, `FRONTEND_URL` starting with `https://`, `COOKIE_SAMESITE` (if set) in `lax`, `strict`, `none`.
  - Exits with code 1 and prints specific problem descriptions without ever printing secret values.

- **Cookie security:**
  - `COOKIE_SAMESITE` environment variable (`lax`, `strict`, or `none`, default `lax`).
  - Auth cookie: `HttpOnly`, 7-day maxAge, `Secure` in production or when `SameSite === 'none'`.
  - Logout clears cookie using identical options (`path`, `secure`, `sameSite`).

- **Error handling & 404s:**
  - Catch-all route for `/api/*` returns 404 `{ "error": "Not found" }` as JSON (never HTML).
  - Malformed JSON body returns 400 `{ "error": "That request couldn't be read." }`.
  - Payload too large returns 413 `{ "error": "That request is too large." }`.
  - Multer errors return friendly 400 messages. Zod errors format via `.error.issues`. Generic errors return 500 without leaking stack traces.
  - `GET /api/health` returns only `{ status: 'ok', database: 'connected' }` and no sensitive environment info.

- **Application submission race condition fix:**
  - `POST /api/applications` validates body, checks visible animal/center (404 if missing/hidden), then executes in a single interactive transaction.
  - Inside transaction: (1) `tx.center.updateMany({ where: { id: centerId, status: 'approved' }, data: { status: 'approved' } })` row-lock (aborts 404 if count 0); (2) `tx.animal.updateMany({ where: { id: animalId, center_id: centerId, status: 'available' }, data: { status: 'available' } })` row-lock (aborts 404 if count 0); (3) `tx.application.create(...)`.
  - Duplicate pending applications trigger Prisma P2002 which maps to 409 Conflict.

- **Money precision & error safety:**
  - `priceToPaise` throws `Error` if the string does not match `^\d{1,5}(\.\d{1,2})?$`.
  - Frontend components (`CartPage`, `CheckoutPage`, `StorePage`, `MyOrdersPage`) catch `priceToPaise` errors gracefully and display "Price unavailable" rather than crashing the page.
  - Server `computeLineTotal(price, quantity)` pure helper uses `Prisma.Decimal` to return string formatted with two decimal places (e.g., `"599.97"`).

