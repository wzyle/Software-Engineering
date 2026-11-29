/**
 * Removes Vietnamese diacritics one character at a time, so that positions in the result are the
 * positions in the (NFC, lower-case) input.
 */
export function plainText(text: string): string {
  return Array.from(text, (char) =>
    char === "đ" ? "d" : char === "²" ? "2" : (char.normalize("NFD")[0] ?? char),
  ).join("");
}
