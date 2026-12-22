// Sports Mania app: every store-specific value lives in this file.
// Change a value here, bump VERSION in sw.js, and redeploy.

export const CONFIG = {
  appVersion: '1.1.2',
  shopDomain: 'sportsmaniausa.com',
  siteUrl: 'https://sportsmaniausa.com',
  apiVersion: '2026-10',
  // Optional public Storefront API token. Leave empty to use Shopify's token-free access.
  // Never put an Admin API token or any private key here: this file ships to every browser.
  storefrontToken: '',
  // Adds a hidden "_source: Sports Mania app" attribute to each cart so app orders can be counted in Shopify admin.
  tagOrders: true,
  pageSize: 24,
  newBadgeDays: 14,
  // Shopify filter ids the Filter sheet leaves out. The product-category filter lists every
  // level of Shopify's category tree at once, which reads as noise on a phone.
  hiddenFilters: ['filter.p.t.category'],

  store: {
    name: 'Sports Mania',
    tagline: "Jacksonville's fan shop since 1987",
    phone: '(904) 242-0640',
    tel: '+19042420640',
    email: 'Info@SportsManiaUSA.com',
    address: ['1246 3rd St S', 'Jacksonville Beach, FL 32250'],
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sports+Mania+1246+3rd+St+S+Jacksonville+Beach+FL+32250',
  },

  // Verified against the live store on December 17, 2026. Edit when a policy changes.
  perks: [
    { icon: 'truck', title: '$6.99 flat-rate shipping', text: 'On U.S. orders' },
    { icon: 'store', title: 'Free local pickup', text: 'Jacksonville Beach store' },
    { icon: 'returns', title: '30-day returns', text: 'Unworn, with tags' },
    { icon: 'shield', title: 'Officially licensed', text: 'NFL, NCAA, and MLB gear' },
  ],

  // Teams shown on the home screen before a fan picks their own.
  defaultTeams: ['jacksonville-jaguars', 'florida-gators'],

  // Home screen promo cards. `handle` is a Shopify collection handle.
  promos: [
    { eyebrow: 'Holiday gift guide', title: 'Gifts for every fan', cta: 'Shop gifts', handle: 'holiday-gifts', colors: ['#0b3d2e', '#D7A22A'] },
    { eyebrow: 'Deals', title: 'On sale now', cta: 'Shop sale', handle: 'on-sale', colors: ['#7a0a1c', '#C8102E'] },
  ],

  quickLinks: [
    { label: 'New arrivals', handle: 'new-arrivals' },
    { label: 'Sale', handle: 'on-sale', sale: true },
    { label: 'Clearance', handle: 'clearance', sale: true },
    { label: 'Gifts', handle: 'holiday-gifts' },
    { label: 'Autographed', handle: 'autographed' },
    { label: 'Throwbacks', handle: 'mitchell-and-ness' },
  ],

  departments: [
    { label: 'Hats', handle: 'hats' },
    { label: 'T-shirts', handle: 't-shirt' },
    { label: 'Jerseys', handle: 'jersey' },
    { label: 'Hoodies', handle: 'hoodie' },
    { label: 'Polos', handle: 'polo' },
    { label: 'Kids', handle: 'kids' },
    { label: 'Flags & fan gear', handle: 'team-flags-fan-gear' },
    { label: 'Beanies', handle: 'knit-hats' },
    { label: 'Socks', handle: 'socks' },
    { label: 'Pet gear', handle: 'pet-gear' },
  ],

  brands: [
    { label: 'New Era', handle: 'new-era' },
    { label: "'47", handle: '47-brand' },
    { label: 'Nike', handle: 'nike' },
    { label: 'Mitchell & Ness', handle: 'mitchell-and-ness' },
    { label: 'Antigua', handle: 'antigua' },
    { label: 'Cutter & Buck', handle: 'cutter-buck' },
    { label: 'FloGrown', handle: 'flogrown' },
    { label: 'Colosseum', handle: 'colosseum' },
    { label: 'Champion', handle: 'champion' },
    { label: 'WinCraft', handle: 'wincraft' },
  ],

  // Pages on sportsmaniausa.com that the Account tab links to.
  links: {
    account: '/account',
    contact: '/pages/contact-us',
    faq: '/pages/faq',
    shipping: '/policies/shipping-policy',
    returns: '/policies/refund-policy',
    privacy: '/policies/privacy-policy',
    terms: '/policies/terms-of-service',
  },
};

