/**
 * StarPage.js — FRONTEND VIEW (Options API: Bookmarked / Notifications Tab)
 * -----------------------------------------------------------------------------
 * CURRENT: Placeholder page rendered on the Bottom-nav "Star" tab.
 * WHAT TO CHANGE: Read starred/saved items from `window.TTMS.services.storage`
 *                 (or clash/announcement alerts if used for notifications) and render cards.
 */
window.TTMS.pages.shared.StarPage = {
  name: "StarPage",
  // TEMPLATE — HTML OUTPUT: Placeholder heading and message
  template: `
    <section>
      <h2>Star Page</h2>
      <p>Starred / bookmarked items page (placeholder text).</p>
    </section>
  `
};
