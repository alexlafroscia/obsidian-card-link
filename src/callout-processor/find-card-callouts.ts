export interface CardCallout {
  calloutEl: HTMLElement;

  /**
   * The target of the link, without any alias. May include a subpath
   */
  link: string;
}

/**
 * Finds the `cardlink` callouts that have a link to a note in their title
 */
export function findCardCallouts(el: HTMLElement): CardCallout[] {
  const callouts = el.querySelectorAll<HTMLElement>(
    '.callout[data-callout="cardlink"]',
  );

  return Array.from(callouts).flatMap((calloutEl) => {
    const link = calloutEl
      .querySelector(":scope > .callout-title a.internal-link")
      ?.getAttribute("data-href");

    return link ? [{ calloutEl, link }] : [];
  });
}