export const LEAGUES = [
  { id: 'nfl', label: 'NFL', handle: 'nfl' },
  { id: 'ncaa', label: 'College', handle: 'college' },
  { id: 'mlb', label: 'Baseball', handle: 'mlb' },
];

// `handle` is the team's Shopify collection handle. `abbr` and `colors` draw the team badge
// (the app uses color badges, not league logos). Order sets the order in the team picker.
export const TEAMS = [
  { handle: 'jacksonville-jaguars', name: 'Jacksonville Jaguars', short: 'Jaguars', abbr: 'JAX', league: 'nfl', colors: ['#006778', '#D7A22A'] },
  { handle: 'pittsburgh-steelers', name: 'Pittsburgh Steelers', short: 'Steelers', abbr: 'PIT', league: 'nfl', colors: ['#101820', '#FFB612'] },
  { handle: 'detroit-lions', name: 'Detroit Lions', short: 'Lions', abbr: 'DET', league: 'nfl', colors: ['#0076B6', '#B0B7BC'] },
  { handle: 'kansas-city-chiefs', name: 'Kansas City Chiefs', short: 'Chiefs', abbr: 'KC', league: 'nfl', colors: ['#E31837', '#FFB81C'] },
  { handle: 'new-england-patriots', name: 'New England Patriots', short: 'Patriots', abbr: 'NE', league: 'nfl', colors: ['#002244', '#C60C30'] },
  { handle: 'seattle-seahawks', name: 'Seattle Seahawks', short: 'Seahawks', abbr: 'SEA', league: 'nfl', colors: ['#002244', '#69BE28'] },
  { handle: 'philadelphia-eagles', name: 'Philadelphia Eagles', short: 'Eagles', abbr: 'PHI', league: 'nfl', colors: ['#004C54', '#A5ACAF'] },
  { handle: 'buffalo-bills', name: 'Buffalo Bills', short: 'Bills', abbr: 'BUF', league: 'nfl', colors: ['#00338D', '#C60C30'] },
  { handle: 'dallas-cowboys', name: 'Dallas Cowboys', short: 'Cowboys', abbr: 'DAL', league: 'nfl', colors: ['#041E42', '#869397'] },
  { handle: 'miami-dolphins', name: 'Miami Dolphins', short: 'Dolphins', abbr: 'MIA', league: 'nfl', colors: ['#008E97', '#FC4C02'] },
  { handle: 'green-bay-packers', name: 'Green Bay Packers', short: 'Packers', abbr: 'GB', league: 'nfl', colors: ['#203731', '#FFB612'] },
  { handle: 'san-francisco-49ers', name: 'San Francisco 49ers', short: '49ers', abbr: 'SF', league: 'nfl', colors: ['#AA0000', '#B3995D'] },

  { handle: 'florida-gators', name: 'Florida Gators', short: 'Gators', abbr: 'UF', league: 'ncaa', colors: ['#0021A5', '#FA4616'] },
  { handle: 'georgia-bulldogs', name: 'Georgia Bulldogs', short: 'Georgia', abbr: 'UGA', league: 'ncaa', colors: ['#BA0C2F', '#111111'] },
  { handle: 'florida-state-seminoles', name: 'Florida State Seminoles', short: 'Florida State', abbr: 'FSU', league: 'ncaa', colors: ['#782F40', '#CEB888'] },
  { handle: 'alabama-crimson-tide', name: 'Alabama Crimson Tide', short: 'Alabama', abbr: 'BAMA', league: 'ncaa', colors: ['#9E1B32', '#828A8F'] },
  { handle: 'clemson-tigers', name: 'Clemson Tigers', short: 'Clemson', abbr: 'CLEM', league: 'ncaa', colors: ['#F56600', '#522D80'] },
  { handle: 'ohio-state-buckeyes', name: 'Ohio State Buckeyes', short: 'Ohio State', abbr: 'OSU', league: 'ncaa', colors: ['#BB0000', '#666666'] },
  { handle: 'louisiana-state-tigers', name: 'LSU Tigers', short: 'LSU', abbr: 'LSU', league: 'ncaa', colors: ['#461D7C', '#FDD023'] },
  { handle: 'miami-hurricanes', name: 'Miami Hurricanes', short: 'Miami', abbr: 'UM', league: 'ncaa', colors: ['#005030', '#F47321'] },
  { handle: 'central-florida-golden-knights', name: 'UCF Knights', short: 'UCF', abbr: 'UCF', league: 'ncaa', colors: ['#111111', '#BA9B37'] },
  { handle: 'university-of-south-florida', name: 'USF Bulls', short: 'USF', abbr: 'USF', league: 'ncaa', colors: ['#006747', '#CFC493'] },
  { handle: 'tennessee-volunteers', name: 'Tennessee Volunteers', short: 'Tennessee', abbr: 'TENN', league: 'ncaa', colors: ['#FF8200', '#58595B'] },
  { handle: 'arkansas-razorbacks', name: 'Arkansas Razorbacks', short: 'Arkansas', abbr: 'ARK', league: 'ncaa', colors: ['#9D2235', '#111111'] },
  { handle: 'kentucky-wildcats', name: 'Kentucky Wildcats', short: 'Kentucky', abbr: 'UK', league: 'ncaa', colors: ['#0033A0', '#8a8d8f'] },
  { handle: 'south-carolina-gamecocks', name: 'South Carolina Gamecocks', short: 'South Carolina', abbr: 'SC', league: 'ncaa', colors: ['#73000A', '#111111'] },
  { handle: 'university-of-north-florida-ospreys', name: 'UNF Ospreys', short: 'UNF', abbr: 'UNF', league: 'ncaa', colors: ['#00246B', '#8a8d8f'] },

  { handle: 'jacksonville-jumbo-shrimp', name: 'Jacksonville Jumbo Shrimp', short: 'Jumbo Shrimp', abbr: 'JAX', league: 'mlb', colors: ['#0C2340', '#D2492A'] },
  { handle: 'atlanta-braves', name: 'Atlanta Braves', short: 'Braves', abbr: 'ATL', league: 'mlb', colors: ['#13274F', '#CE1141'] },
  { handle: 'tampa-bay-rays', name: 'Tampa Bay Rays', short: 'Rays', abbr: 'TB', league: 'mlb', colors: ['#092C5C', '#8FBCE6'] },
  { handle: 'boston-red-sox', name: 'Boston Red Sox', short: 'Red Sox', abbr: 'BOS', league: 'mlb', colors: ['#BD3039', '#0C2340'] },
];

