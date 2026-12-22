import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ServiceTokenGuard } from '../auth/guards/service-token.guard';
import { CountryAdminService } from './country-admin.service';
import { CreateCountryDto } from './dto/create-country.dto';
import { UpdateCountryDto } from './dto/update-country.dto';
import { CountryCodePipe } from './country-code.pipe';

@Controller('admin/countries')
@UseGuards(ServiceTokenGuard)
export class CountryAdminController {
  constructor(private readonly countryAdminService: CountryAdminService) {}

  @Get()
  async list() {
    return this.countryAdminService.list();
  }

  @Post()
  async create(@Body() dto: CreateCountryDto) {
    return this.countryAdminService.create(dto);
  }

  @Patch(':code')
  async update(@Param('code', CountryCodePipe) code: string, @Body() dto: UpdateCountryDto) {
    return this.countryAdminService.update(code, dto);
  }
}
