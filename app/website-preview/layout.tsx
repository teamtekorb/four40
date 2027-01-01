import "../(site)/site.css";
import { siteFonts } from "@/components/site/fonts";

export const metadata = { title: "Website preview", robots: { index: false } };

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return <div className={siteFonts}>{children}</div>;
}
