import "./site.css";
import { siteFonts } from "@/components/site/fonts";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <div className={siteFonts}>{children}</div>;
}