// Labels for team sub-collections, matched on the handle suffix after the team handle.
// Example: `florida-gators-hats` shows as "Hats" on the Gators page. Order sets chip order.
export const SUBCOLLECTION_LABELS = [
  ['hats', 'Hats'],
  ['new-era-hats', 'New Era'],
  ['knit-hats', 'Beanies'],
  ['jerseys', 'Jerseys'],
  ['t-shirts', 'T-shirts'],
  ['hoodies', 'Hoodies'],
  ['polos', 'Polos'],
  ['mens', "Men's"],
  ['womens', "Women's"],
  ['kids', 'Kids'],
  ['accessories', 'Accessories'],
  ['tailgating', 'Tailgating'],
  ['vintage', 'Vintage'],
  ['rivalries', 'Rivalries'],
  ['pet-gear', 'Pet gear'],
  ['wincraft', 'WinCraft'],
];

export const teamByHandle = (handle) => TEAMS.find((t) => t.handle === handle) || null;

// Finds the team a collection belongs to: `florida-gators-hats` belongs to `florida-gators`.
export function teamForCollection(handle) {
  let best = null;
  for (const t of TEAMS) {
    if ((handle === t.handle || handle.startsWith(t.handle + '-')) && (!best || t.handle.length > best.handle.length)) best = t;
  }
  return best;
}
