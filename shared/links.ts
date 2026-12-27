/** Links that open a chat or a mail with everything already written. */

const ARUBA = "297";

/** Digits with a country code. Seven digits alone are a local Aruban number. */
export function internationalPhone(phone: string | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (digits.length === 7) return ARUBA + digits;
  return digits.length >= 10 ? digits : "";
}

/** Without a usable phone number WhatsApp lets the sender choose the chat. */
export function whatsappLink(phone: string | undefined, text: string): string {
  return `https://wa.me/${internationalPhone(phone)}?text=${encodeURIComponent(text)}`;
}

export function mailLink(email: string | undefined, subject: string, body: string): string {
  const to = encodeURIComponent(email ?? "").replace("%40", "@");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Where the browser goes after Google when it was the app for phones that sent it there. */
export const APP_RETURN_PATH = "/app/return";
/** The page of the app that signs the person in: src/app/signed-in.tsx. */
export const APP_RETURN_URL = "shoco://signed-in";
