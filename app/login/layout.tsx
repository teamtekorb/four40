import "../globals.css";
import { crmMetadata, crmViewport } from "@/lib/crmMeta";

export const metadata = crmMetadata;
export const viewport = crmViewport;

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
