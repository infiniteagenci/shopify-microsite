// Well-known Shopify app and marketing-tag signatures.
// `match` entries are hostnames (subdomains included), optionally followed by a path prefix.

export interface CatalogApp {
  name: string;
  category: string;
  match: string[];
  /** Theme-app-extension handles that belong to this app. */
  handle?: RegExp;
  /** A basic job one small custom app or theme section could do. */
  simple?: boolean;
}

export const APPS: CatalogApp[] = [
  { name: "Judge.me", category: "Reviews", match: ["judge.me", "judgeme.imgix.net", "cdnwidget.judge.me"], handle: /judge-?me/ },
  { name: "Loox", category: "Reviews", match: ["loox.io"], handle: /loox/ },
  { name: "Yotpo", category: "Reviews & loyalty", match: ["yotpo.com", "swellrewards.com"], handle: /yotpo/ },
  { name: "Okendo", category: "Reviews", match: ["okendo.io"], handle: /okendo/ },
  { name: "Stamped", category: "Reviews & loyalty", match: ["stamped.io"], handle: /stamped/ },
  { name: "Reviews.io", category: "Reviews", match: ["reviews.io", "reviews.co.uk"] },
  { name: "Trustpilot", category: "Reviews", match: ["trustpilot.com"], handle: /trustpilot/ },
  { name: "Junip", category: "Reviews", match: ["juniphq.com", "junip.co"], handle: /junip/ },
  { name: "Fera", category: "Reviews", match: ["fera.ai"] },
  { name: "Ali Reviews", category: "Reviews", match: ["alireviews.io", "fireapps.io"] },
  { name: "Klaviyo", category: "Email & SMS marketing", match: ["klaviyo.com", "klaviyomail.com"], handle: /klaviyo/ },
  { name: "Omnisend", category: "Email & SMS marketing", match: ["omnisnippet1.com", "omnisend.com", "omnisrc.com"], handle: /omnisend/ },
  { name: "Mailchimp", category: "Email marketing", match: ["mailchimp.com", "list-manage.com", "mcusercontent.com", "chimpstatic.com"], handle: /mailchimp/ },
  { name: "Attentive", category: "SMS marketing", match: ["attn.tv", "attentivemobile.com"], handle: /attentive/ },
  { name: "Postscript", category: "SMS marketing", match: ["postscript.io"], handle: /postscript|^test-sms/ },
  { name: "Privy", category: "Pop-ups & email capture", match: ["privy.com"], handle: /privy/ },
  { name: "Justuno", category: "Pop-ups & email capture", match: ["justuno.com", "jst.ai"] },
  { name: "OptinMonster", category: "Pop-ups & email capture", match: ["opmnstr.com", "optmnstr.com"] },
  { name: "Wisepops", category: "Pop-ups & email capture", match: ["wisepops.com", "wisepops.net"] },
  { name: "Sendlane", category: "Email & SMS marketing", match: ["sendlane.com"] },
  { name: "Gorgias", category: "Chat & helpdesk", match: ["gorgias.chat", "gorgias.com", "gorgias.io"], handle: /gorgias/ },
  { name: "Tidio", category: "Chat", match: ["tidio.co", "tidiochat.com"], handle: /tidio/ },
  { name: "Zendesk", category: "Chat & helpdesk", match: ["zdassets.com", "zendesk.com"] },
  { name: "Intercom", category: "Chat", match: ["intercom.io", "intercomcdn.com"] },
  { name: "Tawk.to", category: "Chat", match: ["tawk.to"] },
  { name: "Re:amaze", category: "Chat & helpdesk", match: ["reamaze.com", "reamaze.io"] },
  { name: "Crisp", category: "Chat", match: ["crisp.chat"] },
  { name: "Kustomer", category: "Chat & helpdesk", match: ["kustomerapp.com"] },
  { name: "Rebuy", category: "Upsell & personalisation", match: ["rebuyengine.com"], handle: /rebuy/ },
  { name: "Nosto", category: "Upsell & personalisation", match: ["nosto.com"], handle: /nosto/ },
  { name: "LimeSpot", category: "Upsell & personalisation", match: ["limespot.com"] },
  { name: "Frequently Bought Together", category: "Upsell", match: ["codeblackbelt.com"] },
  { name: "Zipify", category: "Upsell", match: ["zipify.com"] },
  { name: "Bold", category: "Upsell & subscriptions", match: ["boldapps.net", "boldcommerce.com"] },
  { name: "PageFly", category: "Page builder", match: ["pagefly.io"], handle: /pagefly/ },
  { name: "GemPages", category: "Page builder", match: ["gempages.net", "gemcommerce.com"], handle: /gem-?pages/ },
  { name: "Shogun", category: "Page builder", match: ["getshogun.com", "shogun.io"], handle: /shogun/ },
  { name: "Replo", category: "Page builder", match: ["replocdn.com", "replo.app"], handle: /replo/ },
  { name: "Smile.io", category: "Loyalty", match: ["smile.io", "sweettooth.io"], handle: /smile/ },
  { name: "LoyaltyLion", category: "Loyalty", match: ["loyaltylion.com", "loyaltylion.net"] },
  { name: "Recharge", category: "Subscriptions", match: ["rechargecdn.com", "rechargepayments.com", "rechargeapps.com"], handle: /recharge/ },
  { name: "Skio", category: "Subscriptions", match: ["skio.com"] },
  { name: "Appstle", category: "Subscriptions", match: ["appstle.com"], handle: /appstle/ },
  { name: "Searchanise", category: "Search & filters", match: ["searchanise.com", "searchserverapi.com", "searchanise-ef84.kxcdn.com"] },
  { name: "Boost Search & Filter", category: "Search & filters", match: ["boostcommerce.net", "bc-solutions.net"], handle: /boost.*(search|filter)/ },
  { name: "Searchspring", category: "Search & filters", match: ["searchspring.io", "searchspring.net"] },
  { name: "Algolia", category: "Search", match: ["algolia.net", "algolianet.com", "algolia.io"] },
  { name: "Klevu", category: "Search", match: ["klevu.com", "ksearchnet.com"] },
  { name: "Swym Wishlist", category: "Wishlist", match: ["swymrelay.com", "swymregistry.com", "swym.it", "swymstore-v3free-01.swymrelay.com"], handle: /swym|wishlist-plus/ },
  { name: "Growave", category: "Wishlist, reviews & loyalty", match: ["growave.io", "socialshopwave.com", "ssw.to"], handle: /growave/ },
  { name: "Wishlist King", category: "Wishlist", match: ["appmate.io"], simple: true },
  { name: "Kiwi Size Chart", category: "Size chart", match: ["kiwisizing.com"], handle: /kiwi/, simple: true },
  { name: "Hextom apps", category: "Announcement & shipping bars", match: ["hextom.com"], handle: /hextom/, simple: true },
  { name: "Essential Apps", category: "Countdowns, badges & bars", match: ["essential-apps.com", "essentialapps.dev"], handle: /essential[- ]?(announcement|countdown|free)/, simple: true },
  { name: "Vitals", category: "All-in-one add-ons", match: ["vitals.co", "vitals.app"], handle: /vitals/ },
  { name: "Elfsight", category: "Small widgets", match: ["elfsight.com", "elfsightcdn.com"], simple: true },
  { name: "Instafeed", category: "Social feed", match: ["nfcube.com", "instafeedjs.com"], handle: /insta-?feed/, simple: true },
  { name: "Fomo", category: "Social proof pop-up", match: ["fomo.com", "notifyapp.io"], simple: true },
  { name: "GetButton", category: "Chat buttons", match: ["getbutton.io"], simple: true },
  { name: "Globo apps", category: "Forms, menus & options", match: ["globosoftware.net", "globo.io"], handle: /globo/ },
  { name: "Infinite Options", category: "Product options", match: ["shopifyapps.shopbooster.co", "infiniteoptions.com"] },
  { name: "Langify", category: "Translation", match: ["langify-app.com"] },
  { name: "Weglot", category: "Translation", match: ["weglot.com"] },
  { name: "Transcy", category: "Translation & currency", match: ["transcy.io"], handle: /transcy/ },
  { name: "BEST Currency Converter", category: "Currency converter", match: ["grit.software", "cdn.grit.software"], simple: true },
  { name: "Global-e", category: "International selling", match: ["global-e.com"] },
  { name: "OneTrust", category: "Cookie banner", match: ["onetrust.com", "cookielaw.org"] },
  { name: "Cookiebot", category: "Cookie banner", match: ["cookiebot.com"] },
  { name: "Pandectes", category: "Cookie banner", match: ["pandectes.io"], handle: /pandectes/ },
  { name: "Consentmo", category: "Cookie banner", match: ["consentmo.com", "gdprcdn.b-cdn.net"], handle: /consentmo|gdpr-backpack/ },
  { name: "Afterpay", category: "Pay later", match: ["afterpay.com", "squarecdn.com"] },
  { name: "Klarna", category: "Pay later", match: ["klarna.com", "klarnaservices.com", "klarnacdn.net"], handle: /klarna/ },
  { name: "Affirm", category: "Pay later", match: ["affirm.com"] },
  { name: "Route", category: "Shipping protection", match: ["routeapp.io", "route.com"] },
  { name: "AfterShip", category: "Order tracking", match: ["aftership.com", "automizely.com"], handle: /aftership|automizely/ },
  { name: "Accessibility overlay (accessiBe)", category: "Accessibility", match: ["acsbapp.com", "accessibe.com"] },
  { name: "UserWay", category: "Accessibility", match: ["userway.org"] },
  { name: "Tolstoy", category: "Shoppable video", match: ["gotolstoy.com"], handle: /tolstoy/ },
  { name: "Videowise", category: "Shoppable video", match: ["videowise.com"] },
  { name: "Triple Whale", category: "Analytics app", match: ["triplewhale.com", "triplepixel.app", "config-security.com", "whale.camera"], handle: /triple-?whale/ },
  { name: "Bazaarvoice", category: "Reviews", match: ["bazaarvoice.com"] },
  { name: "Ordergroove", category: "Subscriptions", match: ["ordergroove.com"] },
  { name: "MinMaxify order limits", category: "Order limits", match: ["minmaxify.com"] },
  { name: "Buy Now Buttons", category: "Buy button", match: ["buynowbuttons.com"], handle: /^bnb-app/, simple: true },
  { name: "Elevar", category: "Tracking app", match: ["elevar.io", "getelevar.com"], handle: /elevar/ },
];

