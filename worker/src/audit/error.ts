/** An audit we can't complete: `message` is shown to the founder, `reason` is stored on the audit row. */
export class AuditError extends Error {
  readonly status: number;
  readonly reason: string;
  constructor(status: number, reason: string, message: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export const unreachable = (reason: string) =>
  new AuditError(422, reason, "We couldn't reach that store. Please check the address and try again.");
export const notShopify = () =>
  new AuditError(422, "not_shopify", "That doesn't look like a Shopify store. Try your shop's own address or yourshop.myshopify.com.");
export const passwordPage = () =>
  new AuditError(422, "password_page", "That store is behind a password page, so we can't see it yet. Try again once it's open to the public.");
export const botChallenge = () =>
  new AuditError(422, "bot_challenge", "That store is blocking automated visits, so we couldn't check it. Get in touch and we'll look at it by hand.");
