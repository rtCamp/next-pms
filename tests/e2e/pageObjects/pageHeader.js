/**
 * The page's own header: the breadcrumbs and the page actions.
 *
 * frappe-ui's DesktopShell puts every page inside a <main> landmark, and a
 * <header> inside <main> has no banner role, so `getByRole("banner")` no
 * longer finds it. Each page renders one header there.
 */
export const pageHeader = (page) =>
  page.getByRole("main").locator("header").first();
