# Smart Canteen UI — Frontend MVP

React + Vite frontend for the Smart Canteen backend. The app is designed for a
demonstration end-to-end flow: student browsing/checkout, merchant order
management, and admin tenant/category monitoring.

## Run the demo

The frontend calls `/api/v1/*`. The Vite dev/preview server proxies `/api` to the
backend at `http://127.0.0.1:8001`.

1. Start the backend from the repository root:

   ```bash
   cd backend
   venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```

2. Start the frontend from this directory:

   ```bash
   npm install
   npm run dev
   ```

3. Open `http://127.0.0.1:5173`.

For a production build:

```bash
npm run build
npm run preview
```

`npm run preview` serves the built app on `http://127.0.0.1:4173` and also uses
the `/api` proxy.

## Demo accounts

These are local demo accounts. The passwords are intentionally simple and are
not production secrets.

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@smartcanteen.com` | `Demo123!` |
| Merchant | `merchant@smartcanteen.com` | `Demo123!` |

The login page has demo account buttons for the two accounts above.

**Admin is intentionally not a quick-login account.** The admin password is a
private deployment credential and is not stored, defaulted, or displayed in the
frontend. Log in through the normal email/password form instead.

## Implemented flows

### Student

- Login and registration.
- Browse active tenants and tenant menus.
- Cart with quantity controls and a running total.
- Checkout with QRIS (default) or CASH, instant or pre-order.
- QRIS simulated payment screen with an explicit confirmation call to
  `POST /api/v1/orders/{id}/payments/qris/confirm/`.
- Order history with polling every 10 seconds and cancel for
  `PENDING_PAYMENT` orders.
- CASH orders wait for merchant confirmation; the student can cancel them while
  they are still `PENDING_PAYMENT`.

### Merchant

- View orders belonging to the merchant's tenants.
- Confirm CASH payments for `PENDING_PAYMENT` orders.
- Accept `PAID` orders.
- Move orders through `ACCEPTED` -> `PREPARING` -> `READY` -> `COMPLETED`.
- Cancel `PAID`/`ACCEPTED`/`PREPARING` orders with an explicit confirmation.
  The backend keeps the payment `SUCCESS` because refund is not implemented.
- Auto-refresh every 10 seconds while the tab is visible.

### Admin

- Dashboard summary with tenant/category/order counts.
- Tenant create/edit forms (name, description, active flag).
- Category create/edit/delete forms with a confirmation modal.
- Recent order monitoring list.
- Create validation and edit flows were exercised in the browser. The actual
  delete submission was not executed during testing to avoid destructive data
  changes; the confirmation modal was opened and canceled.

## API notes

The frontend does not invent endpoints. It uses the existing FastAPI routes:

- `POST /api/v1/auth/login` and `POST /api/v1/auth/register`
- `GET /api/v1/tenants/`, `GET /api/v1/tenants/{id}/menu`
- `GET /api/v1/categories/`
- `POST /api/v1/checkout/`
- `GET /api/v1/orders/`, `GET /api/v1/orders/{id}/`
- Order transitions: `accept`, `preparing`, `ready`, `complete`, `cancel`
- Payment confirmation: `payments/qris/confirm/`, `payments/cash/confirm/`
- Admin tenant/category management routes

The backend returns monetary values as strings (for example `"25000.00"`). The
frontend normalizes them with `formatRupiah` for display and sends cart quantities
as integers.

## Known limitations

- QRIS is a simulation only. There is no real payment gateway and no real QR
  payment. The on-screen QR is a visual simulation; the backend confirmation
  endpoint is still called to move the order to `PAID`.
- Refund is not implemented. Paid-order cancellation keeps the payment as
  `SUCCESS` and requires explicit `{"confirm": true}`.
- No WebSocket. Order updates use lightweight polling/manual refresh.
- The existing backend data contains legacy orders with inconsistent
  `ACCEPTED` status and `PENDING` payment status. Those orders may reject
  merchant transition actions until their payment is resolved. New checkout
  orders follow the normal flow.
- The frontend does not manage menu items. Merchant/admin menu management is
  outside this MVP scope.
- The production build uses relative `/api` and relies on the Vite preview
  proxy. If you serve `dist/` behind a different static server, configure that
  server to proxy `/api` to the backend or set `VITE_API_BASE_URL` and ensure
  the backend allows the origin.

## Verification performed

- `npm run build` passes.
- Browser E2E on the dev server:
  - Student login, add two items, checkout with QRIS, confirm simulated payment
    (order moved to `PAID`), view order history.
  - Merchant login, accept the paid order, move it through
    `PREPARING` -> `READY` -> `COMPLETED`.
  - Admin login, view tenant/category dashboard, open category create validation,
    update an existing category and tenant, open the delete confirmation and
    cancel it without deleting.
- The student cancel modal was opened and canceled without submitting, so no
  existing order was canceled during testing.
- Earlier full API flows used checkout/QRIS-confirm and merchant transition
  sequences with orders `ORD-5` and `ORD-6`.
- The latest controlled E2E used `ORD-10`: created through the Student QRIS
  checkout, confirmed to `PAID`, moved through
  `PAID -> ACCEPTED -> PREPARING -> READY -> COMPLETED`, and verified as
  `COMPLETED` in the Student order history.