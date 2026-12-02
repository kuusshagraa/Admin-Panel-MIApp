# Mood Indigo admin panel

One place to run every part of the Mood Indigo app: events, bookings, passes, community, users and live settings.

```
admin-panel/
  frontend/   React (Vite) panel UI
```

The panel has no backend or database of its own. The app backend (`app_backend`) serves it and handles its sign-in (`app_backend/src/admin_panel`), and every action goes through that backend's admin API, so everything you change here reaches the app immediately.

### Selecting a location from the campus map

The Events, Places and Map installations create/edit forms include **Search map
places**, an instant autocomplete with up to eight ranked suggestions. Search by
name, short name, hostel shorthand (such as H21), or a small spelling mistake.
Use the arrow keys and Enter, or click a suggestion, to fill its exact latitude
and longitude. For Events,
the venue is filled too. Other details stay as entered. Coordinates remain
editable; choosing **Use manual coordinates** keeps their current
values. Saving uses the same coordinates and API as before.

Search runs against a prebuilt local index, caches recent queries, and makes no
network requests while typing. Exact names rank first and hostel numbers must
match exactly. Typing or clearing a query does not change the previously selected
location until a suggestion is chosen. Run `npm run test:place-search` to verify
ranking, typo handling, abbreviations and discoverability of every marked place.

The dropdown uses a checked-in copy of the mobile map's campus-place catalogue,
so the admin panel can be built and deployed independently. After updating the
mobile map export, refresh it from `admin-panel/frontend` with:

```powershell
npm run sync:campus-places
```

This reads `app-frontend/assets/campus_map/places.json` from the sibling mobile
checkout and validates IDs and coordinate ranges before updating the panel data.

## What it covers

| Section | What you can do |
|---|---|
| Dashboard | Users, sign-ups, live seats and occupancy per event, analytics, alerts for posts/reports/content issues |
| App Store readiness | Placeholder or empty content App Review would flag, maintenance/feature switches, manual submission checklist |
| Events | Create, edit (incl. status, capacity, booking window, radius), delete, live stats, promote waitlist, notify students nearby |
| Bookings & tickets | Search by event/status/QR code, check in, cancel, export CSV |
| Waitlist | View, remove, promote the next students |
| Places | Approve student suggestions, add/edit/delete places |
| Map installations | Add, edit, hide/show, delete |
| Announcements | Publish to everyone or one club, edit, delete |
| Push notifications | Campus-wide or emergency broadcasts |
| **Day passes** | Day visitors: one pass per festival day. Own template, registrations CSV (with a `day` column), shortlisting, verification emails, issued passes |
| **Accommodation passes** | Attendees who booked accommodation: one pass for all days. Own template, bookings CSV (`mi_no, full_name, email`, optional `college, booking_id, hostel`), "Email all" verification emails, issued passes |
| Clubs | Community clubs and task genres |
| Moderation & reports | Approve/reject posts, handle user reports (remove post or keep it) |
| Tasks & submissions | Create/edit tasks, review proof links and award points |
| PR representatives | Approve or reject candidates |
| Users | Search, view bookings/points/posts, change role, set points, delete account |
| App settings | Maintenance mode, feature switches, booking rules, points economy |

### Two kinds of pass

| | Day passes | Accommodation passes |
|---|---|---|
| Who | Day visitors | People who booked festival accommodation |
| Passes per person | One per day they attend | One, valid for every day |
| CSV columns | `mi_no, full_name, email, day`, optional `college` | `mi_no, full_name, email`, optional `college, booking_id, hostel` |
| After import | "Registered": shortlist, then email | Already shortlisted: press **Email all** |
| Email | "You have been shortlisted for (day)… verify" | "Your accommodation is confirmed (booking ID, hostel)… verify; one pass for all days" |
| Template | Day pass template | Accommodation pass template |

Both kinds go through the same verification portal. The 30-minute sync verifies a day pass by MI number and day, and an accommodation pass by MI number alone. Someone can hold both kinds; the app shows the accommodation pass first, under its own heading.

