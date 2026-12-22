import { CountryCode, parsePhoneNumberFromString } from 'libphonenumber-js';

export class InvalidPhoneNumberError extends Error {
  constructor(input: string) {
    super(`Invalid phone number: "${input}"`);
    this.name = 'InvalidPhoneNumberError';
  }
}

const SEPARATORS = /[\s\-.()]/g;
const LEGACY_INTERNATIONAL_MIN_DIGITS = 11;

/**
 * Returns the number in E.164 form.
 *
 * Input that already carries an international prefix (+ or 00) is kept as-is rather than
 * re-validated: accounts were created before strict validation existed, and rejecting their
 * stored numbers now would lock those users out.
 */
export function normalizePhoneNumber(raw: string, defaultRegion: string): string {
  const compact = raw.replace(/^whatsapp:/i, '').replace(SEPARATORS, '');

  if (compact.startsWith('+')) {
    return toInternational(compact.slice(1), raw);
  }
  if (compact.startsWith('00')) {
    return toInternational(compact.slice(2), raw);
  }

  const parsed = parsePhoneNumberFromString(compact, defaultRegion as CountryCode);
  if (parsed?.isPossible()) {
    return parsed.number;
  }
  // Legacy clients sent international numbers without "+"; no national number is that long.
  if (/^\d+$/.test(compact) && compact.length >= LEGACY_INTERNATIONAL_MIN_DIGITS) {
    return `+${compact}`;
  }
  throw new InvalidPhoneNumberError(raw);
}

export function regionOfPhoneNumber(e164: string): string | null {
  return parsePhoneNumberFromString(e164)?.country ?? null;
}

function toInternational(digitsPart: string, raw: string): string {
  if (!/^\d+$/.test(digitsPart)) {
    throw new InvalidPhoneNumberError(raw);
  }
  return `+${digitsPart}`;
}
