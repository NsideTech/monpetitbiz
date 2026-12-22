import { Country } from './entities/country.entity';

export const COUNTRY_STATUSES = ['waitlist', 'live', 'paused'] as const;
export type CountryStatus = (typeof COUNTRY_STATUSES)[number];

/** Languages the WhatsApp command parser understands; a country cannot go live outside them. */
export const SUPPORTED_BOT_LANGUAGES = ['fr'] as const;

export const COUNTRY_NOT_OPEN = 'COUNTRY_NOT_OPEN';

export type SignupAvailability =
  | { status: 'live'; country: Country }
  | { status: 'waitlist' | 'paused'; countryCode: string | null; countryName: string | null };

/** The waitlist opt-out keyword, tolerant of case, spaces and trailing punctuation ("Retirer."). */
export function isWaitlistOptOutMessage(message: string): boolean {
  return message.toLowerCase().replace(/[\s.!?]+$/g, '').trim() === 'retirer';
}
