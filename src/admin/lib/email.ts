/** What is wrong with it, or null. Empty is fine: the quote then leaves it out. */
export function emailProblem(text: string): string | null {
  const address = text.trim();
  if (!address || /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(address)) return null;
  return 'Dit e-mailadres klopt niet. Schrijf het als naam@voorbeeld.nl.';
}