### How a pass template reaches the app

1. **Day pass template** or **Accommodation pass template → Choose file**: PNG, JPEG or WebP, under 5 MB, at least 400 × 200 px (about 900 × 1400 portrait is best).
2. The panel previews it under a sample attendee's photo, name, MI number and QR code, the layers the app draws on top.
3. **Publish to app** uploads it to the app backend (`POST /festival-admin/passes/template?type=day|accommodation`). The backend re-encodes it to WebP, stores it in Cloudinary and makes it the active template for that kind of pass.
4. Every pass response (`GET /users/festival-passes`) then includes `template.image_url` for its own kind. Attendees see the new design the next time they open or refresh their pass. App Review's sample passes use it too.

The app only shows HTTPS artwork, so the app backend needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in production. Without them, a development backend stores artwork in `public/uploads` instead (http only, for testing).

## Running it

Requires Node 20 or later.

```powershell
cd admin-panelrontend
npm install
```

**Development**: run the app backend (`app_backend`, port 5000) with `ADMIN_PANEL_COOKIE_SECURE=false` in its environment, then:

```powershell
cd admin-panelrontend; npm run dev
```

Open http://localhost:5174/admin-panel/. The Vite dev server forwards `/admin-panel/api` to the app backend (set `APP_BACKEND_URL` to use another one).

**Production**: build the panel and give the build to the app backend, which serves it at `/admin-panel` (for example https://appbackend26.moodi.org/admin-panel/).

```powershell
cd admin-panelrontend; npm run build
```

Copy `frontend/dist` to `app_backend/admin-panel-dist`, or set `ADMIN_PANEL_DIST` on the app backend to wherever the build is. Restart the backend after changing the setting; a new build is picked up without a restart.

To host the website somewhere else on the same site instead (for example another `*.moodi.org` address), build it with the backend's address and the root path, and make sure that address is in the backend's `CORS_ORIGINS`:

```powershell
cd admin-panelrontend; $env:VITE_BASE="/"; $env:VITE_ADMIN_API_URL="https://appbackend26.moodi.org/admin-panel/api"; npm run build
```

App backend settings for the panel (all optional):

| Setting | Default | Meaning |
|---|---|---|
| `ADMIN_PANEL_DIST` | `admin-panel-dist` in the backend folder | Built panel to serve at `/admin-panel` |
| `ADMIN_PANEL_COOKIE_SECURE` | `true` | Set `false` only for local http://localhost |
| `ADMIN_PANEL_SESSION_TTL_MINUTES` | `480` | How long a sign-in lasts (the admin token's lifetime) |

`/admin` on the backend is a separate, older built-in page (`app_backend/public/admin`) and is not this panel.

### Sign-in

Use the app backend's admin account (`ADMIN_USERNAME` / `ADMIN_PASSWORD` in the app backend's environment). Five wrong attempts lock sign-in temporarily.

## Security

- The admin token stays on the backend, in Redis. The browser only gets an opaque `HttpOnly`, `SameSite=Strict` session cookie, plus a CSRF token required on every write.
- Only admin endpoints on an allowlist are reachable from the panel (`app_backend/src/admin_panel/allowlist.js`). Student routes and the internal waitlist hook are refused.
- Sessions end after 8 hours (the admin token's lifetime) or on sign-out, and survive backend restarts.
- Pages are served with a strict Content Security Policy and can't be framed.

## Tests

```powershell
cd app_backend; node --test --experimental-test-module-mocks test/admin_panel.test.js
```

They cover sign-in, the token never reaching the browser, CSRF, the allowlist, expired sessions, multipart pass-template uploads and serving the site.

## App backend endpoints added for the panel

- `GET /festival-admin/content-audit`: placeholder/empty content report.
- `GET /festival-admin/passes/issued`, `POST …/issued/:id/revoke`, `POST …/issued/:id/restore`: issued pass management.
- `GET /admin/threads/reports`, `PATCH /admin/threads/reports/:id/resolve`: community reports.
