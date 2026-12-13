"use client";
import { useState, useTransition } from "react";

export function OneOffEmail({ to, firstName, send, draft, aiReady, open }: {
  to: string; firstName: string; aiReady: boolean; open: boolean;
  send: (fd: FormData) => Promise<void>;
  draft: () => Promise<{ subject: string; body: string; error?: string }>;
}) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  return (
    <details open={open}>
      <summary className="cursor-pointer font-semibold">Write an email</summary>
      <form action={send} className="mt-3 space-y-2">
        {aiReady && (
          <button type="button" className="btn-secondary w-full" disabled={pending}
            onClick={() => start(async () => {
              const d = await draft();
              if (d.error) setNote(d.error);
              else { setSubject(d.subject); setBody(d.body); setNote("Draft ready. Check anything marked [ADD: …] before sending."); }
            })}>
            {pending ? "Writing…" : "Draft a reply with AI"}
          </button>
        )}
        {note && <p className="text-xs text-slate-600">{note}</p>}
        <input name="subject" required className="input" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <textarea name="body" required rows={8} className="input" placeholder={`Hi ${firstName},`} value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn-primary">Send to {to}</button>
      </form>
    </details>
  );
}
