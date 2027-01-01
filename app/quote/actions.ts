"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { receiveQuoteForm } from "@/lib/inbound";
import { clientIp } from "@/lib/web";

export async function submitQuote(fd: FormData) {
  const error = await receiveQuoteForm(fd, clientIp(await headers()), "Quote page");
  redirect(error ? `/quote?error=${encodeURIComponent(error)}` : "/quote?sent=1");
}
