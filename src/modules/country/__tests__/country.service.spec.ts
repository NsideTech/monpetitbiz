import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CountryService } from '../country.service';
import { Country } from '../entities/country.entity';
import { CountryWaitlistEntry } from '../entities/country-waitlist-entry.entity';

const ivoryCoast = (overrides: Partial<Country> = {}): Country =>
  ({
    code: 'CI',
    name: "Côte d'Ivoire",
    status: 'live',
    currency: 'XOF',
    timezone: 'Africa/Abidjan',
    locale: 'fr-CI',
    launchedAt: new Date('2026-12-22'),
    updatedBy: null,
    ...overrides,
  }) as Country;

describe('CountryService', () => {
  let service: CountryService;
  const countryRepository = { findOne: jest.fn(), find: jest.fn() };
  const waitlistRepository = { upsert: jest.fn(), delete: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CountryService,
        { provide: getRepositoryToken(Country), useValue: countryRepository },
        { provide: getRepositoryToken(CountryWaitlistEntry), useValue: waitlistRepository },
      ],
    }).compile();
    service = module.get(CountryService);
  });

  describe('getSignupAvailability', () => {
    it('returns live with the country config when the country is live', async () => {
      const country = ivoryCoast();
      countryRepository.findOne.mockResolvedValue(country);

      await expect(service.getSignupAvailability('CI')).resolves.toEqual({ status: 'live', country });
    });

    it('treats an unconfigured country as waitlist with its French display name', async () => {
      countryRepository.findOne.mockResolvedValue(null);

      await expect(service.getSignupAvailability('SN')).resolves.toEqual({
        status: 'waitlist',
        countryCode: 'SN',
        countryName: 'Sénégal',
      });
    });

    it('treats an unknown phone country as waitlist without a name', async () => {
      await expect(service.getSignupAvailability(null)).resolves.toEqual({
        status: 'waitlist',
        countryCode: null,
        countryName: null,
      });
      expect(countryRepository.findOne).not.toHaveBeenCalled();
    });

    it('reports a paused country with its configured name', async () => {
      countryRepository.findOne.mockResolvedValue(ivoryCoast({ status: 'paused' }));

      await expect(service.getSignupAvailability('CI')).resolves.toEqual({
        status: 'paused',
        countryCode: 'CI',
        countryName: "Côte d'Ivoire",
      });
    });
  });

  describe('getLiveCountryOrThrow', () => {
    it('returns the live country', async () => {
      const country = ivoryCoast();
      countryRepository.findOne.mockResolvedValue(country);

      await expect(service.getLiveCountryOrThrow('ci')).resolves.toBe(country);
      expect(countryRepository.findOne).toHaveBeenCalledWith({ where: { code: 'CI' } });
    });

    it('throws COUNTRY_NOT_OPEN for a country that is not live', async () => {
      countryRepository.findOne.mockResolvedValue(null);

      await expect(service.getLiveCountryOrThrow('SN')).rejects.toThrow(ForbiddenException);
      await expect(service.getLiveCountryOrThrow('SN')).rejects.toThrow('COUNTRY_NOT_OPEN');
    });
  });

  it('lists live countries ordered by name', async () => {
    countryRepository.find.mockResolvedValue([ivoryCoast()]);

    await service.listLiveCountries();

    expect(countryRepository.find).toHaveBeenCalledWith({ where: { status: 'live' }, order: { name: 'ASC' } });
  });

  describe('waitlist', () => {
    it('adds a phone number idempotently, keyed on the phone number', async () => {
      waitlistRepository.upsert.mockResolvedValue(undefined);

      await service.addToWaitlist('+221771234567', 'SN');
      await service.addToWaitlist('+221771234567', 'SN');

      expect(waitlistRepository.upsert).toHaveBeenCalledWith(
        { phoneNumber: '+221771234567', countryCode: 'SN' },
        { conflictPaths: ['phoneNumber'], skipUpdateIfNoValuesChanged: true },
      );
    });

    it('returns false when there was nothing to remove', async () => {
      waitlistRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.removeFromWaitlist('+221771234567')).resolves.toBe(false);
    });

    it('returns true when the number was removed', async () => {
      waitlistRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.removeFromWaitlist('+221771234567')).resolves.toBe(true);
      expect(waitlistRepository.delete).toHaveBeenCalledWith({ phoneNumber: '+221771234567' });
    });
  });

  describe('getDisplayName', () => {
    it('returns the French region name', () => {
      expect(service.getDisplayName('BF')).toBe('Burkina Faso');
    });

    it('returns null for a missing code', () => {
      expect(service.getDisplayName(null)).toBeNull();
    });
  });
});
