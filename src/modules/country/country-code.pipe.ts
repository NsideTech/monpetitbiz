import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class CountryCodePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const code = (value ?? '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) {
      throw new BadRequestException('INVALID_COUNTRY_CODE');
    }
    return code;
  }
}
