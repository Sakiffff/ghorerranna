// Strips invisible / zero-width characters that frequently sneak in from
// mobile keyboards, password managers, and copy-paste. These cause
// "correct email/password but cannot log in" reports from real users.
//
// Removed characters:
//   U+00A0  non-breaking space (often from password managers / web copy)
//   U+200B  zero-width space
//   U+200C  zero-width non-joiner
//   U+200D  zero-width joiner
//   U+FEFF  zero-width no-break space (BOM)
const INVISIBLE = /[\u00A0\u200B\u200C\u200D\uFEFF]/g;

export function sanitizeEmail(input: string): string {
  return (input ?? "").replace(INVISIBLE, "").trim().toLowerCase();
}

// Trim only edge whitespace and strip invisible chars. Real spaces inside a
// password are preserved (some users legitimately have them).
export function sanitizePassword(input: string): string {
  return (input ?? "").replace(INVISIBLE, "").replace(/^\s+|\s+$/g, "");
}
