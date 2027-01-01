# Shoco

Receipts for businesses in Aruba. Type what you sold right on the paper, and the
receipt gets a consecutive number and a QR code the customer opens on a phone. Or say it:
a voice note in Papiamento, Spanish or English fills in the receipt, and you approve it. The
dashboard shows what receipts and invoices add up to, and downloads the receipts for Excel or as CSV,
or every receipt and invoice as a PDF, together in a ZIP.

It also writes invoices for customers who pay later: with a due date, a design of their own, a
link and a PDF, and it keeps track of what is still owed.

Shoco can estimate the monthly BBO, BAVP and BAZV too. That part is put away for now: see
"Receipts first" below.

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

Voice notes need an OpenAI key. Without it in the environment, the backend does not deploy:

```sh
bunx convex env set OPENAI_API_KEY   # asks for the value, so it stays out of the history
```

While somebody records, the blanks they talk about shimmer. OpenAI writes the note down live and
Jev (typesafe.ai) says which blanks it is about (`convex/lib/pointer.ts`). It needs `JEV_API_KEY`,
set the same way. Without it, the blanks shimmer only for a moment before they change.

To try everything without accounts or Google, `node e2e/stack.mjs` starts a local
backend and the production build at http://localhost:4173, with a test sign-in.
`E2E_PORT` and `E2E_CONVEX_PORT` move it to other ports. Its OpenAI and its Jev are not real:
they say what the tests tell them to (`e2e/openai.mjs`).

## Credits

What people ask for with "Ask for more credits" is in the table `creditRequests`, open while it has
no `answeredAt`. To give some, which also answers the request, and to see what the notes cost, in
dollars, by day in UTC as in the bills:

```sh
bunx convex run credits:grant '{"companyId": "<id>", "credits": 50}'
bunx convex run credits:costs '{"from": "2027-01-01", "to": "2027-01-31"}'
```

A note counts there ten minutes after it starts. If a provider changes a price, change it in
`convex/lib/meter.ts`.

## The printer

A new receipt comes out of a printer, and it is heard. `src/features/receipts/printRun.ts` plans it
from what is written on the receipt: one push of the motor for each row. The paper
(`PrintedPaper.tsx`) and the sound (`printTrack.ts`) follow that plan, so they fit receipts of any
length. The pieces of the sound are made, not recorded: `python scripts/build-sounds.py`. It is
turned off in Settings > Receipts, and people who ask their device for less motion get the receipt
at once, in silence.

## The app for Android

```sh
bun run apk   # build/shoco-<version>.apk
```

It is the same app, not a page inside a window. `scripts/build-apk.mjs` needs a JDK (17 or newer) and
the Android SDK, and talks to the deployment in `.env.local`. The first time it makes the key that
signs the app, in `~/.config/shoco`: without that key no later version installs over this one, so
keep a copy of it.

- **Styles are written once, as CSS.** On a phone `src/ui/primitives.native.tsx` turns them into
  what React Native does (`css.ts`), with the colours of `palette.ts`, which a test compares with
  `colors.css`. So screens import from `@/ui/primitives` and `@/ui/svg`, never from
  `react-native`. ESLint checks it.
- **What a browser and a phone do differently has two files**, `x.ts` and `x.native.ts`, with the
  same exports: files, microphone, storage, movement, the keyboard.
- **Google opens in the browser of the phone** and comes back through `/app/return` in
  `convex/http.ts`, because the sign-in only returns to addresses of the web. That page opens
  `shoco://signed-in`.
- **It opens with a bird that becomes the owl of the logo**, in under three seconds and over the app
  while it loads (`src/features/opening/`). `flight.ts` works out every moment of it. The screen of
  the system before it, in `app.json`, is plain on purpose: it is its first frame. People who ask
  their phone for less motion go straight to the app.
- **On a phone nobody reads a page before they sign in**: `Landing.native.tsx` takes over from the last
  frame of the opening, with a photo (`assets/sign-in.jpg`, made with AI: that person does not exist, and the sky has the blues of the app)
  that waits for a touch and then draws back around the button of Google. `gate.ts` works out every
  moment of it. The page with the example and the terms is only on the web.
- Links for customers go to `EXPO_PUBLIC_SITE_URL`, or to the live site without it.
- The logo of the invoices comes from the list of photos of Android, which gives the app only the one
  that was chosen, so it asks for no permission. `cameraPermission` is off in `app.json`; the one of
  the microphone has to stay, for voice notes.
- A colour is one of the suggested ones or its code.
- `patches/` has a change to react-native-svg: it parsed the whole font again for every text, and
  a receipt took seconds to appear on a slow phone.

## Check it

| Command             | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `bun run typecheck` | Types of the app and of the backend             |
| `bun run lint`      | ESLint, with no warnings allowed                |
| `bun run test`      | Money, tax, layout, PDF and backend rules       |
| `bun run test:e2e`  | Real journeys in Chrome against a local backend |

## Where things are

