// In-store TV: everything a person would want to change lives in this file.
// Prices, photos, sizes and arrival dates are NOT here. They come live from sportsmaniausa.com.
window.TV = {
  shop: 'https://sportsmaniausa.com',
  api: 'https://sportsmaniausa.com/api/2026-10/graphql.json',
  champs: 'jacksonville-jaguars-2026-afc-south-champions',

  phone: '(904) 242-0640',
  address: '1246 3rd St S, Jacksonville Beach',

  // Footer notices. Each one disappears after its last day.
  notices: [
    { until: '2026-12-22', text: 'Open today and Wed 10 to 6. Christmas Eve 9 to 6:30. Closed Christmas Day.' },
    { until: '2026-12-23', text: 'Open today 10 to 6. Christmas Eve 9 to 6:30. Closed Christmas Day.' },
    { until: '2026-12-24', text: 'Open today 9 to 6:30. Closed Christmas Day.' },
  ],

  // Return policy slides. Days count from the date of purchase.
  returns: {
    cash: 7,
    exchange: 30,
    // Big shopping days that get their own countdown. Each one disappears after its last cash back day.
    countdowns: [{ bought: '2026-12-24', title: 'Bought it Christmas Eve?' }],
    closed: ['2026-12-25'],        // no receipts from these days
    fine: 'With receipt, unworn, tags on. Clearance, gift cards, pet apparel, custom items, and playoff gear bought on or after January 4 are final sale. Online orders: see the policy at SportsManiaUSA.com.',
  },

  // Short names that fit a TV. The key is the last part of the product's web address.
  names: {
    'jacksonville-jaguars-fanatics-mens-2026-afc-south-division-champions-black-t-shirt': ['AFC South Champions Tee', 'Fanatics, black'],
    'jacksonville-jaguars-nike-mens-2026-afc-south-division-champions-locker-room-sail-t-shirt': ['Champions Locker Room Tee', 'Nike, sail'],
    'jacksonville-jaguars-nike-youth-2026-afc-south-division-champions-locker-room-natural-t-shirt': ['Youth Champions Locker Room Tee', 'Nike, natural'],
    'nfl-jacksonville-jaguars-new-era-black-2026-afc-south-division-champions-9seventy-a-frame-stretch-snap-hat': ['Champions 9SEVENTY Hat', 'New Era, black'],
    'nfl-jacksonville-jaguars-47-brand-2026-afc-south-division-champions-black-clean-up-adjustable-hat': ['Champions Clean Up Hat', "'47, black"],
    'nfl-jacksonville-jaguars-47-brand-2026-afc-south-division-champions-black-tavern-cuffed-pom-knit-hat': ['Champions Pom Knit', "'47, black"],
    'nfl-jacksonville-jaguars-47-brand-2026-playoffs-team-id-black-clean-up-adjustable-hat': ['Playoffs Clean Up Hat', "'47, black"],
    'nfl-jacksonville-jaguars-47-brand-dune-twelve-six-afc-south-division-franklin-tee-men': ['AFC South Franklin Tee', "'47, dune"],
    'jacksonville-jaguars-fanatics-mens-2026-nfl-playoffs-charcoal-heather-pullover-hoodie': ['Playoffs Hoodie', 'Fanatics, charcoal'],
    'jacksonville-jaguars-fanatics-mens-2026-nfl-playoffs-charcoal-heather-t-shirt': ['Playoffs Tee', 'Fanatics, charcoal'],
    'jacksonville-jaguars-nike-mens-2026-nfl-playoffs-black-t-shirt': ["Men's Playoffs Tee", 'Nike, black'],
    'jacksonville-jaguars-nike-womens-2026-nfl-playoffs-black-t-shirt': ["Women's Playoffs Tee", 'Nike, black'],
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-black-mens-tee': ['Back to Back DUUUVAL Tee', 'Generation Jaguar, black'],
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-natural-mens-tee': ['Back to Back DUUUVAL Tee', 'Generation Jaguar, natural'],
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-black-mens-hoodie': ['Back to Back DUUUVAL Hoodie', 'Generation Jaguar, black'],
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-teal-tie-dye-mens-hoodie': ['Back to Back DUUUVAL Hoodie', 'Generation Jaguar, teal tie dye'],
    'jacksonville-dtwd-back-to-back-division-champs-black-t-shirt': ['Back to Back Champs Tee', 'DTWD, black'],
    'jacksonville-dtwd-womens-back-to-back-division-champs-boxy-t-shirt': ["Women's Back to Back Boxy Tee", 'DTWD'],
  },

  // In the store, even though the website page still opens with an old arrival or pre-order note.
  // The TV says "In store now" for these. A product that sells out still drops off by itself.
  inStore: [
    'jacksonville-jaguars-nike-mens-2026-afc-south-division-champions-locker-room-sail-t-shirt',
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-black-mens-tee',
    'genjag-jacksonville-back-to-back-afc-south-division-champions-duuuval-natural-mens-tee',
  ],

  // Best sellers, two at a time. A product that sells out drops off by itself.
  best: [
    ['jacksonville-jaguars-new-era-9fifity-af-real-trim-brim-thrwbk-hat', 'Throwback Camo Brim Snapback', 'New Era 9FIFTY'],
    ['mens-nike-cam-little-teal-jacksonville-jaguars-prowler-throwback-game-jersey', 'Cam Little Throwback Jersey', 'Nike, teal'],
    ['jacksonville-jaguars-new-era-blackteal-stripe-cuff-pom-mens-beanie', 'Striped Pom Beanie', 'New Era, black and teal'],
    ['jacksonville-jaguars-prowler-striped-twine-performance-polo-mens-antigua-tealwhite', 'Prowler Striped Polo', 'Antigua, teal and white'],
    ['nfl-jacksonville-jaguars-47-brand-prowler-historic-slate-grey-hard-line-franklin-tee-men', 'Historic Prowler Tee', "'47, slate grey"],
    ['nfl-jacksonville-jaguars-travis-hunter-nike-teal-2025-game-jersey', 'Travis Hunter Jersey', 'Nike, teal'],
    ['pittsburg-steelers-terrible-towel', 'The Terrible Towel', 'Pittsburgh Steelers'],
    ['nfl-jacksonville-jaguars-prowler-47-brand-dune-franklin-tee-men', 'Prowler Tee', "'47, dune"],
    ['nfl-jacksonville-jaguars-nike-parker-washington-teal-game-jersey', 'Parker Washington Jersey', 'Nike, teal'],
    ['foco-jacksonville-jaguars-plush-hello-kitty-charm-keychain', 'Hello Kitty Plush Keychain', 'FOCO, Jaguars'],
    ['david-garrard-signature-series-unrivaled-limited-edition-ivory-short-sleeve', 'David Garrard Unrivaled Tee', 'Signature Series, ivory'],
    ['jacksonville-jaguars-new-era-casual-classic-2026-rivalries-adjustable-hat', 'Rivalries Casual Classic Hat', 'New Era, adjustable'],
  ],

  // Photos with a lot of empty space around the product. 1.4 means show it 40% bigger.
  zoom: { 'nfl-jacksonville-jaguars-new-era-black-2026-afc-south-division-champions-9seventy-a-frame-stretch-snap-hat': 1.45 },

  // Website sections that scroll by. Each visit picks up where the last one stopped,
  // so over a day the TV works through every product in the list.
  scrolls: {
    'new-arrivals': ['New arrivals', 'CREATED'],
    'jacksonville-jaguars': ['Jaguars gear', 'BEST_SELLING'],
    'hats': ['Hats', 'BEST_SELLING'],
    'jersey': ['Jerseys', 'BEST_SELLING'],
    'hoodie': ['Hoodies', 'BEST_SELLING'],
    'florida-gators': ['Gators gear', 'BEST_SELLING'],
    'kids': ['Kids', 'BEST_SELLING'],
    'florida-state-seminoles': ['Seminoles gear', 'BEST_SELLING'],
    'georgia-bulldogs': ['Bulldogs gear', 'BEST_SELLING'],
  },
  perScroll: 16,        // products in each scroll
  scrollSpeed: 130,     // pixels a second

  // Left out of the scrolling sections.
  skipVendors: ['Spirit Stakes', 'Three Little Anchors'],
  skipTitles: /gift card|boerkircher|back to back division champs/i,

  // The order of the show. "best" shows the next two best sellers.
  loop: [
    'hero', 'board', 'cashback', 'scroll:new-arrivals',
    'tee:fanatics', 'tee:nike', 'best', 'scroll:jacksonville-jaguars',
    'returns', 'hats', 'playoffs', 'best', 'scroll:hats',
    'receipt', 'b2b', 'best', 'scroll:jersey',
    'hero', 'board', 'best', 'scroll:hoodie',
    'cashback', 'order', 'best', 'scroll:florida-gators',
    'hats', 'best', 'scroll:kids',
    'returns', 'playoffs', 'scroll:florida-state-seminoles',
    'receipt', 'order', 'scroll:georgia-bulldogs',
  ],
  seconds: { hero: 12, board: 18, tee: 10, hats: 12, playoffs: 12, b2b: 10, order: 11, best: 9, returns: 13, cashback: 13, receipt: 18 },
};
