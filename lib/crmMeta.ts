import type { Metadata, Viewport } from "next";

// Shared by the CRM screens and the login page. The public website sets its own.
export const crmMetadata: Metadata = {
  title: "Four40 Export CRM",
  description: "Export leads, outreach and orders for Four40 Healthcare",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Four40 CRM", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  robots: { index: false },
};

export const crmViewport: Viewport = {
  themeColor: "#0f6f66",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
