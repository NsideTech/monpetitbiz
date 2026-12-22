import { InvalidPhoneNumberError, normalizePhoneNumber, regionOfPhoneNumber } from '../phone-number';

describe('normalizePhoneNumber', () => {
  it('formats a 10-digit Ivorian local number', () => {
    expect(normalizePhoneNumber('07 07 12 34 56', 'CI')).toBe('+2250707123456');
  });

  it('strips the whatsapp: prefix', () => {
    expect(normalizePhoneNumber('whatsapp:+2250707123456', 'CI')).toBe('+2250707123456');
  });

  it('converts the 00 international prefix', () => {
    expect(normalizePhoneNumber('002250707123456', 'CI')).toBe('+2250707123456');
  });

  it('keeps_existing_international_numbers_untouched', () => {
    expect(normalizePhoneNumber('+226123456789', 'CI')).toBe('+226123456789');
  });

  it('treats a long digit-only input that is not a local number as international (legacy clients)', () => {
    expect(normalizePhoneNumber('22670123456', 'CI')).toBe('+22670123456');
  });

  it('accepts an Ivorian number typed with its country code but without +', () => {
    expect(normalizePhoneNumber('2250707123456', 'CI')).toBe('+2250707123456');
  });

  it('rejects an impossible local number', () => {
    expect(() => normalizePhoneNumber('123', 'CI')).toThrow(InvalidPhoneNumberError);
  });

  it('rejects an empty input', () => {
    expect(() => normalizePhoneNumber('  ', 'CI')).toThrow(InvalidPhoneNumberError);
  });
});

describe('regionOfPhoneNumber', () => {
  it('detects CI', () => {
    expect(regionOfPhoneNumber('+2250707123456')).toBe('CI');
  });

  it('detects SN', () => {
    expect(regionOfPhoneNumber('+221771234567')).toBe('SN');
  });

  it('returns null for garbage', () => {
    expect(regionOfPhoneNumber('+999')).toBeNull();
  });
});
