# Shoco

Invoicing for businesses in Aruba. Write an invoice, have it checked against the
Aruban rules, issue it with a consecutive number, and share a PDF with your own
design. Shoco also tracks payments and estimates the monthly BBO, BAVP and BAZV.

The shoco is Aruba's burrowing owl.

## Run it

You need [Bun](https://bun.sh) and Node 22 or newer.

```sh
bun install
bun run convex   # backend; the first run writes .env.local
bun run web      # app at http://localhost:8081
```

The backend needs a Google OAuth client of the type "Web application", with
`https://<deployment>.convex.site/oauth/google/callback` as redirect URI:

```sh
bunx convex env set AUTH_GOOGLE_CLIENT_ID <id>
bunx convex env set AUTH_GOOGLE_CLIENT_SECRET <secret>
bunx convex env set SITE_URL http://localhost:8081,https://<your-domain>
```

To try everything without accounts or Google, `node e2e/stack.mjs` starts a local
backend and the production build at http://localhost:4173, with a test sign-in.

## Check it

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `bun run typecheck` | Types of the app and of the backend                  |
| `bun run lint`      | ESLint, with no warnings allowed                     |
| `bun run test`      | Money, tax, layout, PDF and backend rules            |
| `bun run test:e2e`  | Five real journeys in Chrome against a local backend |

## Where things are

| Folder          | Contents                                                                      |
| --------------- | ----------------------------------------------------------------------------- |
| `shared/`       | Rules without a framework: money, dates, taxes, invoice model, layout and PDF |
| `convex/`       | Schema and functions. Access control is in `lib/functions.ts`                 |
| `src/app/`      | Routes, one line each                                                         |
| `src/features/` | Screens, grouped by subject                                                   |
| `src/ui/`       | Design system. Tokens are in `theme.ts`                                       |
| `src/i18n/`     | English and Spanish texts. The compiler checks that none is missing           |
| `e2e/`          | Local stack and journeys                                                      |

## Decisions worth knowing

- **One layout for the preview and the PDF.** `layoutInvoice` turns a document into
  drawing operations. The preview draws them as SVG and `renderInvoicePdf` as PDF, so
  they cannot differ.
- **Issued means frozen.** Issuing checks the document, takes the next number and
  copies the business, client and design in one transaction. Corrections are credit
  notes. The original PDF is archived by the backend.
- **Requests can be repeated.** The client makes the key of a draft and of a payment,
  so a retry never creates a second one or uses a second number.
- **Totals are kept, not recomputed.** `lib/ledger.ts` updates one row per month, and the
  Convex aggregate component keeps what is owed sorted by due date. The dashboard is exact
  and costs the same with ten invoices or ten thousand.
- **Tax follows the lines that are left.** The taxable part of what was collected comes from
  running totals per invoice, so credit notes and refunds move exactly their own lines. See
  `taxableCollected` in `shared/invoice/totals.ts`.
- **Money is whole cents.** Quantities are thousandths and rates ten-thousandths.
- **Every company function goes through `companyQuery` or `companyMutation`.** They load
  the business of the signed-in user. ESLint forbids the raw builders.
- **Web first.** The browser-only code is in `src/lib/browser.ts`, `Select`, `DateField` and
  `ColorInput`. A native app needs a `.native` version of those files.

## Rules it follows

- Article 48 of the general tax ordinance (AB 2004 no. 10): contents of an invoice,
  languages, and ten years of records. See `shared/invoice/compliance.ts`.
- Rates of BBO, BAVP and BAZV, and the filing date: `shared/tax.ts` and `shared/dates.ts`.
- Terms and privacy: `src/features/legal/`. Before a public launch, fill in `OPERATOR` in
  `shared/legal.ts` and have an Aruban lawyer review the texts.

## Deploy

The web app is a static export. `vercel.json` has the build, the routes and the security
headers. Set `EXPO_PUBLIC_CONVEX_URL` in Vercel and add the domain to `SITE_URL` in Convex.
