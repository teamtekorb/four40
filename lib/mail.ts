import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export function mailConfigured() {
  return Boolean(process.env.MAIL_USER && process.env.MAIL_PASS);
}

let transporter: Transporter | null = null;
function getTransport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
    });
  }
  return transporter;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string | null;
}) {
  const from = `"${process.env.MAIL_FROM_NAME || "Four40 Healthcare"}" <${process.env.MAIL_USER}>`;
  const info = await getTransport().sendMail({
    from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    ...(opts.inReplyTo ? { inReplyTo: opts.inReplyTo, references: [opts.inReplyTo] } : {}),
  });
  return { messageId: info.messageId as string };
}
