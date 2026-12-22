import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';

import { AuthService, BusinessCreationRequest } from '../auth.service';
import { User, UserRole } from '../entities/user.entity';
import { Business } from '../entities/business.entity';
import { OtpSession } from '../entities/otp-session.entity';
import { PhoneValidationService } from '../services/phone-validation.service';
import { CountryService } from '../../country/country.service';
import { Country } from '../../country/entities/country.entity';

describe('AuthService - Business Creation', () => {
  let service: AuthService;
  let userRepository: Repository<User>;
  let businessRepository: Repository<Business>;
  let otpSessionRepository: Repository<OtpSession>;
  let phoneValidationService: PhoneValidationService;
  let jwtService: JwtService;
  let countryService: jest.Mocked<CountryService>;

  const mockUser = {
    id: 'user-id',
    phoneNumber: '+226701234567',
    employeeName: 'John Doe',
    businessId: 'business-id',
    role: UserRole.OWNER,
    language: 'fr',
    isActive: true,
    joinedAt: new Date(),
    createdAt: new Date(),
    business: {
      id: 'business-id',
      name: 'Test Business',
      businessCode: 'ABC123',
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      ownerName: 'John Doe',
      country: 'SN',
      createdAt: new Date(),
    },
  };

  const mockBusiness = {
    id: 'business-id',
    name: 'Test Business',
    businessCode: 'ABC123',
    currency: 'XOF',
    timezone: 'Africa/Dakar',
    ownerName: 'John Doe',
    country: 'SN',
    createdAt: new Date(),
  };

  const liveCountry = (code: string, overrides: Partial<Country> = {}): Country =>
    ({ code, name: code, status: 'live', currency: 'XOF', timezone: 'Africa/Abidjan', locale: 'fr-CI', ...overrides }) as Country;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Business),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              where: jest.fn().mockReturnThis(),
              getOne: jest.fn(),
            }),
          },
        },
        {
          provide: getRepositoryToken(OtpSession),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
            update: jest.fn(),
          },
        },
        {
          provide: PhoneValidationService,
          useValue: {
            extractCountryFromWhatsApp: jest.fn(),
            checkPhoneNumberStatus: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn(),
            verify: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: CountryService,
          useValue: {
            getLiveCountryOrThrow: jest.fn(async (code: string) => liveCountry(code)),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userRepository = module.get<Repository<User>>(getRepositoryToken(User));
    businessRepository = module.get<Repository<Business>>(getRepositoryToken(Business));
    otpSessionRepository = module.get<Repository<OtpSession>>(getRepositoryToken(OtpSession));
    phoneValidationService = module.get<PhoneValidationService>(PhoneValidationService);
    jwtService = module.get<JwtService>(JwtService);
    countryService = module.get(CountryService);
  });

  describe('createBusinessWithOwner', () => {
    const validRequest: BusinessCreationRequest = {
      phoneNumber: '+226701234567',
      businessName: 'Test Business',
      ownerName: 'John Doe',
      country: 'SN',
      language: 'fr',
    };

    it('should create business with owner successfully', async () => {
      // Mock no existing user
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      
      // Mock business name uniqueness check
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder as any);

      // Mock business code generation - return null first time to simulate unique code
      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(null);
      
      // Mock generateBusinessCode method to return consistent value
      jest.spyOn(service, 'generateBusinessCode').mockResolvedValue('ABC123');

      // Mock business creation
      jest.spyOn(businessRepository, 'create').mockReturnValue(mockBusiness as any);
      jest.spyOn(businessRepository, 'save').mockResolvedValue(mockBusiness as any);

      // Mock user creation
      jest.spyOn(userRepository, 'create').mockReturnValue(mockUser as any);
      jest.spyOn(userRepository, 'save').mockResolvedValue(mockUser as any);

      // Mock JWT token generation
      jest.spyOn(jwtService, 'sign').mockReturnValue('mock-jwt-token');

      // Mock final user lookup
      jest.spyOn(userRepository, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce(mockUser as any);

      const result = await service.createBusinessWithOwner(validRequest);

      expect(result).toEqual({
        business: mockBusiness,
        owner: mockUser,
        businessCode: 'ABC123',
        accessToken: 'mock-jwt-token',
      });
    });

    it('should throw ConflictException if user already exists', async () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(mockUser as any);

      await expect(service.createBusinessWithOwner(validRequest)).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if business name already exists', async () => {
      // Mock no existing user
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      
      // Mock business name already exists
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockBusiness),
      };
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder as any);

      await expect(service.createBusinessWithOwner(validRequest)).rejects.toThrow(ConflictException);
    });

    it('derives the country from the phone number when none is provided', async () => {
      const requestWithoutCountry = { ...validRequest };
      delete requestWithoutCountry.country;

      // Mock no existing user
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      
      // Mock business name uniqueness check
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder as any);

      // Mock generateBusinessCode method to return consistent value
      jest.spyOn(service, 'generateBusinessCode').mockResolvedValue('ABC123');

      // Mock business code generation
      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(null);

      // Mock business creation
      jest.spyOn(businessRepository, 'create').mockReturnValue(mockBusiness as any);
      jest.spyOn(businessRepository, 'save').mockResolvedValue(mockBusiness as any);

      // Mock user creation
      jest.spyOn(userRepository, 'create').mockReturnValue(mockUser as any);
      jest.spyOn(userRepository, 'save').mockResolvedValue(mockUser as any);

      // Mock JWT token generation
      jest.spyOn(jwtService, 'sign').mockReturnValue('mock-jwt-token');

      // Mock final user lookup
      jest.spyOn(userRepository, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce(mockUser as any);

      const result = await service.createBusinessWithOwner(requestWithoutCountry);

      expect(countryService.getLiveCountryOrThrow).toHaveBeenCalledWith('BF');
      expect(result.business).toBe(mockBusiness);
    });

  });

  describe('country gate', () => {
    const arrangeSuccessfulCreation = () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce(mockUser as any);
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue({
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      } as any);
      jest.spyOn(service, 'generateBusinessCode').mockResolvedValue('ABC123');
      jest.spyOn(businessRepository, 'create').mockImplementation((entity: any) => entity);
      jest.spyOn(businessRepository, 'save').mockImplementation(async (entity: any) => ({ id: 'business-id', ...entity }));
      jest.spyOn(userRepository, 'create').mockReturnValue(mockUser as any);
      jest.spyOn(userRepository, 'save').mockResolvedValue(mockUser as any);
      jest.spyOn(jwtService, 'sign').mockReturnValue('mock-jwt-token');
    };

    it('copies currency and timezone from the live country of the phone number', async () => {
      arrangeSuccessfulCreation();
      countryService.getLiveCountryOrThrow.mockResolvedValue(liveCountry('CI'));

      const result = await service.createBusinessWithOwner({
        phoneNumber: '+2250707123456', businessName: 'Boutique Awa', ownerName: 'Awa',
      });

      expect(countryService.getLiveCountryOrThrow).toHaveBeenCalledWith('CI');
      expect(result.business).toEqual(
        expect.objectContaining({ country: 'CI', currency: 'XOF', timezone: 'Africa/Abidjan' }),
      );
    });

    it('lets an explicit country override a foreign SIM', async () => {
      arrangeSuccessfulCreation();

      const result = await service.createBusinessWithOwner({
        phoneNumber: '+33612345678', businessName: 'Boutique Awa', ownerName: 'Awa', country: 'ci',
      });

      expect(countryService.getLiveCountryOrThrow).toHaveBeenCalledWith('CI');
      expect(result.business.country).toBe('CI');
    });

    it('refuses a country that is not open and never saves the business', async () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue({
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      } as any);
      countryService.getLiveCountryOrThrow.mockRejectedValue(new ForbiddenException('COUNTRY_NOT_OPEN'));

      await expect(
        service.createBusinessWithOwner({ phoneNumber: '+221771234567', businessName: 'Boutique Fatou', ownerName: 'Fatou' }),
      ).rejects.toThrow(ForbiddenException);
      expect(businessRepository.save).not.toHaveBeenCalled();
    });

    it('applies the same gate to registerBusinessOwner', async () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      countryService.getLiveCountryOrThrow.mockRejectedValue(new ForbiddenException('COUNTRY_NOT_OPEN'));

      await expect(
        service.registerBusinessOwner({ phoneNumber: '+221771234567', businessName: 'Boutique Fatou', role: UserRole.OWNER }),
      ).rejects.toThrow(ForbiddenException);
      expect(businessRepository.save).not.toHaveBeenCalled();
    });

    it('lets registerBusinessOwner use a declared country over a foreign SIM', async () => {
      arrangeSuccessfulCreation();

      await service.registerBusinessOwner({
        phoneNumber: '+33612345678', businessName: 'Boutique Awa', role: UserRole.OWNER, country: 'ci',
      });

      expect(countryService.getLiveCountryOrThrow).toHaveBeenCalledWith('CI');
    });

    it('requires a country when the phone number has no recognisable region', async () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue({
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(
        service.createBusinessWithOwner({ phoneNumber: '+999123456', businessName: 'Boutique X', ownerName: 'X' }),
      ).rejects.toThrow('COUNTRY_REQUIRED');
    });
  });

  describe('validateBusinessNameUniqueness', () => {
    it('should pass for unique business name', async () => {
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder as any);

      await expect(service.validateBusinessNameUniqueness('Unique Business')).resolves.not.toThrow();
    });

    it('should throw ConflictException for duplicate business name', async () => {
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockBusiness),
      };
      jest.spyOn(businessRepository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder as any);

      await expect(service.validateBusinessNameUniqueness('Test Business')).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException for empty business name', async () => {
      await expect(service.validateBusinessNameUniqueness('')).rejects.toThrow(BadRequestException);
      await expect(service.validateBusinessNameUniqueness('   ')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for business name too short', async () => {
      await expect(service.validateBusinessNameUniqueness('A')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for business name too long', async () => {
      const longName = 'A'.repeat(101);
      await expect(service.validateBusinessNameUniqueness(longName)).rejects.toThrow(BadRequestException);
    });
  });
});