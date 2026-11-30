# Tagda Raho Retail Bill Unlock

Next.js app for collecting buyer details, parsing retail receipts with Claude
Vision, and matching bill items to eligible courses.

## Local development

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Add your Anthropic API key to `.env.local` (never commit this file):

```env
ANTHROPIC_API_KEY=
# Optional; defaults to claude-haiku-5-5
ANTHROPIC_MODEL=
```

The bill scanner accepts JPG, PNG, GIF, WebP, and PDF files up to 10 MB. The
model extracts the merchant, purchase date, and full basket at
`POST /api/parse-bill`.

## Product and course matching

Add the verified product catalog and course IDs to
`src/lib/product-course-map.js`. The project intentionally ships with an empty
map rather than example products that could incorrectly unlock a course.

## Integrations not yet enabled

`POST /api/submit` is deliberately unavailable until the TagMango enrollment
API contract and Google Sheets service-account configuration are provided. The
current app will not claim a course was unlocked before those services confirm
it. The bill image is also not yet persisted to Vercel Blob; add that integration
and its token before production use.

Before production, provide the product-to-course catalog, TagMango API docs and
credentials, Google Sheet ID and service-account credentials, and Vercel Blob
configuration for bill-image retention.
