# Forge CNC sourcing pilot

Forge follows a sample CNC-machined manifold housing from its engineering drawing through inspection, supplier quotes, and delivery. The public demo lets you explode the assembly, align the drawing with the bore, and see how the same inspection scope carries into quote review.

[Live Forge pilot](https://forge-sourcing-pilot.lhamil55.chatgpt.site)

## Run locally

Use Node.js 22.13 or later.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by the server (normally `http://localhost:5173`). The home page and `/demo` work without an account or database.

For the local sample workspace, build once and apply its migration to the local D1 database. Then start the development server.

```sh
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_lyrical_human_cannonball.sql
npm run dev
```

Visit `/signin-with-chatgpt?return_to=/workspace` on the loopback development server to use the built-in sample identity. It supports the customer, Forge representative, and sample supplier views. `/reports` shows the sample administrator view.

## Project layout

- `app/` contains the public site, interactive demo, workspace, reports, and workspace API.
- `public/` contains the assembly, motion assets, PDF drawing, logos, and fonts.
- `lib/forge.ts` defines the pilot workflow and sample data.
- `db/` and `drizzle/` contain the D1 schema and migration.
- `worker/` contains the Cloudflare Worker entry point. `.openai/hosting.json` declares the Sites database binding.

The pilot uses fictional contacts and offers. RFQs record file names and sizes, and file contents stay on the visitor's device. Production sign-in relies on the trusted ChatGPT Sites hosting layer. The sample sign-in only runs in local development.

Bundled third-party license notices are included with the relevant files.
