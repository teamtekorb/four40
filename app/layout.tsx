// Each area loads its own styles: globals.css for the CRM, site.css for the public website.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
