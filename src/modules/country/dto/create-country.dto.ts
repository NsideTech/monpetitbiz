import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { COUNTRY_STATUSES, CountryStatus } from '../country.types';
import { IsIanaTimeZone, LOCALE_PATTERN, SUPPORTED_COUNTRY_CODES, SUPPORTED_CURRENCIES } from './country-validators';

export class CreateCountryDto {
  @IsIn(SUPPORTED_COUNTRY_CODES, { message: 'code must be a supported ISO 3166-1 alpha-2 country code' })
  code: string;

  @IsString()
  @Length(1, 100)
  name: string;

  @IsIn(SUPPORTED_CURRENCIES, { message: 'currency must be an ISO 4217 currency code' })
  currency: string;

  @IsIanaTimeZone()
  timezone: string;

  @Matches(LOCALE_PATTERN, { message: 'locale must look like fr-CI' })
  locale: string;

  @IsOptional()
  @IsIn(COUNTRY_STATUSES)
  status?: CountryStatus;

  @IsString()
  @Length(1, 100)
  updatedBy: string;
}
