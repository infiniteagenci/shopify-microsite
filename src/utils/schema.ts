// Single source of truth for who we are in structured data.
// Only add facts here that are true and publicly verifiable.
const SITE = import.meta.env.SITE;

export const absoluteUrl = (path: string) => new URL(path, SITE).href;

export const organizationRef = {
  "@type": "Organization",
  "@id": absoluteUrl("/#organization"),
  name: "Infinite.agency",
  url: absoluteUrl("/"),
};

export const organization = {
  ...organizationRef,
  alternateName: "Infinite Agency",
  description:
    "London-based Shopify agency building custom themes and apps, and optimising stores for AI search engines such as ChatGPT, Perplexity and Copilot.",
  logo: {
    "@type": "ImageObject",
    url: absoluteUrl("/ai-labs-logo-512.png"),
    width: 512,
    height: 512,
  },
  areaServed: ["GB", "Worldwide"],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "sales",
    url: "https://forms.gle/f4VL7etjU2psfh8o9",
  },
};
