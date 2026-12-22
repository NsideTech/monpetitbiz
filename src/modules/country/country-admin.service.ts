import { ConflictException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Country } from './entities/country.entity';
import { CountryWaitlistEntry } from './entities/country-waitlist-entry.entity';
import { CountryService } from './country.service';
import { CountryStatus, SUPPORTED_BOT_LANGUAGES } from './country.types';
import { CreateCountryDto } from './dto/create-country.dto';
import { UpdateCountryDto } from './dto/update-country.dto';

export interface CountryAdminView {
  code: string;
  name: string;
  status: CountryStatus;
  currency: string | null;
  timezone: string | null;
  locale: string | null;
  configured: boolean;
  waitlistCount: number;
  launchedAt: Date | null;
  updatedBy: string | null;
  updatedAt: Date | null;
}

@Injectable()
export class CountryAdminService {
  private readonly logger = new Logger(CountryAdminService.name);

  constructor(
    @InjectRepository(Country)
    private readonly countryRepository: Repository<Country>,
    @InjectRepository(CountryWaitlistEntry)
    private readonly waitlistRepository: Repository<CountryWaitlistEntry>,
    private readonly countryService: CountryService,
  ) {}

  async list(): Promise<CountryAdminView[]> {
    const [countries, waitlistCounts] = await Promise.all([
      this.countryRepository.find(),
      this.countWaitlistByCountry(),
    ]);

    const views = new Map<string, CountryAdminView>();
    for (const country of countries) {
      views.set(country.code, {
        code: country.code,
        name: country.name,
        status: country.status,
        currency: country.currency,
        timezone: country.timezone,
        locale: country.locale,
        configured: true,
        waitlistCount: waitlistCounts.get(country.code) ?? 0,
        launchedAt: country.launchedAt,
        updatedBy: country.updatedBy,
        updatedAt: country.updatedAt,
      });
    }
    for (const [code, count] of waitlistCounts) {
      if (!views.has(code)) {
        views.set(code, {
          code,
          name: this.countryService.getDisplayName(code) ?? code,
          status: 'waitlist',
          currency: null,
          timezone: null,
          locale: null,
          configured: false,
          waitlistCount: count,
          launchedAt: null,
          updatedBy: null,
          updatedAt: null,
        });
      }
    }

    return [...views.values()].sort(
      (a, b) => b.waitlistCount - a.waitlistCount || a.name.localeCompare(b.name, 'fr'),
    );
  }

  async create(dto: CreateCountryDto): Promise<Country> {
    const code = dto.code.toUpperCase();
    if (await this.countryRepository.findOne({ where: { code } })) {
      throw new ConflictException('COUNTRY_ALREADY_EXISTS');
    }

    const status = dto.status ?? 'waitlist';
    this.assertCanGoLive(status, dto.locale);

    const country = this.countryRepository.create({
      code,
      name: dto.name,
      status,
      currency: dto.currency,
      timezone: dto.timezone,
      locale: dto.locale,
      launchedAt: status === 'live' ? new Date() : null,
      updatedBy: dto.updatedBy,
    });
    const saved = await this.countryRepository.save(country);
    this.logStatusChange(code, null, status, dto.updatedBy);
    return saved;
  }

  async update(code: string, dto: UpdateCountryDto): Promise<Country> {
    const country = await this.countryRepository.findOne({ where: { code: code.toUpperCase() } });
    if (!country) {
      throw new NotFoundException('COUNTRY_NOT_FOUND');
    }

    const previousStatus = country.status;
    const nextStatus = dto.status ?? country.status;
    this.assertCanGoLive(nextStatus, dto.locale ?? country.locale);

    country.name = dto.name ?? country.name;
    country.currency = dto.currency ?? country.currency;
    country.timezone = dto.timezone ?? country.timezone;
    country.locale = dto.locale ?? country.locale;
    country.status = nextStatus;
    country.updatedBy = dto.updatedBy;
    if (nextStatus === 'live' && !country.launchedAt) {
      country.launchedAt = new Date();
    }

    const saved = await this.countryRepository.save(country);
    if (previousStatus !== nextStatus) {
      this.logStatusChange(country.code, previousStatus, nextStatus, dto.updatedBy);
    }
    return saved;
  }

  private assertCanGoLive(status: CountryStatus, locale: string): void {
    const language = locale.split('-')[0];
    if (status === 'live' && !(SUPPORTED_BOT_LANGUAGES as readonly string[]).includes(language)) {
      throw new UnprocessableEntityException('UNSUPPORTED_BOT_LANGUAGE');
    }
  }

  private async countWaitlistByCountry(): Promise<Map<string, number>> {
    const rows: Array<{ countryCode: string; count: string }> = await this.waitlistRepository
      .createQueryBuilder('entry')
      .select('entry.country_code', 'countryCode')
      .addSelect('COUNT(*)', 'count')
      .where('entry.country_code IS NOT NULL')
      .groupBy('entry.country_code')
      .getRawMany();
    return new Map(rows.map(row => [row.countryCode, Number(row.count)]));
  }

  private logStatusChange(code: string, from: CountryStatus | null, to: CountryStatus, updatedBy: string): void {
    this.logger.log(JSON.stringify({ event: 'country.status_changed', code, from, to, updatedBy }));
  }
}
