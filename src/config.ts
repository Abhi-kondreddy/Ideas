// Emails allowed to download a full backup of every account.
// The server enforces this too (OWNER_EMAILS env var / admin-export function);
// this list only controls whether the button is shown.
export const OWNER_EMAILS = ["kondreddyabhiteja93@gmail.com"];

export function isOwner(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_EMAILS.map((e) => e.toLowerCase()).includes(email.toLowerCase());
}
