import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AuthController,
  RegisterBusinessOwnerRequestDto,
  RegisterUserRequestDto,
} from '../auth.controller';
import { AuthService } from '../auth.service';
import { EmployeeService } from '../services/employee.service';
import { UserRole } from '../entities/user.entity';

describe('AuthController — declared business country', () => {
  const authService = { createBusinessWithOwner: jest.fn(), registerUser: jest.fn() };
  const controller = new AuthController(authService as unknown as AuthService, {} as EmployeeService);

  beforeEach(() => jest.clearAllMocks());

  const ownerPayload = {
    phoneNumber: '+33612345678',
    businessName: 'Boutique Awa',
    ownerName: 'Awa',
    activityType: 'commerce',
  };

  it('accepts an optional ISO country on register-business-owner', async () => {
    const errors = await validate(plainToInstance(RegisterBusinessOwnerRequestDto, { ...ownerPayload, country: 'CI' }));
    expect(errors).toEqual([]);
  });

  it('rejects a malformed country on register-business-owner', async () => {
    const errors = await validate(plainToInstance(RegisterBusinessOwnerRequestDto, { ...ownerPayload, country: "Côte d'Ivoire" }));
    expect(errors.map(error => error.property)).toContain('country');
  });

  it('passes the declared country to createBusinessWithOwner', async () => {
    authService.createBusinessWithOwner.mockResolvedValue({
      business: { id: 'b', name: 'Boutique Awa', businessCode: 'ABC123' },
      owner: { id: 'u', phoneNumber: ownerPayload.phoneNumber, role: UserRole.OWNER, businessId: 'b' },
      businessCode: 'ABC123',
      accessToken: 't',
    });

    await controller.registerBusinessOwner({ ...ownerPayload, country: 'CI' } as RegisterBusinessOwnerRequestDto);

    expect(authService.createBusinessWithOwner).toHaveBeenCalledWith(expect.objectContaining({ country: 'CI' }));
  });

  it('accepts an optional ISO country on register', async () => {
    const errors = await validate(
      plainToInstance(RegisterUserRequestDto, { phoneNumber: '+33612345678', businessName: 'Boutique Awa', role: UserRole.OWNER, country: 'CI' }),
    );
    expect(errors).toEqual([]);
  });
});
