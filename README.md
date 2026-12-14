# SNJ Purified Drinking Water

A responsive, editable website based on the supplied desktop and mobile references, connected to the SNJ Supabase project in Mumbai.

## Pages

- `dist/index.html`: Home, six-size product lineup, about, purification process and contact.
- `dist/customized-bottles.html`: Personalized bottles for events, special occasions and restaurants, including an illustrative label preview.

All call, WhatsApp and distributor enquiries use **+91 81439 57997**. Submitting a valid enquiry immediately opens WhatsApp with the entered details; the customer reviews the message and presses Send. A visible Open WhatsApp link provides a fallback for blocked tabs. The existing `snj-enquiry` Edge Function saves a private website copy in parallel. The page reports database-save success or failure separately and never claims the WhatsApp message was delivered. A website-save failure does not prevent the WhatsApp handoff. Artwork is saved privately with the website copy and must be attached separately in WhatsApp.

## Supabase

- Project: **SNJ Purified Drinking Water**.
- Project reference: `cslwdxgbyvauxkuyeuoi`.
- Region: Mumbai (`ap-south-1`).
- Dashboard: https://supabase.com/dashboard/project/cslwdxgbyvauxkuyeuoi
- `snj_products`: the six bottle sizes and image paths; public read access to active products.
- `snj_site_settings`: public contact configuration and processing-video URL.
- `snj_enquiries`: product, bulk, distributor and customized-label requests. Visitors cannot directly read, insert, edit or delete records.
- `snj_private.request_limits`: server-controlled request counters.
- `snj-customer-artwork`: private artwork bucket, limited to PNG, JPEG and PDF files up to 5 MB.
- `snj-media`: public business-media bucket, including the processing video when supplied.

The browser uses a publishable API key in `dist/config.js`. Privileged keys remain in the Supabase Edge Function runtime and are not included in this source bundle. Row Level Security is enabled. The public function validates its app key, approved origins, form fields and file signatures; it applies database-backed IP/phone limits before accepting a new submission. Retries with the same request identifier do not create duplicate enquiries.

The two migrations in `supabase/migrations/` are already applied to this project. Edge Function source is in `supabase/functions/snj-enquiry/`. Reuse this project rather than creating a replacement when updating the site.

## Run locally

Serve the `dist` folder using a static web server because the frontend uses JavaScript modules. For example, from this folder:

```sh
python -m http.server 4175 --bind 127.0.0.1 --directory dist
```

## Edit

- Copy and layout: the two HTML files.
- Responsive appearance: `dist/styles.css`.
- Navigation, product dialogs, label preview and contact flow: `dist/app.js`.
- Database requests: `dist/backend.js`.
- Public connection configuration: `dist/config.js`.
- Contact routing: `phone` in `config.js` and the telephone / WhatsApp links in both HTML files. Keep the corresponding database site settings consistent.
- Images: `dist/assets/`.

The product lineup and six individual product images are the user-supplied files, copied unchanged. The email address and location are taken from the original desktop reference. Social links use the supplied phone and email; no unprovided social account URLs are invented.

## Add the actual processing video

The homepage now has a real HTML video modal; the previous animated substitute has been removed. No processing-video file has been supplied yet, so the modal honestly shows a pending-video message.

Upload the approved MP4 or WebM to the `snj-media` bucket using the Supabase dashboard. Set the HTTPS public file URL in `snj_site_settings.processing_video_url` for the row with `id = 1`. The homepage reads that setting on load and the video button opens the player. It supports controls, mobile inline playback and pausing on modal close. The bucket's current per-file limit is 50 MB; review actual video size and project allowances before uploading a larger file.

## Maintain the backend

The function's approved origins currently include the private Sites URL and local previews at `http://127.0.0.1:4175` and `http://localhost:4175`. When adding a custom domain, set `SNJ_ALLOWED_ORIGINS` in Supabase Function Secrets to a comma-separated list of approved origins or update the source defaults before redeploying. Preserve the existing private-artwork policy.

Manage enquiries in Supabase's Table Editor. Customer artwork paths are stored with their enquiry and can be accessed through authorized dashboard/storage operations. Visitors receive no public link to private artwork. Apply the business's retention/deletion policy to both the enquiry record and any related storage object.

## Verification

Run `npm test` with Node.js 24 or newer. The validation tests cover phone normalization, unsupported sizes, invalid quantities, customized-label requirements, bot traps and spoofed/oversized file uploads.

Live checks confirmed product and customized enquiries save, duplicate retries are idempotent, private artwork uploads, public enquiry reads and private artwork downloads are blocked, and rate limits apply. A browser submission also saved successfully. Synthetic test records and their uploaded artwork were removed afterward. The Supabase security advisor reported no findings after migrations.

## Artwork provenance

Built-in image generation was used for the hero, mountain stream and illustrative custom-label bottle. Prompts asked for: (1) the reference-style SNJ 1 L bottle with a water splash on the right, a blue lake and mountains, with no page text; (2) a transparent SNJ bottle cutout matching the product label; and (3) a panoramic alpine stream and waterfall without text or products. Generated bitmap assets are included in `dist/assets/`. HTML text, SVG icons, menus and forms remain editable.

The custom-label bottle is an illustrative preview. Final artwork, bottle size, quantity, availability, pricing and delivery are confirmed with SNJ.

## Hosting

This is a buildless static website with its backend hosted in Supabase. Host the contents of `dist/` on a static hosting service. The `.openai/hosting.json` file identifies the existing private Sites project; reuse it when updating that Site. `.openai/supabase.json` identifies the matching Supabase project and contains no secret credentials.

## Hero bottle replacement

The homepage hero now layers the original supplied `dist/assets/SNJ-1L.png` over `dist/assets/hero-backdrop.png`. The uploaded bottle is copied unchanged and retains its original aspect ratio on desktop and mobile. The built-in image generation tool removed the previous embedded bottle from the scenic background while preserving the water splash, lake, foliage and mountain composition.

## WhatsApp enquiry handoff

`dist/whatsapp.js` builds URL-encoded messages for distributor, product, bulk and custom enquiries, including restaurant / catering, occasion, label name and text, color, size, quantity, chosen gallery style and customer message where provided. No privileged keys or private artwork URLs appear in the WhatsApp message. `node --test tests/whatsapp.test.mjs` checks field coverage, special characters and stale custom-field exclusion.
