import { ValidationOptions, registerDecorator } from 'class-validator';
import { getCountries } from 'libphonenumber-js';

export const SUPPORTED_COUNTRY_CODES: readonly string[] = getCountries();
// The project's TS lib predates ES2022 Intl typings; the runtime (Node >= 18) provides the method.
const intlWithSupportedValues = Intl as unknown as { supportedValuesOf(key: 'currency'): string[] };
export const SUPPORTED_CURRENCIES: readonly string[] = intlWithSupportedValues.supportedValuesOf('currency');
export const LOCALE_PATTERN = /^[a-z]{2}-[A-Z]{2}$/;

/** Accepts IANA aliases too (e.g. Africa/Dakar), which some ICU builds omit from supportedValuesOf. */
export function IsIanaTimeZone(validationOptions?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isIanaTimeZone',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: { message: `${propertyName.toString()} must be a valid IANA time zone`, ...validationOptions },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || value.length === 0) {
            return false;
          }
          try {
            new Intl.DateTimeFormat('en', { timeZone: value });
            return true;
          } catch {
            return false;
          }
        },
      },
    });
  };
}
