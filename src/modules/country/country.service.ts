import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Country } from './entities/country.entity';
import { CountryWaitlistEntry } from './entities/country-waitlist-entry.entity';
import { COUNTRY_NOT_OPEN, SignupAvailability } from './country.types';

const regionNames = new Intl.DisplayNames(['fr'], { type: 'region' });

@Injectable()
export class CountryService {
  constructor(
    @InjectRepository(Country)
    private readonly countryRepository: Repository<Country>,
    @InjectRepository(CountryWaitlistEntry)
    private readonly waitlistRepository: Repository<CountryWaitlistEntry>,
  ) {}

  async getSignupAvailability(countryCode: string | null): Promise<SignupAvailability> {
    if (!countryCode) {
      return { status: 'waitlist', countryCode: null, countryName: null };
    }

    const code = countryCode.toUpperCase();
    const country = await this.countryRepository.findOne({ where: { code } });

    if (country?.status === 'live') {
      return { status: 'live', country };
    }

    return {
      status: country?.status === 'paused' ? 'paused' : 'waitlist',
      countryCode: code,
      countryName: country?.name ?? this.getDisplayName(code),
    };
  }

  async listLiveCountries(): Promise<Country[]> {
    return this.countryRepository.find({ where: { status: 'live' }, order: { name: 'ASC' } });
  }

  async getLiveCountryOrThrow(code: string): Promise<Country> {
    const country = await this.countryRepository.findOne({ where: { code: code.toUpperCase() } });
    if (country?.status !== 'live') {
      throw new ForbiddenException(COUNTRY_NOT_OPEN);
    }
    return country;
  }

  async addToWaitlist(phoneNumber: string, countryCode: string | null): Promise<void> {
    await this.waitlistRepository.upsert(
      { phoneNumber, countryCode },
      { conflictPaths: ['phoneNumber'], skipUpdateIfNoValuesChanged: true },
    );
  }

  async removeFromWaitlist(phoneNumber: string): Promise<boolean> {
    const result = await this.waitlistRepository.delete({ phoneNumber });
    return (result.affected ?? 0) > 0;
  }

  /** French name of an ISO region code, from the runtime's CLDR data (not from the countries table). */
  getDisplayName(code: string | null): string | null {
    if (!code) {
      return null;
    }
    try {
      const name = regionNames.of(code.toUpperCase());
      return name && name !== code.toUpperCase() ? name : null;
    } catch {
      return null;
    }
  }
}
