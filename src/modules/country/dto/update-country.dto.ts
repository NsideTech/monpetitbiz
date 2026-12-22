import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { COUNTRY_STATUSES, CountryStatus } from '../country.types';
import { IsIanaTimeZone, LOCALE_PATTERN, SUPPORTED_CURRENCIES } from './country-validators';

export class UpdateCountryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsIn(SUPPORTED_CURRENCIES, { message: 'currency must be an ISO 4217 currency code' })
  currency?: string;

  @IsOptional()
  @IsIanaTimeZone()
  timezone?: string;

  @IsOptional()
  @Matches(LOCALE_PATTERN, { message: 'locale must look like fr-CI' })
  locale?: string;

  @IsOptional()
  @IsIn(COUNTRY_STATUSES)
  status?: CountryStatus;

  @IsString()
  @Length(1, 100)
  updatedBy: string;
}