| Folder          | Contents                                                                      |
| --------------- | ----------------------------------------------------------------------------- |
| `shared/`       | Rules without a framework: money, dates, taxes, invoice model, layout and PDF |
| `convex/`       | Schema and functions. Access control is in `lib/functions.ts`                 |
| `src/app/`      | Routes, one line each                                                         |
| `src/features/` | Screens, grouped by subject                                                   |
| `src/ui/`       | Design system. Tokens are in `theme.ts`                                       |
| `src/i18n/`     | English, Spanish and Papiamento texts. The compiler checks none is missing    |
| `e2e/`          | Local stack and journeys                                                      |

## The design system

Every screen has the same frame, `Page` (`src/ui/Page.tsx`): the **night** at the top, with the
title, the main action and what matters most, and a **sheet** under it, joined by one curve. While
the page is read down, the night folds into a bar of 60 points and the title gets smaller
(`Head.tsx`, `collapse.tsx`). A page that is one task (`task`) has the night at the bottom too, with
its button (`PageDock`). Only the dashboard has a night of its own.

A colour has one job, and screens use its name in `theme.ts`, never a value:

| Colour           | What it is for                                            |
| ---------------- | --------------------------------------------------------- |
| `night`          | The frame: where you are and what you can do              |
| `canvas`         | The sheet                                                 |
| `surface`        | Cards, fields and lists on the sheet                      |
| `tint`           | A quiet fill on a card, such as the row under the pointer |
| `sun`            | The one main action of a page. Soft, what needs attention |
| `ink`            | Text, and the main action inside a card                   |
| `accent`         | Links, the focus, what is chosen, and what is on its way  |
| `good`, `danger` | Done, and wrong or destructive. Never for decoration      |

- What is put on the night takes the colours that fit there by itself (`onNight`), so a button or a
  field is the same component in both places. What is printed is always light (`alwaysLight`).
- The values are in `colors.css` for browsers and in `palette.ts` for the phone. The tests compare
  both and check that every text can be read on every surface, in both themes.
- Buttons and tabs are pills, fields have a radius of 12, cards 20 and dialogs 24.
- A group of fields or facts goes in a `Card` or a `Section`, a list in a `List`, and the sections
  of a page in `Tabs` or `SectionLinks` on the night.

## Decisions worth knowing

- **A short menu.** Receipts and invoices are two sections of one place, the sales, which opens on
  the receipts. On a phone, the inventory and the settings are behind “More”, and one button makes
  anything new. A new screen goes inside one of those places before it gets one of its own.
  Making a receipt or an invoice has the whole screen, without the menu: their routes are outside
  of `(main)`.
- **A new account gets four questions, each with a photo.** The photos (`assets/welcome/`) were made
  with AI: those people do not exist. `src/features/welcome/stage.ts` works out where each one goes
  from what the keyboard and the questions leave free, so it gets smaller instead of being cut, and
  ends in the bar while somebody types. Each has another shape, with nothing behind it, so this page
  does not start with a night (`src/ui/CanvasTop.tsx`). The page is in the layout of the route,
  around the steps, or the photo could not go from one shape to the next.
- **The home and the taxes are put away.** They keep working at their addresses (`/home`, `/taxes`,
  `/settings?section=taxes`), but nothing links to them, because they only know about invoices. To
  bring them back, list them in `Shell.tsx` and `SettingsScreen.tsx`.
- **The app speaks three languages, the documents another three.** The app is in English, Spanish or
  Papiamento: it starts in the language of the device, and the switch is in the settings, in the menu
  of a computer and on every page outside of the menu. The choice stays on that device. Receipts and
  invoices have a language of their own, for the customer: Dutch, Papiamento or English, never
  Spanish, because article 48(3) of the general tax ordinance asks for one of those. A business that
  signs up in Papiamento starts with documents in Papiamento.
- **Receipts and invoices are apart.** Each has its own numbers, and the dashboard shows either of
  them or both added up. A paid invoice does not make a receipt. They share the clients, the inventory and, in
  the settings, the language, the currency and the last line.
- **A receipt is made once.** It copies the details of the business and takes the next number
  in one transaction. It can be voided, never edited or deleted. Receipts are not part of the
  tax estimate, which is still made from invoices only.
- **One inventory, one sequence of codes.** Products and services take the next number when they are
  registered (`shared/items.ts`). The code never changes and is never used again, not even if the
  item is archived or becomes the other kind. The inventory does not count how many are left.
- **A receipt saves its customer.** If no client has that name, one is made in the same transaction
  (`convex/lib/clients.ts`). Capitals, accents and spaces do not make another person. The receipt
  keeps the name as it was printed, and points to the client.
- **The dashboard adds up the sales when it is read.** `receipts.sales` and `invoices.sales` sum a
  month at most (`shared/receipt/sales.ts`, `shared/invoice/sales.ts`) and the app joins the
  months, so nothing has to be kept in step when a receipt is voided. An invoice counts on its
  date, less its credit notes, whether it is paid or not. Its payments count on their own dates,
  and only for how customers pay. The hours are those of the receipts. Months that are over come from the cache of Convex. A
  business with more than ten thousand receipts a month would need running totals instead.
  Receipts are sales: the app does not record what the business spends.
