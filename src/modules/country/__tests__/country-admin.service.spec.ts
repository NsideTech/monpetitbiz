import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CountryAdminService } from '../country-admin.service';
import { CountryService } from '../country.service';
import { CreateCountryDto } from '../dto/create-country.dto';
import { Country } from '../entities/country.entity';
import { CountryWaitlistEntry } from '../entities/country-waitlist-entry.entity';

const country = (overrides: Partial<Country> = {}): Country =>
  ({
    code: 'CI',
    name: "Côte d'Ivoire",
    status: 'live',
    currency: 'XOF',
    timezone: 'Africa/Abidjan',
    locale: 'fr-CI',
    launchedAt: new Date('2026-12-22T00:00:00Z'),
    updatedBy: 'migration',
    updatedAt: new Date('2026-12-22T00:00:00Z'),
    ...overrides,
  }) as Country;

describe('CountryAdminService', () => {
  let service: CountryAdminService;
  const countryRepository = { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), create: jest.fn() };
  const waitlistCountQuery = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };
  const waitlistRepository = { createQueryBuilder: jest.fn(() => waitlistCountQuery) };

  beforeEach(async () => {
    jest.clearAllMocks();
    countryRepository.save.mockImplementation(async (entity: Country) => entity);
    countryRepository.create.mockImplementation((entity: Partial<Country>) => entity);
    const module = await Test.createTestingModule({
      providers: [
        CountryAdminService,
        CountryService,
        { provide: getRepositoryToken(Country), useValue: countryRepository },
        { provide: getRepositoryToken(CountryWaitlistEntry), useValue: waitlistRepository },
      ],
    }).compile();
    service = module.get(CountryAdminService);
  });

  describe('list', () => {
    it('merges configured countries with waitlist-only countries, most demanded first', async () => {
      countryRepository.find.mockResolvedValue([country()]);
      waitlistCountQuery.getRawMany.mockResolvedValue([
        { countryCode: 'SN', count: '12' },
        { countryCode: 'CI', count: '0' },
      ]);

      const views = await service.list();

      expect(views.map(view => view.code)).toEqual(['SN', 'CI']);
      expect(views[0]).toEqual(
        expect.objectContaining({ code: 'SN', name: 'Sénégal', status: 'waitlist', configured: false, waitlistCount: 12, currency: null }),
      );
      expect(views[1]).toEqual(expect.objectContaining({ code: 'CI', configured: true, waitlistCount: 0, currency: 'XOF' }));
    });
  });

  describe('create', () => {
    it('rejects an existing code', async () => {
      countryRepository.findOne.mockResolvedValue(country());

      await expect(
        service.create({ code: 'CI', name: 'x', currency: 'XOF', timezone: 'Africa/Abidjan', locale: 'fr-CI', updatedBy: 'admin' }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates a waitlist country by default', async () => {
      countryRepository.findOne.mockResolvedValue(null);

      const created = await service.create({
        code: 'SN', name: 'Sénégal', currency: 'XOF', timezone: 'Africa/Dakar', locale: 'fr-SN', updatedBy: 'admin',
      });

      expect(created).toEqual(expect.objectContaining({ code: 'SN', status: 'waitlist', launchedAt: null, updatedBy: 'admin' }));
    });
  });

  describe('update', () => {
    it('throws COUNTRY_NOT_FOUND for an unknown code', async () => {
      countryRepository.findOne.mockResolvedValue(null);

      await expect(service.update('SN', { status: 'live', updatedBy: 'admin' })).rejects.toThrow(NotFoundException);
    });

    it('refuses to open a country whose locale the bot does not speak', async () => {
      countryRepository.findOne.mockResolvedValue(country({ code: 'SN', status: 'waitlist', launchedAt: null, locale: 'fr-SN' }));

      await expect(service.update('SN', { status: 'live', locale: 'en-SN', updatedBy: 'admin' })).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(countryRepository.save).not.toHaveBeenCalled();
    });

    it('sets launchedAt the first time a country goes live', async () => {
      countryRepository.findOne.mockResolvedValue(country({ code: 'SN', status: 'waitlist', launchedAt: null, locale: 'fr-SN' }));

      const updated = await service.update('SN', { status: 'live', updatedBy: 'admin' });

      expect(updated.status).toBe('live');
      expect(updated.launchedAt).toBeInstanceOf(Date);
      expect(updated.updatedBy).toBe('admin');
    });

    it('keeps the original launchedAt when a paused country is reopened', async () => {
      const launchedAt = new Date('2026-01-01T00:00:00Z');
      countryRepository.findOne.mockResolvedValue(country({ status: 'paused', launchedAt }));

      const updated = await service.update('CI', { status: 'live', updatedBy: 'admin' });

      expect(updated.launchedAt).toBe(launchedAt);
    });
  });
});

describe('CreateCountryDto validation', () => {
  const valid = { code: 'SN', name: 'Sénégal', currency: 'XOF', timezone: 'Africa/Dakar', locale: 'fr-SN', updatedBy: 'admin' };
  const errorsFor = async (overrides: Record<string, unknown>) =>
    (await validate(plainToInstance(CreateCountryDto, { ...valid, ...overrides }))).map(error => error.property);

  it('accepts a valid payload', async () => {
    expect(await errorsFor({})).toEqual([]);
  });

  it('rejects an unknown currency', async () => {
    expect(await errorsFor({ currency: 'ABC' })).toContain('currency');
  });

  it('rejects an unknown time zone', async () => {
    expect(await errorsFor({ timezone: 'Africa/Atlantis' })).toContain('timezone');
  });

  it('rejects an unsupported country code', async () => {
    expect(await errorsFor({ code: 'XX' })).toContain('code');
  });

  it('rejects a malformed locale', async () => {
    expect(await errorsFor({ locale: 'french' })).toContain('locale');
  });

  it('requires updatedBy', async () => {
    expect(await errorsFor({ updatedBy: undefined })).toContain('updatedBy');
  });
});
