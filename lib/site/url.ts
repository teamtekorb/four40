/** Public address of the website. Set SITE_URL once it has its own domain. */
export const siteUrl = () => (process.env.SITE_URL || process.env.APP_URL || "https://four40.vercel.app").trim().replace(/\/+$/, "");
