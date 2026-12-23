# GreenBasket — Client

GreenBasket is a grocery marketplace frontend for customers, store managers, and admins. Customers can browse stores and products, manage a server-backed cart, place and follow orders, and use the grocery assistant. Store managers manage their store, products, and order fulfillment. Admins manage stores, products, and manager accounts and review marketplace orders, transactions, contact messages, and dashboard statistics.

This repository contains the Next.js web client. The Express API is maintained separately in the [GreenBasket server repository](https://github.com/nayanhalder730/green-basket-server).

## Live links

- **Live website:** <https://green-basket-client-black.vercel.app/>
- **Live backend API:** <https://green-basket-server-nu.vercel.app/>
- **Client repository:** <https://github.com/nayanhalder730/green-basket-client>
- **Server repository:** <https://github.com/nayanhalder730/green-basket-server>

## Features

- Storefront home, shop, product detail, cart, and checkout experiences, plus about and contact pages.
- Customer registration and login, Google sign-in, forgot/reset password flows, and profile management.
- Customer order history, order details, and eligible order cancellation.
- Cash on Delivery and Stripe Checkout flows, with payment success, cancel, and failure return pages.
- Store Manager dashboard, product management with image uploads, order fulfillment, and two distinct profile areas: `/dashboard/store-manager/account` manages the authenticated manager's personal name, email (read-only), phone, and photo; `/dashboard/store-manager/profile` manages the assigned store's business profile. Personal account details are separate from store name, contact, address, and branding.
- Admin dashboard, manager account management, store and product management, read-only order monitoring, payment transactions, and contact-message review.
- Grocery assistant interface backed by the server API.
- Responsive layouts, role-protected dashboards, and custom 404 and unexpected-error pages.

External integrations require server-side configuration. See the [server README](https://github.com/nayanhalder730/green-basket-server/blob/main/README.md) for integration details and limitations.

## Technology

- Next.js `16.5.3` App Router and React `19.3.1`, with TypeScript and Tailwind CSS `4.3.3`.
- shadcn components built on `@base-ui/react`, with `lucide-react` icons, `sonner` notifications, `next-themes`, and `motion`.
- `class-variance-authority` and `tw-animate-css` for styling utilities and animations.
- Node.js built-in test runner for automated tests.

### Important npm packages

Verified from `package.json`:

- **Runtime:** `next`, `react`, `react-dom`, `@base-ui/react`, `lucide-react`, `sonner`, `next-themes`, `motion`, `class-variance-authority`, `tw-animate-css`, `shadcn`, `cn`.
- **Development:** `typescript`, `tailwindcss`, `@tailwindcss/postcss`, `@tailwindcss/turbopack`, `eslint`, `eslint-config-next`, `@types/node`, `@types/react`, `@types/react-dom`.

## Requirements

- Node.js 22 or newer is recommended for compatibility with the server repository (the server declares Node.js `>=22`).
- npm.
- A running GreenBasket API for authenticated, catalogue, cart, checkout, and dashboard data.

## Environment setup

Copy `.env.example` to `.env.local`. The example contains placeholders only:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Set `NEXT_PUBLIC_API_URL` to your API origin. For local development, use `http://localhost:5000`; for the live deployment, point it at the deployed backend origin. Only variables prefixed with `NEXT_PUBLIC_` are exposed to the browser, so never put backend credentials or secrets in `NEXT_PUBLIC_*` variables. Keep `.env.local` private and untracked.

## Installation and running

From this repository directory:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open <http://localhost:3000>.

## Production and quality commands

```bash
npm run build
npm run start
npm run lint
npm test
npx tsc --noEmit
```

`npm run build` creates the production build; `npm run start` serves it. Tests use `node:test` and do not require a browser automation setup.

## Project structure

```text
app/              App Router pages, layouts, and error boundaries
components/       Storefront, account, dashboard, and shared UI components
lib/              API client, types, and import-light domain helpers
tests/            Node built-in test files (*.test.mjs)
public/           Static assets
```

The root layout provides theme and authentication providers. Storefront routes live under `app/(storefront)/`; role-protected dashboards live under `app/dashboard/{customer,store-manager,admin}/`.

## Deployment

The frontend is deployed at <https://green-basket-client-black.vercel.app/> and communicates with the live backend at <https://green-basket-server-nu.vercel.app/>.

### Production frontend checklist

- Deploy this Next.js application on a Node.js 22+ compatible host using `npm run build` and `npm run start`.
- Set `NEXT_PUBLIC_API_URL` to the deployed backend's HTTPS origin. This value is exposed to browsers and must not contain credentials or secrets.
- Configure the backend's `CLIENT_URL` to the exact deployed frontend HTTPS origin so credentialed API requests and authentication cookies work across the configured origins.
- Configure production DNS and HTTPS/TLS at the hosting provider. The API's production authentication cookies require secure HTTPS transport.
- Configure backend OAuth callback, Stripe webhook, database, and provider settings in their respective dashboards and server-side secret manager; see the server README's production checklist.
- Configure the hosting platform's build and runtime health checks as supported by that platform. This frontend has no independent health endpoint; verify a public application route and the backend `GET /api/health` instead.

## Related repository

- [GreenBasket server](https://github.com/nayanhalder730/green-basket-server)
- [GreenBasket client source](https://github.com/nayanhalder730/green-basket-client)
