import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthService } from '../../auth/auth.service';
import { CountryService } from '../../country/country.service';
import { Country } from '../../country/entities/country.entity';
import { ProductNormalizerService } from '../../stock/services/product-normalizer.service';
import { StockService } from '../../stock/stock.service';
import { ConflictResolutionService } from '../services/conflict-resolution.service';
import { ConversationStateService } from '../services/conversation-state.service';
import { NLPService } from '../services/nlp.service';
import { OnboardingMessagesService } from '../services/onboarding-messages.service';
import { RegistrationHandlerService } from '../services/registration-handler.service';

const IVORIAN = '+2250707123456';
const SENEGALESE = '+221771234567';
const FRENCH_SIM = '+33612345678';

const ivoryCoast = { code: 'CI', name: "Côte d'Ivoire", status: 'live', currency: 'XOF', timezone: 'Africa/Abidjan', locale: 'fr-CI' } as Country;

const COUNTRY_QUESTION =
  "🌍 Bambu est disponible pour l'instant en :\n" +
  "1. Côte d'Ivoire\n\n" +
  "Votre commerce est-il situé dans l'un de ces pays ?\n" +
  'Répondez avec le numéro, ou 0 si votre commerce est ailleurs.';

describe('RegistrationHandlerService — country gate', () => {
  let handler: RegistrationHandlerService;
  let conversationState: ConversationStateService;
  const countryService = {
    getSignupAvailability: jest.fn(),
    listLiveCountries: jest.fn(),
    addToWaitlist: jest.fn(),
    removeFromWaitlist: jest.fn(),
  };
  const authService = { createBusinessWithOwner: jest.fn(), getBusinessByCode: jest.fn() };
  const conflictResolution = { checkAndResolveConflict: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    countryService.getSignupAvailability.mockImplementation(async (code: string | null) =>
      code === 'CI'
        ? { status: 'live', country: ivoryCoast }
        : { status: 'waitlist', countryCode: code, countryName: code === 'SN' ? 'Sénégal' : code === 'FR' ? 'France' : null },
    );
    countryService.listLiveCountries.mockResolvedValue([ivoryCoast]);
    countryService.removeFromWaitlist.mockResolvedValue(false);
    conflictResolution.checkAndResolveConflict.mockResolvedValue({ conflictType: 'no_conflict', message: '' });

    const module = await Test.createTestingModule({
      providers: [
        RegistrationHandlerService,
        ConversationStateService,
        OnboardingMessagesService,
        { provide: CountryService, useValue: countryService },
        { provide: AuthService, useValue: authService },
        { provide: NLPService, useValue: {} },
        { provide: ConflictResolutionService, useValue: conflictResolution },
        { provide: StockService, useValue: {} },
        { provide: ProductNormalizerService, useValue: {} },
      ],
    }).compile();

    handler = module.get(RegistrationHandlerService);
    conversationState = module.get(ConversationStateService);
  });

  afterEach(() => conversationState.onModuleDestroy());

  const chooseOwner = async (phone: string) => {
    await handler.handleRegistrationMessage(phone, 'bonjour');
    return handler.handleRegistrationMessage(phone, '1');
  };

  it('ivorian_number_skips_country_question', async () => {
    const response = await chooseOwner(IVORIAN);

    expect(response.nextStep).toBe('business_info');
    expect(conversationState.getRegistrationState(IVORIAN)?.country).toBe('CI');
  });

  it('foreign_sim_can_choose_live_country', async () => {
    const question = await chooseOwner(FRENCH_SIM);
    expect(question.nextStep).toBe('country_confirmation');
    expect(question.message).toBe(COUNTRY_QUESTION);

    const response = await handler.handleRegistrationMessage(FRENCH_SIM, '1');

    expect(response.nextStep).toBe('business_info');
    expect(response.message).toContain('Quel est le nom de votre entreprise');
    expect(conversationState.getRegistrationState(FRENCH_SIM)?.country).toBe('CI');
  });

  it('choosing_zero_adds_to_waitlist', async () => {
    await chooseOwner(SENEGALESE);

    const response = await handler.handleRegistrationMessage(SENEGALESE, '0');

    expect(countryService.addToWaitlist).toHaveBeenCalledWith(SENEGALESE, 'SN');
    expect(response).toEqual(expect.objectContaining({ completed: true, nextStep: 'waitlisted' }));
    expect(response.message).toBe(
      "🌍 Bambu n'est pas encore disponible dans votre pays (Sénégal).\n\n" +
        "Nous avons noté votre numéro et nous vous préviendrons dès l'ouverture.\n\n" +
        '🔒 Votre numéro sert uniquement à vous prévenir. Tapez RETIRER pour que nous le supprimions.',
    );
    expect(handler.isInRegistrationFlow(SENEGALESE)).toBe(false);
  });

  it('invalid_country_choice_repeats_question', async () => {
    await chooseOwner(SENEGALESE);

    const outOfRange = await handler.handleRegistrationMessage(SENEGALESE, '2');
    const notANumber = await handler.handleRegistrationMessage(SENEGALESE, 'abc');

    expect(outOfRange).toEqual(expect.objectContaining({ nextStep: 'country_confirmation', message: COUNTRY_QUESTION }));
    expect(notANumber).toEqual(expect.objectContaining({ nextStep: 'country_confirmation', message: COUNTRY_QUESTION }));
    expect(countryService.addToWaitlist).not.toHaveBeenCalled();
  });

  it('goes straight to the waitlist when no country is open, without a name for an unknown region', async () => {
    countryService.listLiveCountries.mockResolvedValue([]);

    const response = await chooseOwner('+999123456');

    expect(countryService.addToWaitlist).toHaveBeenCalledWith('+999123456', null);
    expect(response.message.startsWith("🌍 Bambu n'est pas encore disponible dans votre pays.\n\n")).toBe(true);
  });

  it('uses the paused wording when the phone country is paused', async () => {
    countryService.getSignupAvailability.mockResolvedValue({ status: 'paused', countryCode: 'CI', countryName: "Côte d'Ivoire" });
    countryService.listLiveCountries.mockResolvedValue([]);

    const response = await chooseOwner(IVORIAN);

    expect(response.message).toBe(
      "⏸️ Les nouvelles inscriptions sont temporairement suspendues dans votre pays (Côte d'Ivoire).\n\n" +
        'Nous avons noté votre numéro et nous vous préviendrons dès la reprise.\n\n' +
        '🔒 Votre numéro sert uniquement à vous prévenir. Tapez RETIRER pour que nous le supprimions.',
    );
  });

  it('country_paused_during_flow_returns_paused_message', async () => {
    conversationState.setRegistrationState(IVORIAN, {
      step: 'owner_name', type: 'owner', businessName: 'Boutique Awa', activityType: 'commerce', country: 'CI',
    });
    authService.createBusinessWithOwner.mockRejectedValue(new ForbiddenException('COUNTRY_NOT_OPEN'));
    countryService.getSignupAvailability.mockResolvedValue({ status: 'paused', countryCode: 'CI', countryName: "Côte d'Ivoire" });

    const response = await handler.handleRegistrationMessage(IVORIAN, 'Awa Koné');

    expect(response.message.startsWith('⏸️ Les nouvelles inscriptions sont temporairement suspendues')).toBe(true);
    expect(countryService.addToWaitlist).toHaveBeenCalledWith(IVORIAN, 'CI');
    expect(handler.isInRegistrationFlow(IVORIAN)).toBe(false);
  });

  it('passes the confirmed country to createBusinessWithOwner (owner path)', async () => {
    conversationState.setRegistrationState(FRENCH_SIM, {
      step: 'owner_name', type: 'owner', businessName: 'Boutique Awa', activityType: 'commerce', country: 'CI',
    });
    authService.createBusinessWithOwner.mockResolvedValue({
      business: { id: 'b' }, owner: { businessId: 'b' }, businessCode: 'ABC123', accessToken: 't',
    });

    await handler.handleRegistrationMessage(FRENCH_SIM, 'Awa Koné');

    expect(authService.createBusinessWithOwner).toHaveBeenCalledWith(
      expect.objectContaining({ phoneNumber: FRENCH_SIM, country: 'CI', activityType: 'commerce' }),
    );
  });

  it('passes the confirmed country to createBusinessWithOwner (merchant path)', async () => {
    conversationState.setRegistrationState(FRENCH_SIM, {
      step: 'merchant_confirmation', type: 'merchant', businessName: 'Boutique Awa', ownerName: 'Awa', activityType: 'commerce', country: 'CI',
    });
    authService.createBusinessWithOwner.mockResolvedValue({
      business: { id: 'b' }, owner: { businessId: 'b' }, businessCode: 'ABC123', accessToken: 't',
    });

    await handler.handleRegistrationMessage(FRENCH_SIM, 'oui');

    expect(authService.createBusinessWithOwner).toHaveBeenCalledWith(expect.objectContaining({ country: 'CI' }));
  });

  it('retirer_removes_from_waitlist', async () => {
    countryService.removeFromWaitlist.mockResolvedValue(true);

    const response = await handler.handleRegistrationMessage(SENEGALESE, 'RETIRER');

    expect(countryService.removeFromWaitlist).toHaveBeenCalledWith(SENEGALESE);
    expect(response).toEqual({
      message: "✅ Votre numéro a été supprimé de notre liste d'attente.",
      completed: true,
      nextStep: 'waitlist_removed',
    });
  });

  it('accepts the opt-out with different case and trailing punctuation', async () => {
    countryService.removeFromWaitlist.mockResolvedValue(true);

    const response = await handler.handleRegistrationMessage(SENEGALESE, ' Retirer. ');

    expect(response.nextStep).toBe('waitlist_removed');
  });

  it('employee_path_has_no_country_check', async () => {
    await handler.handleRegistrationMessage(SENEGALESE, 'bonjour');

    const response = await handler.handleRegistrationMessage(SENEGALESE, '2');

    expect(response.nextStep).toBe('employee_info');
    expect(countryService.getSignupAvailability).not.toHaveBeenCalled();
  });

  it('merchant flow with an Ivorian number reaches the business name without the country question', async () => {
    await handler.handleRegistrationMessage(IVORIAN, 'créer entreprise');

    const response = await handler.handleRegistrationMessage(IVORIAN, 'continuer');

    expect(response.nextStep).toBe('merchant_business_name');
    expect(conversationState.getRegistrationState(IVORIAN)?.country).toBe('CI');
  });

  it('merchant flow with a foreign SIM resumes on the business name after choosing a country', async () => {
    await handler.handleRegistrationMessage(FRENCH_SIM, 'créer entreprise');
    const question = await handler.handleRegistrationMessage(FRENCH_SIM, 'continuer');
    expect(question.nextStep).toBe('country_confirmation');

    const response = await handler.handleRegistrationMessage(FRENCH_SIM, '1');

    expect(response.nextStep).toBe('merchant_business_name');
    expect(conversationState.getRegistrationState(FRENCH_SIM)?.country).toBe('CI');
  });
});
