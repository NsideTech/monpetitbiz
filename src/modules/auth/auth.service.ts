import { Injectable, UnauthorizedException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { User, UserRole } from './entities/user.entity';
import { Business } from './entities/business.entity';
import { OtpSession } from './entities/otp-session.entity';
import { InvalidPhoneNumberError, normalizePhoneNumber, regionOfPhoneNumber } from '../../shared/phone/phone-number';
import { CountryService } from '../country/country.service';
import { Country } from '../country/entities/country.entity';

const DEFAULT_PHONE_REGION_FALLBACK = 'CI';

export interface SendOtpDto {
  phoneNumber: string;
}

export interface VerifyOtpDto {
  phoneNumber: string;
  code: string;
}

export interface RegisterUserDto {
  phoneNumber: string;
  businessName: string;
  role: UserRole;
  language?: string;
  country?: string;
}

export interface BusinessCreationRequest {
  phoneNumber: string;
  businessName: string;
  ownerName: string;
  country?: string;
  language?: string;
  city?: string;
  activityType?: string;
  preferredChannel?: string;
}

export interface BusinessCreationResult {
  business: Business;
  owner: User;
  businessCode: string;
  accessToken: string;
}

export interface JwtPayload {
  sub: string; // user id
  phoneNumber: string;
  businessId: string;
  role: UserRole;
}

export interface AuthResult {
  user: User;
  accessToken: string;
}

export interface VerificationResult {
  needsRegistration: boolean;
  phoneNumber: string;
}

export type OTPVerificationResult = AuthResult | VerificationResult;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(OtpSession)
    private readonly otpSessionRepository: Repository<OtpSession>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly countryService: CountryService,
  ) { }

  /**
   * Generate and send OTP to user's phone number
   */
  async sendOTP(phoneNumber: string): Promise<{ message: string; code: string }> {
    // Clean phone number format
    const cleanPhoneNumber = this.cleanPhoneNumber(phoneNumber);

    // Generate 6-digit OTP
    const code = this.generateOTP();

    // Set expiration time (5 minutes from now)
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 5);

    // Save or update OTP session
    await this.otpSessionRepository.save({
      phoneNumber: cleanPhoneNumber,
      code,
      expiresAt,
      attempts: 0,
    });

    // OTP is logged only outside production for local/test use
    if (process.env.NODE_ENV !== 'production') {
      console.log(`OTP for ${cleanPhoneNumber}: ${code}`);
    }

    return { message: 'OTP sent successfully', code };
  }

  /**
   * Verify OTP and authenticate user
   */
  async verifyOTP(phoneNumber: string, code: string): Promise<OTPVerificationResult> {
    const cleanPhoneNumber = this.cleanPhoneNumber(phoneNumber);

    // Find OTP session
    const otpSession = await this.otpSessionRepository.findOne({
      where: { phoneNumber: cleanPhoneNumber }
    });

    if (!otpSession) {
      throw new BadRequestException('No OTP session found. Please request a new OTP.');
    }

    // Check if OTP is expired
    if (new Date() > otpSession.expiresAt) {
      await this.otpSessionRepository.delete({ phoneNumber: cleanPhoneNumber });
      throw new BadRequestException('OTP has expired. Please request a new OTP.');
    }

    // Check attempts limit
    if (otpSession.attempts >= 3) {
      await this.otpSessionRepository.delete({ phoneNumber: cleanPhoneNumber });
      throw new BadRequestException('Too many failed attempts. Please request a new OTP.');
    }

    // Verify OTP code
    if (otpSession.code !== code) {
      // Increment attempts
      await this.otpSessionRepository.update(
        { phoneNumber: cleanPhoneNumber },
        { attempts: otpSession.attempts + 1 }
      );
      throw new UnauthorizedException('Invalid OTP code.');
    }

    // OTP is valid, clean up session
    await this.otpSessionRepository.delete({ phoneNumber: cleanPhoneNumber });

    // Check if user already exists
    const existingUser = await this.getUserByPhone(cleanPhoneNumber);

    if (existingUser) {
      // User exists, return authentication result
      const accessToken = await this.generateJwtToken(existingUser);
      return {
        user: existingUser,
        accessToken,
      };
    } else {
      // User doesn't exist, needs registration
      return {
        needsRegistration: true,
        phoneNumber: cleanPhoneNumber,
      };
    }
  }

  /**
   * Register a new business owner with generated business code
   */
  async registerBusinessOwner(registerDto: RegisterUserDto): Promise<AuthResult> {
    const cleanPhoneNumber = this.cleanPhoneNumber(registerDto.phoneNumber);

    // Check if user already exists
    const existingUser = await this.getUserByPhone(cleanPhoneNumber);
    if (existingUser) {
      throw new ConflictException('User with this phone number already exists.');
    }

    const country = await this.resolveSignupCountry(cleanPhoneNumber, registerDto.country);

    // Generate unique business code
    const businessCode = await this.generateBusinessCode();

    // Create business with generated code
    const business = this.businessRepository.create({
      name: registerDto.businessName,
      businessCode,
      ...this.businessLocalization(country),
    });
    const savedBusiness = await this.businessRepository.save(business);

    // Create owner user
    const user = this.userRepository.create({
      phoneNumber: cleanPhoneNumber,
      businessId: savedBusiness.id,
      role: UserRole.OWNER,
      language: registerDto.language || 'fr',
      isActive: true,
      joinedAt: new Date(),
    });

    const savedUser = await this.userRepository.save(user);

    // Generate JWT token for immediate authentication
    const accessToken = await this.generateJwtToken(savedUser);

    // Return the user with business relation loaded
    const userWithBusiness = await this.getUserByPhone(cleanPhoneNumber);

    return {
      user: userWithBusiness!,
      accessToken,
    };
  }

  /**
   * Register a new employee with business code validation
   */
  async registerEmployee(
    phoneNumber: string, 
    businessCode: string, 
    employeeName: string, 
    role: 'seller' | 'manager', 
    language?: string
  ): Promise<AuthResult> {
    const cleanPhoneNumber = this.cleanPhoneNumber(phoneNumber);

    // Check if user already exists
    const existingUser = await this.getUserByPhone(cleanPhoneNumber);
    if (existingUser) {
      throw new ConflictException('User with this phone number already exists.');
    }

    // Validate business code exists
    const business = await this.businessRepository.findOne({
      where: { businessCode: businessCode.toUpperCase() }
    });

    if (!business) {
      throw new BadRequestException('Invalid business code. Please verify with your employer.');
    }

    // Map role string to UserRole enum
    const userRole = role === 'manager' ? UserRole.MANAGER : UserRole.SELLER;

    // Create employee user
    const user = this.userRepository.create({
      phoneNumber: cleanPhoneNumber,
      employeeName,
      businessId: business.id,
      role: userRole,
      language: language || 'fr',
      isActive: true,
      joinedAt: new Date(),
    });

    const savedUser = await this.userRepository.save(user);

    // Generate JWT token for immediate authentication
    const accessToken = await this.generateJwtToken(savedUser);

    // Return the user with business relation loaded
    const userWithBusiness = await this.getUserByPhone(cleanPhoneNumber);

    return {
      user: userWithBusiness!,
      accessToken,
    };
  }

  /**
   * Add another owner (administrator) to an existing business
   * Only existing owners can add other owners
   */
  async addOwnerToBusiness(
    ownerPhoneNumber: string,
    newOwnerPhoneNumber: string,
    newOwnerName: string,
    language?: string
  ): Promise<AuthResult> {
    const cleanOwnerPhone = this.cleanPhoneNumber(ownerPhoneNumber);
    const cleanNewOwnerPhone = this.cleanPhoneNumber(newOwnerPhoneNumber);

    // Verify the requester is an owner
    const requester = await this.getUserByPhone(cleanOwnerPhone);
    if (!requester) {
      throw new ForbiddenException('Requester not found.');
    }

    if (requester.role !== UserRole.OWNER) {
      throw new ForbiddenException('Only business owners can add other owners.');
    }

    if (!requester.businessId) {
      throw new BadRequestException('Requester is not associated with a business.');
    }

    // Check if new owner already exists
    const existingUser = await this.getUserByPhone(cleanNewOwnerPhone);
    if (existingUser) {
      if (existingUser.businessId === requester.businessId) {
        throw new ConflictException('This user is already part of your business.');
      }
      throw new ConflictException('User with this phone number already exists in another business.');
    }

    // Get the business
    const business = await this.businessRepository.findOne({
      where: { id: requester.businessId }
    });

    if (!business) {
      throw new BadRequestException('Business not found.');
    }

    // Create new owner user
    const newOwner = this.userRepository.create({
      phoneNumber: cleanNewOwnerPhone,
      employeeName: newOwnerName.trim(),
      businessId: business.id,
      role: UserRole.OWNER,
      language: language || 'fr',
      isActive: true,
      joinedAt: new Date(),
      invitedBy: requester.id,
    });

    const savedOwner = await this.userRepository.save(newOwner);

    // Generate JWT token for immediate authentication
    const accessToken = await this.generateJwtToken(savedOwner);

    // Return the user with business relation loaded
    const userWithBusiness = await this.getUserByPhone(cleanNewOwnerPhone);

    return {
      user: userWithBusiness!,
      accessToken,
    };
  }

  /**
   * Register a new user with business and return authentication result
   * @deprecated Use registerBusinessOwner for business owners
   */
  async registerUser(registerDto: RegisterUserDto): Promise<AuthResult> {
    const cleanPhoneNumber = this.cleanPhoneNumber(registerDto.phoneNumber);

    // Check if user already exists
    const existingUser = await this.getUserByPhone(cleanPhoneNumber);
    if (existingUser) {
      throw new ConflictException('User with this phone number already exists.');
    }

    const country = await this.resolveSignupCountry(cleanPhoneNumber, registerDto.country);

    // Create business first
    const business = this.businessRepository.create({
      name: registerDto.businessName,
      ...this.businessLocalization(country),
    });
    const savedBusiness = await this.businessRepository.save(business);

    // Create user
    const user = this.userRepository.create({
      phoneNumber: cleanPhoneNumber,
      businessId: savedBusiness.id,
      role: registerDto.role,
      language: registerDto.language || 'fr',
      isActive: true,
    });

    const savedUser = await this.userRepository.save(user);

    // Generate JWT token for immediate authentication
    const accessToken = await this.generateJwtToken(savedUser);

    // Return the user with business relation loaded
    const userWithBusiness = await this.getUserByPhone(cleanPhoneNumber);

    return {
      user: userWithBusiness!,
      accessToken,
    };
  }

  /**
   * Get user by phone number
   */
  async getUserByPhone(phoneNumber: string): Promise<User | null> {
    const cleanPhoneNumber = this.cleanPhoneNumber(phoneNumber);

    return await this.userRepository.findOne({
      where: { phoneNumber: cleanPhoneNumber },
      relations: ['business'],
    });
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { id: userId },
      relations: ['business'],
    });
  }

  /**
   * Get business by business code with employee count
   */
  async getBusinessByCode(businessCode: string): Promise<{ business: Business; employeeCount: number } | null> {
    const business = await this.businessRepository.findOne({
      where: { businessCode: businessCode.toUpperCase() },
      relations: ['users']
    });

    if (!business) {
      return null;
    }

    // Count active employees (excluding owners)
    const employeeCount = business.users.filter(user => 
      user.isActive && user.role !== UserRole.OWNER
    ).length;

    return {
      business,
      employeeCount
    };
  }

  /**
   * Check if user has permission for a specific action
   */
  async hasPermission(userId: string, action: string): Promise<boolean> {
    const user = await this.getUserById(userId);

    if (!user || !user.isActive) {
      return false;
    }

    const permissions = {
      [UserRole.OWNER]: [
        'dashboard:read',
        'create_sale',
        'create_expense',
        'view_reports',
        'manage_stock',
        'view_stock',
        'view_balance',
        'generate_pdf',
        'manage_users',
        'view_business_code',
        'view_receivables',
        'create_receivable',
        'view_loans',
        'create_loan',
      ],
      [UserRole.MANAGER]: [
        'dashboard:read',
        'create_sale',
        'create_expense',
        'view_reports',
        'manage_stock',
        'view_stock',
        'view_balance',
        'generate_pdf',
        'view_receivables',
        'create_receivable',
        'view_loans',
        'create_loan',
      ],
      [UserRole.SELLER]: [
        'dashboard:read',
        'create_sale',
        'create_expense',
        'view_stock',
        'view_receivables',
        'create_receivable',
        'view_loans',
        'create_loan',
      ],
    };

    const userPermissions = permissions[user.role] || [];
    return userPermissions.includes(action);
  }

  /**
   * Validate JWT token and return user
   */
  async validateToken(token: string): Promise<User> {
    try {
      const payload = this.jwtService.verify(token) as JwtPayload;
      const user = await this.getUserById(payload.sub);

      if (!user || !user.isActive) {
        throw new UnauthorizedException('User not found or inactive.');
      }

      return user;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired token.');
    }
  }

  /**
   * Generate JWT token for user
   */
  async generateJwtToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      phoneNumber: user.phoneNumber,
      businessId: user.businessId,
      role: user.role,
    };

    return this.jwtService.sign(payload);
  }

  /**
   * Generate 6-digit OTP
   */
  private generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Debug method to get all OTP sessions (development only)
   */
  async getAllOtpSessions(): Promise<any[]> {
    if (process.env.NODE_ENV === 'production') {
      return [];
    }

    try {
      const sessions = await this.otpSessionRepository.find();
      return sessions.map(session => ({
        phoneNumber: session.phoneNumber,
        code: session.code,
        expiresAt: session.expiresAt,
        attempts: session.attempts,
        isExpired: new Date() > session.expiresAt
      }));
    } catch (error) {
      console.error('Error fetching OTP sessions:', error);
      return [];
    }
  }

  /**
   * Debug method to get all users (development only)
   */
  async getAllUsers(): Promise<any[]> {
    if (process.env.NODE_ENV === 'production') {
      return [];
    }
    
    try {
      const users = await this.userRepository.find({
        relations: ['business'],
      });
      return users.map(user => ({
        id: user.id,
        phoneNumber: user.phoneNumber,
        role: user.role,
        language: user.language,
        isActive: user.isActive,
        businessId: user.businessId,
        businessName: user.business?.name,
        createdAt: user.createdAt
      }));
    } catch (error) {
      console.error('Error fetching users:', error);
      return [];
    }
  }

  /**
   * Create business with owner - main method for merchant onboarding
   */
  async createBusinessWithOwner(request: BusinessCreationRequest): Promise<BusinessCreationResult> {
    const cleanPhoneNumber = this.cleanPhoneNumber(request.phoneNumber);

    // Check if user already exists
    const existingUser = await this.getUserByPhone(cleanPhoneNumber);
    if (existingUser) {
      throw new ConflictException('User with this phone number already exists.');
    }

    // Validate business name uniqueness
    await this.validateBusinessNameUniqueness(request.businessName);

    const country = await this.resolveSignupCountry(cleanPhoneNumber, request.country);

    // Generate unique business code
    const businessCode = await this.generateBusinessCode();

    // Create business with owner information
    const business = this.businessRepository.create({
      name: request.businessName.trim(),
      businessCode,
      ...this.businessLocalization(country),
      ownerName: request.ownerName.trim(),
      city: request.city ?? null,
      activityType: request.activityType ?? null,
      preferredChannel: request.preferredChannel ?? 'whatsapp',
    });
    const savedBusiness = await this.businessRepository.save(business);

    // Create owner user with extracted country
    const owner = this.userRepository.create({
      phoneNumber: cleanPhoneNumber,
      employeeName: request.ownerName.trim(),
      businessId: savedBusiness.id,
      role: UserRole.OWNER,
      language: request.language || 'fr',
      isActive: true,
      joinedAt: new Date(),
    });

    const savedOwner = await this.userRepository.save(owner);

    // Generate JWT token for immediate authentication
    const accessToken = await this.generateJwtToken(savedOwner);

    // Return the complete result with business relation loaded
    const ownerWithBusiness = await this.getUserByPhone(cleanPhoneNumber);

    return {
      business: savedBusiness,
      owner: ownerWithBusiness!,
      businessCode,
      accessToken,
    };
  }

  /**
   * Validate business name uniqueness
   */
  async validateBusinessNameUniqueness(businessName: string): Promise<void> {
    if (!businessName || businessName.trim().length === 0) {
      throw new BadRequestException('Business name cannot be empty.');
    }

    const trimmedName = businessName.trim();
    
    if (trimmedName.length < 2) {
      throw new BadRequestException('Business name must be at least 2 characters long.');
    }

    if (trimmedName.length > 100) {
      throw new BadRequestException('Business name cannot exceed 100 characters.');
    }

    // Check for uniqueness (case-insensitive)
    const existingBusiness = await this.businessRepository
      .createQueryBuilder('business')
      .where('LOWER(business.name) = LOWER(:name)', { name: trimmedName })
      .getOne();

    if (existingBusiness) {
      throw new ConflictException('A business with this name already exists. Please choose a different name.');
    }
  }

  /**
   * Generate unique business code
   * Generates a 6-character alphanumeric code excluding confusing characters (0/O, 1/I/L)
   */
  async generateBusinessCode(): Promise<string> {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // Excludes 0, O, 1, I, L
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      // Check if code already exists
      const existingBusiness = await this.businessRepository.findOne({
        where: { businessCode: code }
      });

      if (!existingBusiness) {
        return code;
      }

      attempts++;
    }

    throw new Error('Unable to generate unique business code after maximum attempts');
  }

  /**
   * Update business info (name, ownerName, currency, timezone, country).
   * Only the owner can update their business.
   */
  async updateBusiness(
    userId: string,
    businessId: string,
    updates: { name?: string; ownerName?: string; currency?: string; timezone?: string; country?: string; city?: string; activityType?: string; preferredChannel?: string },
  ): Promise<Business> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['business'],
    });

    if (!user || user.businessId !== businessId) {
      throw new ForbiddenException('You do not have access to this business');
    }

    if (user.role !== UserRole.OWNER) {
      throw new ForbiddenException('Only the owner can update business information');
    }

    const business = await this.businessRepository.findOne({ where: { id: businessId } });
    if (!business) {
      throw new BadRequestException('Business not found');
    }

    if (updates.name !== undefined) {
      const trimmed = updates.name.trim();
      if (trimmed.length < 2) {
        throw new BadRequestException('Business name must be at least 2 characters');
      }
      business.name = trimmed;
    }

    if (updates.ownerName !== undefined) {
      const trimmed = updates.ownerName.trim();
      if (trimmed.length < 2) {
        throw new BadRequestException('Owner name must be at least 2 characters');
      }
      business.ownerName = trimmed;
    }

    if (updates.currency !== undefined) {
      business.currency = updates.currency.toUpperCase();
    }

    if (updates.timezone !== undefined) {
      business.timezone = updates.timezone;
    }

    if (updates.country !== undefined) {
      business.country = updates.country.toUpperCase();
    }

    if (updates.city !== undefined) {
      business.city = updates.city?.trim() || null;
    }

    if (updates.activityType !== undefined) {
      business.activityType = updates.activityType?.trim() || null;
    }

    if (updates.preferredChannel !== undefined) {
      business.preferredChannel = updates.preferredChannel.trim();
    }

    return await this.businessRepository.save(business);
  }

  /**
   * Single server-side gate for business creation, whatever the channel (WhatsApp, mobile, API).
   * The phone prefix is only a hint: an explicit country wins, so owners with a foreign SIM can register.
   */
  private async resolveSignupCountry(phoneNumber: string, requestedCountry?: string): Promise<Country> {
    const countryCode = requestedCountry?.toUpperCase() || regionOfPhoneNumber(phoneNumber);
    if (!countryCode) {
      throw new BadRequestException('COUNTRY_REQUIRED');
    }
    return this.countryService.getLiveCountryOrThrow(countryCode);
  }

  /** Copied at creation and never rewritten: existing amounts are denominated in this currency. */
  private businessLocalization(country: Country): Pick<Business, 'country' | 'currency' | 'timezone'> {
    return { country: country.code, currency: country.currency, timezone: country.timezone };
  }

  private cleanPhoneNumber(phoneNumber: string): string {
    try {
      return normalizePhoneNumber(phoneNumber, this.defaultPhoneRegion);
    } catch (error) {
      if (error instanceof InvalidPhoneNumberError) {
        throw new BadRequestException('INVALID_PHONE_NUMBER');
      }
      throw error;
    }
  }

  private get defaultPhoneRegion(): string {
    return this.configService.get<string>('DEFAULT_PHONE_REGION') ?? DEFAULT_PHONE_REGION_FALLBACK;
  }
}