export const TRACKERS: CatalogApp[] = [
  { name: "Google (Analytics, Ads, Tag Manager)", category: "Tracking tag", match: ["googletagmanager.com", "google-analytics.com", "analytics.google.com", "googleadservices.com", "doubleclick.net", "googlesyndication.com", "www.google.com/pagead", "www.google.com/ccm", "www.google.com/measurement", "www.google.com/rmkt", "google.com/ads", "google.co.uk/ads", "google.co.uk/pagead", "merchant-center-analytics.goog"] },
  { name: "Meta (Facebook) Pixel", category: "Tracking tag", match: ["connect.facebook.net", "facebook.com/tr", "facebook.com/privacy_sandbox"] },
  { name: "TikTok Pixel", category: "Tracking tag", match: ["analytics.tiktok.com", "analytics-sg.tiktok.com"] },
  { name: "Pinterest Tag", category: "Tracking tag", match: ["ct.pinterest.com", "s.pinimg.com/ct"] },
  { name: "Microsoft (Clarity, Ads)", category: "Tracking tag", match: ["clarity.ms", "bat.bing.com", "bat.bing.net"] },
  { name: "Hotjar", category: "Tracking tag", match: ["hotjar.com", "hotjar.io"] },
  { name: "Snapchat Pixel", category: "Tracking tag", match: ["sc-static.net", "tr.snapchat.com"] },
  { name: "Reddit Pixel", category: "Tracking tag", match: ["redditstatic.com/ads", "pixel-config.reddit.com", "alb.reddit.com"] },
  { name: "X (Twitter) Pixel", category: "Tracking tag", match: ["static.ads-twitter.com", "analytics.twitter.com", "t.co/i"] },
  { name: "LinkedIn Insight Tag", category: "Tracking tag", match: ["snap.licdn.com", "px.ads.linkedin.com"] },
  { name: "The Trade Desk", category: "Tracking tag", match: ["adsrvr.org"] },
  { name: "MNTN", category: "Tracking tag", match: ["mountain.com"] },
  { name: "Simpli.fi", category: "Tracking tag", match: ["simpli.fi"] },
  { name: "StackAdapt", category: "Tracking tag", match: ["stackadapt.com", "srv.stackadapt.com"] },
  { name: "Awin (affiliate)", category: "Tracking tag", match: ["dwin1.com"] },
  { name: "Roeye (affiliate)", category: "Tracking tag", match: ["roeye.com", "roeyecdn.com"] },
  { name: "Criteo", category: "Tracking tag", match: ["criteo.com", "criteo.net"] },
  { name: "Taboola", category: "Tracking tag", match: ["taboola.com"] },
  { name: "Northbeam", category: "Tracking tag", match: ["northbeam.io"] },
  { name: "Segment", category: "Tracking tag", match: ["segment.com", "segment.io"] },
  { name: "Heap", category: "Tracking tag", match: ["heapanalytics.com", "heap-api.com"] },
  { name: "FullStory", category: "Tracking tag", match: ["fullstory.com"] },
  { name: "Lucky Orange", category: "Tracking tag", match: ["luckyorange.com", "luckyorange.net"] },
];

