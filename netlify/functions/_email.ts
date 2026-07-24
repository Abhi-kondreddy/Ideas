import nodemailer from "nodemailer";

// Email delivery with two options:
//  1. SMTP (e.g. your own Gmail) when SMTP_HOST/SMTP_USER/SMTP_PASS are set.
//  2. Resend (RESEND_API_KEY) as a fallback.
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const SUBJECT = "Reset your Creator OS password";

function resetHtml(link: string): string {
  return `
  <div style="font-family:Inter,system-ui,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0a0b12">
    <h2 style="margin:0 0 8px">Reset your Creator OS password</h2>
    <p style="margin:0 0 16px;color:#4b5563">We received a request to reset your password. This link expires in 1 hour.</p>
    <p style="margin:0 0 24px">
      <a href="${link}" style="display:inline-block;background:linear-gradient(90deg,#d946ef,#8b5cf6,#22d3ee);color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:12px">Choose a new password</a>
    </p>
    <p style="margin:0 0 8px;color:#6b7280;font-size:13px">Or paste this link into your browser:</p>
    <p style="margin:0 0 16px;word-break:break-all;color:#2563eb;font-size:13px">${link}</p>
    <p style="margin:0;color:#9ca3af;font-size:12px">If you didn't request this, you can safely ignore this email.</p>
  </div>`;
}

async function sendViaSmtp(to: string, html: string): Promise<void> {
  const host = process.env.SMTP_HOST as string;
  const user = process.env.SMTP_USER as string;
  const pass = process.env.SMTP_PASS as string;
  const port = Number(process.env.SMTP_PORT) || 465;
  const from = process.env.SMTP_FROM || `Creator OS <${user}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 = implicit TLS, 587 = STARTTLS
    auth: { user, pass },
  });

  await transporter.sendMail({ from, to, subject: SUBJECT, html });
}

async function sendViaResend(to: string, html: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY as string;
  const from = process.env.RESEND_FROM || "Creator OS <onboarding@resend.dev>";
  const res = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ from, to: [to], subject: SUBJECT, html }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Email send failed (${res.status}): ${detail}`);
  }
}

export async function sendResetEmail(to: string, link: string): Promise<void> {
  const html = resetHtml(link);
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    await sendViaSmtp(to, html);
    return;
  }
  if (process.env.RESEND_API_KEY) {
    await sendViaResend(to, html);
    return;
  }
  throw new Error("No email provider configured (set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY)");
}