- **One layout for the preview and the PDF.** `layoutInvoice` turns a document into
  drawing operations. The preview draws them as SVG and `renderInvoicePdf` as PDF, so
  they cannot differ.
- **A voice note proposes, a person approves.** `convex/voice.ts` turns the recording into text
  and an agent with one tool turns the text into changes (`lib/noteAgent.ts`). It returns only
  what the note says, by line, so what was typed by hand stays. The amounts are worked out in
  code, not by the model. Nothing is stored until “Make receipt”, and each business has a limit
  of notes per hour (`lib/limits.ts`).
- **Voice notes spend credits, and nobody buys them.** An account starts with 100
  (`shared/credits.ts`). A note sets one aside when it starts and is charged when it is understood,
  one for every 30 seconds by the length that OpenAI measured. It costs none if it fails, is
  cancelled or says nothing for a receipt. The balance on screen changes only when it is charged,
  and a recording that reaches the end of the credits is sent as it is. The balance never goes
  below zero, and deleting the account does not give the first credits again (`convex/lib/credits.ts`).
- **What a note costs us is measured, not guessed.** The meter (`convex/lib/meter.ts`) sits on every
  request to OpenAI and Jev, retries included, and keeps the seconds and the tokens that they
  report: new, read from the cache, written to it, and output. The live text goes from the app
  straight to OpenAI, so there the app passes on what OpenAI reported. What nobody reported is
  estimated on the high side and marked as `estimated`. See "Credits" below.
- **Issued means frozen.** Issuing checks the document, takes the next number and
  copies the business, client and design in one transaction. Corrections are credit
  notes. The original PDF is archived by the backend.
- **Requests can be repeated.** The client makes the key of a draft and of a payment,
  so a retry never creates a second one or uses a second number.
- **Nothing is saved over what somebody else changed.** A draft is saved on the exact version
  it was typed on, and a draft that was deleted and kept again is another one. If another window
  saved meanwhile, the editor asks which version to keep. Settings, clients and items send what
  they started from and what they became (`shared/changes.ts`): only the edited fields change.
  For a field that both windows edited, the form asks which value stays (`useSyncedForm`).
- **Totals are kept, not recomputed.** `lib/ledger.ts` updates a few rows per month, and the
  Convex aggregate component keeps what is owed sorted by due date. The dashboard is exact
  and costs the same with ten invoices or ten thousand.
- **Tax follows dates, not typing order.** Every payment, refund or credit note goes through
  the entries of its invoice again by date (`settleEntries` in `shared/invoice/totals.ts`).
  The taxable part follows the lines that are left after the credit notes.
- **A sale is reported once.** It keeps the basis its business had in the month it was
  invoiced, so changing between the cash and the invoice basis neither loses nor repeats it.
  See `saleMonthsOn` in `shared/tax.ts`.
- **A late invoice does not move the tax.** An invoice sent after the 15th of the month that
  follows the delivery counts on that 15th, when it had to be sent (`taxDateOf`).
- **Money is whole cents.** Quantities are thousandths and rates ten-thousandths.
- **There are two rates for the dollar.** Documents and tax reports always use the 1.79 of the
  tax office (`awgRateOf`). The one in the settings only converts prices.
- **Everything moves on one curve.** `src/ui/motion.tsx` has the ease-in-out, the times and the
  pieces (`Rise`, `Rows`, `Thumb`, `useFarewell`), made with [Motion](https://motion.dev). What
  closes leaves React at once and only a copy fades, so the focus never waits for an animation.
  With “reduce motion” on the device, nothing moves.
- **Problems lead to their field.** `checkDocument` says where each one is, and the editor
  turns it into the message under the field and the entry of the list (`editor/problems.ts`).
- **Every company function goes through `companyQuery` or `companyMutation`.** They load
  the business of the signed-in user. ESLint forbids the raw builders.
- **Two apps from one code.** What only a browser has is in files with a `.native` version next to
  them. See "The app for Android".

## Rules it follows

- Article 48 of the general tax ordinance (AB 2004 no. 10): contents of an invoice,
  languages, and ten years of records. See `shared/invoice/compliance.ts`.
- Rates of BBO, BAVP and BAZV, and the filing date: `shared/tax.ts` and `shared/dates.ts`.
- Terms and privacy: `src/features/legal/`. Before a public launch, fill in `OPERATOR` in
  `shared/legal.ts` and have an Aruban lawyer review the texts.

## Changing the schema

There is no production data yet, so the schema has no old shapes to support. From the first
real business on, a change that existing rows would not fit goes out in three deploys:

1. Widen: add the field as optional and write it from the new code.
2. Migrate: fill the old rows in batches with `@convex-dev/migrations`.
3. Narrow: make it required and remove what it replaces.

Convex checks every row against the schema when it deploys, and refuses if one does not fit.

## Deploy

The web app is a static export. `vercel.json` has the build, the routes and the security
headers. Set `EXPO_PUBLIC_CONVEX_URL` in Vercel and add the domain to `SITE_URL` in Convex.