/** Shared libraries, fonts, video and payment hosts: third party, but not a store app. */
export const NOT_APPS = [
  "fonts.googleapis.com", "fonts.gstatic.com", "ajax.googleapis.com", "cdnjs.cloudflare.com", "cdn.jsdelivr.net",
  "unpkg.com", "code.jquery.com", "use.typekit.net", "p.typekit.net", "fast.fonts.net", "use.fontawesome.com",
  "youtube.com", "youtube-nocookie.com", "ytimg.com", "vimeo.com", "vimeocdn.com", "gstatic.com",
  "paypal.com", "paypalobjects.com", "stripe.com", "js.stripe.com", "pay.google.com", "apple.com",
  "cloudflareinsights.com", "challenges.cloudflare.com", "hcaptcha.com", "recaptcha.net", "google.com",
];

/** Shopify's own platform hosts. */
export const PLATFORM = [
  "shopify.com", "shopifycdn.com", "shopifycdn.net", "shopifysvc.com", "myshopify.com", "shop.app",
  "shopifyapps.com", "shopifyinc.com", "shopifysvc.net", "shopifycloud.com",
];

/** Words in an app's handle that mark a basic add-on. */
export const SIMPLE_JOB =
  /faq|trust|badge|size[- ]?(chart|guide)|count[- ]?down|announcement|(shipping|promo|sales?)[- ]?bar|\bicons?\b|\btabs?\b|accordion|sticky[- ]?(add|cart|atc|buy|button)|back[- ]?to[- ]?top|scroll[- ]?to[- ]?top|social[- ]?proof|sales?[- ]?pop|recent[- ]sales|whats[- ]?app|age[- ]?(verif|gate)|marquee|ticker|stock[- ]?counter/i;

/** Platforms that are never "simple", whatever else their name says. */
export const HEAVY_JOB = /subscri|review|search|filter|page[- ]?builder|loyalty|reward|email|sms|marketing|bundle|translat|checkout/i;
