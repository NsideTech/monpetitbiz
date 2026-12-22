import { ConfigService } from '@nestjs/config';
import { ConfigurationValidatorService } from '../configuration-validator.service';
import { TwilioConfigService } from '../twilio.config';

describe('ConfigurationValidatorService — DEFAULT_PHONE_REGION', () => {
  const buildValidator = (env: Record<string, string | undefined>) => {
    const configService = { get: jest.fn((key: string) => env[key]) } as unknown as ConfigService;
    const twilioConfigService = {
      validateConfig: jest.fn().mockReturnValue({ isValid: true, errors: [], warnings: [] }),
    } as unknown as TwilioConfigService;
    return new ConfigurationValidatorService(configService, twilioConfigService);
  };

  const applicationResult = async (env: Record<string, string | undefined>) => {
    const validation = await buildValidator(env).validateAllConfigurations();
    return validation.results.find(result => result.service === 'Application')!;
  };

  it('accepts a missing DEFAULT_PHONE_REGION (falls back to CI)', async () => {
    expect((await applicationResult({})).errors).toEqual([]);
  });

  it('accepts a supported region', async () => {
    expect((await applicationResult({ DEFAULT_PHONE_REGION: 'SN' })).errors).toEqual([]);
  });

  it('rejects an unsupported region', async () => {
    expect((await applicationResult({ DEFAULT_PHONE_REGION: 'XX' })).errors).toContain(
      'DEFAULT_PHONE_REGION must be a supported ISO 3166-1 alpha-2 country code',
    );
  });
});
