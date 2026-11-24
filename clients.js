// One entry per client. The welcome page and every tool's client dropdown read from this list.
window.BI_CLIENTS = [
  {
    slug: 'bakken-young',
    name: 'Bakken-Young',
    full: 'Bakken-Young Funeral & Cremation Services',
    tagline: 'Social graphics',
    accent: '#19441f',
    accent2: '#719587',
    logo: 'bakken-young/logo.png'
  },
  {
    slug: 'mcmillan',
    name: 'McMillan',
    full: 'McMillan Precision Electric Motors',
    tagline: 'Social graphics',
    accent: '#034226',
    accent2: '#006c40',
    logo: 'mcmillan/logo.png'
  },
  {
    slug: 'springforth',
    name: 'Spring Forth',
    full: 'Spring Forth Academy',
    tagline: 'Social graphics',
    accent: '#03a2c6',
    accent2: '#1cc1e0',
    logo: 'springforth/logo.png',
    // The monthly posting schedule. One tab per month, shared as "anyone with the link can
    // view", read straight from the browser with no key. headerRow/firstPostRow are the
    // sheet's own row numbers, kept for reference — the reader finds the header row by its
    // contents, because the CSV endpoint drops empty leading rows. The column letters are
    // the fallback for headers that have no text of their own (DATE is one).
    calendar: {
      sheetId: '193QX-MsW4weMBOw9WRUNWAtE6iNmF5EMj1Rge5n3dcY',
      url: 'https://docs.google.com/spreadsheets/d/193QX-MsW4weMBOw9WRUNWAtE6iNmF5EMj1Rge5n3dcY/edit',
      headerRow: 10,
      firstPostRow: 12,
      cols: { week:'B', day:'C', date:'J', bucket:'K', hook:'L', image:'M', post:'N' },
      // the days AI drafting posts on by default (it can be changed when drafting)
      postDays: ['Mon', 'Wed'],
      // post formats this account uses (Spring Forth: single graphics and carousels only)
      formats: ['static', 'carousel'],
      // where its posts go (the calendar sheet's FACEBOOK and INSTAGRAM columns)
      platforms: ['Facebook', 'Instagram'],
      // phase 2: an Apps Script web app that files the PNG in Drive and writes column M
      driveEndpoint: null
    },
    // client review links (Send for client review). The API's REVIEW_CLIENTS list must match.
    review: true
  },
  {
    slug: 'integrity-flooring',
    name: 'Integrity Flooring',
    full: 'Integrity Flooring',
    tagline: 'Social graphics',
    accent: '#8f0000',
    accent2: '#6c0d0f',
    logo: 'integrity-flooring/logo.png',
    // no Google Sheet: the calendar lives in the app. Posting days are the three they've used
    // most since August 2026, and can be changed in the app's account settings.
    calendar: {
      postDays: ['Mon', 'Wed', 'Thu'],
      // which business each weekday belongs to (Larry's leaned Wednesday in their 2026 calendar);
      // the team changes it in account settings
      brandDays: { Mon: 'integrity', Tue: 'integrity', Wed: 'larrys', Thu: 'integrity', Fri: 'larrys', Sat: 'larrys', Sun: 'integrity' },
      formats: ['static', 'carousel'],
      platforms: ['Facebook', 'Instagram'],
      driveEndpoint: null
    },
    review: true,
    // two businesses on one calendar until they merge in March 2027: every post is one of them
    brands: [
      { id: 'integrity', label: 'Integrity', full: 'Integrity Flooring', platforms: ['Facebook', 'Instagram'], color: '#b3121b' },
      { id: 'larrys', label: 'Larry\u2019s', full: 'Larry\u2019s Floor Covering', platforms: ['Facebook'], color: '#f5c542' }
    ],
    // the looks offered when generating a graphic, with an example of each from their own posts
    // ("all" gives one of each to compare)
    styles: [
      { id: 'team', label: 'New templates', sample: 'art/styles/team.jpg', blurb: 'The team’s approved designs and saved templates: the floor first, clean branding.' },
      { id: 'classic', older: true, label: 'Canva', sample: 'art/styles/canva.jpg', blurb: 'The look from their Canva posts: red bands, frames and logos.' },
      { id: 'reveal', older: true, label: 'Reveal', sample: 'art/styles/reveal.jpg', blurb: 'A full photo and one huge line of text.' },
      { id: 'gallery', older: true, label: 'Gallery', sample: 'art/styles/gallery.jpg', blurb: 'Warm white space, clean type and small labels.' },
      { id: 'all', older: true, label: 'All three', blurb: 'One option in each older look, to compare them.' }
    ]
  },
  {
    slug: 'brilliant-impact',
    name: 'Brilliant Impact',
    full: 'Brilliant Impact',
    tagline: 'Social graphics',
    accent: '#0595ce',
    accent2: '#7f54c2',
    logo: 'brilliant-impact/logo.png',
    // the calendar lives in the app. Their Canva work is single graphics and word carousels;
    // posting days and platforms can be changed in the app's account settings.
    calendar: {
      postDays: ['Mon', 'Wed'],
      formats: ['static', 'carousel'],
      platforms: ['Facebook', 'Instagram', 'LinkedIn'],
      driveEndpoint: null
    },
    // a window to choose the template opens wherever a graphic is made. A carousel chooses one of
    // these looks (the pages its templates are on, as in STUDIO.templateLook) so its slides match.
    looks: [
      { id: 'lowpoly', label: 'Purple low-poly', pages: ['lowpoly', 'lowpoly-band'] },
      { id: 'grain', label: 'Gradient', pages: ['grain', 'grain-lines'] },
      { id: 'lavender', label: 'Lavender tips', pages: ['lavender'] },
      { id: 'pastel', label: 'Pastel', pages: ['pastel'] },
      { id: 'crumple', label: 'Crumpled paper', pages: ['crumple'] }
    ]
  }
];
