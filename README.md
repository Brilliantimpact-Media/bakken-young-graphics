# Graphic Generator

Brilliant Impact's client graphics studio. The welcome page lists clients; each client has its
own studio with its own logo, colors, photo library, templates and rules.

Live: https://greenlit.brilliantimpact.com (Cloudflare Pages project `graphic-generator`).
Code lives in `Brilliantimpact-Media/bakken-young-graphics`. Every push to `main` deploys:
`.github/workflows/deploy.yml` builds `app/` and uploads it to Cloudflare, using the repo
secret `CLOUDFLARE_API_TOKEN`.

## Layout

- `index.html` — welcome page / client picker (reads `clients.js`)
- `clients.js` — one entry per client: name, colors, logo, folder, and optional `calendar`
  settings (Google Sheet ID, column letters, Save-to-Drive endpoint)
- `bakken-young/`, `mcmillan/`, `springforth/`, `integrity-flooring/` — the built studios. Each has `index.html`,
  `brand/` (logos), `library/` (photos + `manifest.json`) and, for Spring Forth, `art/`
  (paper, cork, wave frames, stickers)
- `assets/` — source brand files the build copies from
- `src/` — templates and build scripts (edit these, not the built `index.html` files)
- `apps-script/` — the Google Apps Script behind "Save to Drive"

## Building

```
python3 src/make-mcmillan.py      # regenerates src/template-mcmillan.html
python3 src/make-springforth.py   # regenerates src/template-springforth.html
python3 src/make-integrity.py     # regenerates src/template-integrity-flooring.html (from Spring Forth's)
python3 src/build.py              # writes every studio's index.html
```

`src/template-bakken-young.html` is the editor core every studio is built from;
`src/springforth/*.js` and `src/mcmillan/*.js` hold each client's own looks and layouts.

### Shared features (`src/shared/`)

`build.py` adds these to every studio, so a feature built once reaches every client:

- `calendar.js` — reads the client's Google Sheet calendar (one tab per month)
- `options.js` — "Generate from calendar": three matched options per post
- `month.js` — the whole-month batch, the zip with captions, and Save to Drive
- `clear.js`, `zoom.js` — Clear, and scroll/pinch zoom for photos
- `gallery.js` — in the app: Save to gallery, the leave-without-saving window, and the quarter's repeat check (same layout and photo)
- `variety.js` — turns through a studio's looks so posts near each other never share one (a studio opts in with `STUDIO.templateLook`)
- `calendar.css`, `inject.py` — the panels' styles, and the step that adds it all

Each studio has a small adapter, `src/<client>/studio.js`, defining a `STUDIO` object: its
name, file prefix, calendar buckets and colours, and how to blank its page. The calendar
switches on for a client as soon as its `clients.js` entry gets a `calendar` block. The
generate buttons appear when the adapter also provides `specsFor` (which layouts and photos
suit a post) and `buildOption` (put one on the canvas) — Spring Forth's adapter is the model.
Bakken-Young and McMillan don't have those yet; they'll need them when their calendars arrive.

## Photo library

Each studio's `library/manifest.json` lists its photos with a `kind`, content `tags` (what's in
the photo: reading, math, outdoor, parents…) and a `group` (crops of the same shot share one,
so a collage never repeats a moment). Spring Forth's calendar matches posts to photos by
these tags, so new photos need tagging when they're added. Tag `weak` sinks a photo to the
bottom of the matches without removing it.

Integrity Flooring's photos also carry a `project` and a `stage` (before, during, after), so a
Before + after post always pairs two photos from the same job, and before or mid-job photos never
come up as a finished floor unless the post asks for one.

## Graphic styles

A client can offer more than one look. `clients.js` lists them under `styles`, and the calendar
asks which one to use, with an example of each, whenever a graphic is generated (the last choice
is remembered per client on that device). Approving a post opens the editor and asks too, so
its options can be compared; a client with one look still builds in the background. `STUDIO.styles` in the adapter names the same looks, and each one is simply `S.style` in
`layout()`, so every graphic stays fully editable. "All three" gives one option in each look on a
single post, and rotates the looks across a month. Integrity Flooring has Canva (their Canva
look), Reveal and Gallery.

## Two businesses on one calendar (Integrity and Larry's, until March 2027)

A client with `brands` in `clients.js` posts for one business per post, with only that business's
logo. When generating a month, each day on the calendar is red (Integrity) or yellow (Larry's):
tapping a day adds it, again switches its business, again gives the day a post for each (Both), and again takes it off. A day that already has one business's post can get the other's (+ Larry's). The AI is told which business each post is for, and when a date has two, each post it returns names its business. The defaults come from
Business by day in the account settings. The style chooser asks which business the post is for
(picking the other one can also have AI rewrite the caption), and once a graphic exists, a yellow
Switch business button offers Switch to or Rewrite for the other business. A switched post remembers whose caption it still has
(`wordsFor`) and offers the rewrite until it's done. On the calendar a post's box is outlined in its business's `color` (red or yellow), and every
client's posts carry a tag in their topic's colour, so Integrity's topic colours avoid red and
yellow. When the two merge, remove `brands` and
`brandDays` from the client and all of this disappears.

## Designed layouts (Spring Forth)

`src/springforth/designs.js` adds 28 layouts in three families the team picked in November 2026:
Learner Spotlight (10), Question of the Day (8) and Events and Enrollment (10). They are listed by
family on the Design tab, and the calendar and AI art director choose them by the post's topic:
events and enrollment posts get Event layouts, a learner's work or a week's moments get Spotlight
layouts, and questions, tips and verses get Question layouts. Dates, times and event names come
from the post; a layout that needs a fact the post doesn't give (a date, a verse) isn't offered.
Each layout is ordinary elements (text, photos, and locked `shape` elements for panels, cards and
badges), so everything on it stays editable. Integrity's build strips the file out.

## Social calendar (Spring Forth)

The studio reads the client's Google Sheet calendar (one tab per month, link-viewable) and
offers "Generate from calendar" for each post, a whole-month batch, and Save to Drive.
An `x` in HOOK TEXT means the graphic carries no headline.
