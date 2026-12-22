import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Country } from './entities/country.entity';
import { CountryWaitlistEntry } from './entities/country-waitlist-entry.entity';
import { CountryService } from './country.service';
import { CountryAdminService } from './country-admin.service';
import { CountryAdminController } from './country-admin.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Country, CountryWaitlistEntry])],
  controllers: [CountryAdminController],
  providers: [CountryService, CountryAdminService],
  exports: [CountryService],
})
export class CountryModule {}
