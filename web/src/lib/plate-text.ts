export function normalizePlate(text: string) {
  // Keep the characters the user entered; a substitution can identify another vehicle.
  return text
    .toUpperCase()
    .trim()
    .replace(/[\s-]+/g, "");
}
export function isPlate(text: string) {
  return /^[A-Z]{1,2}\d{1,4}[A-Z]{1,3}$/.test(normalizePlate(text));
}
