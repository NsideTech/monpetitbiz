import { BadRequestException } from '@nestjs/common';
import { CountryAdminController } from '../country-admin.controller';
import { CountryAdminService } from '../country-admin.service';
import { CountryCodePipe } from '../country-code.pipe';

describe('CountryCodePipe', () => {
  const pipe = new CountryCodePipe();

  it('uppercases a valid code', () => {
    expect(pipe.transform('sn')).toBe('SN');
  });

  it.each(['S', 'SEN', '1N', ''])('rejects %p', value => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });
});

describe('CountryAdminController', () => {
  const service = { list: jest.fn(), create: jest.fn(), update: jest.fn() };
  const controller = new CountryAdminController(service as unknown as CountryAdminService);

  it('delegates list, create and update to the service', async () => {
    service.list.mockResolvedValue([]);
    service.create.mockResolvedValue({ code: 'SN' });
    service.update.mockResolvedValue({ code: 'SN', status: 'live' });
    const dto = { code: 'SN', name: 'Sénégal', currency: 'XOF', timezone: 'Africa/Dakar', locale: 'fr-SN', updatedBy: 'admin' };

    await expect(controller.list()).resolves.toEqual([]);
    await expect(controller.create(dto)).resolves.toEqual({ code: 'SN' });
    await expect(controller.update('SN', { status: 'live', updatedBy: 'admin' })).resolves.toEqual({ code: 'SN', status: 'live' });
    expect(service.update).toHaveBeenCalledWith('SN', { status: 'live', updatedBy: 'admin' });
  });
});
