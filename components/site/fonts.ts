import { Inter, Sofia_Sans_Condensed } from "next/font/google";

const head = Sofia_Sans_Condensed({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-head", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
export const siteFonts = `${head.variable} ${body.variable} site`;
