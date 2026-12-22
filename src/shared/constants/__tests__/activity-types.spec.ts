import {
  ACTIVITY_TYPE_VALUES,
  getActivityTypeLabel,
  isValidActivityType,
  parseActivityTypeSelection,
} from '../activity-types';

describe('activity-types', () => {
  it('exposes the three supported activity types', () => {
    expect(ACTIVITY_TYPE_VALUES).toEqual(['service', 'commerce', 'artisanat']);
  });

  it('parses numeric and keyword selections', () => {
    expect(parseActivityTypeSelection('1')).toBe('service');
    expect(parseActivityTypeSelection('2')).toBe('commerce');
    expect(parseActivityTypeSelection('3')).toBe('artisanat');
    expect(parseActivityTypeSelection('commerce')).toBe('commerce');
    expect(parseActivityTypeSelection('artisan')).toBe('artisanat');
  });

  it('rejects invalid selections', () => {
    expect(parseActivityTypeSelection('4')).toBeNull();
    expect(parseActivityTypeSelection('restaurant')).toBeNull();
    expect(isValidActivityType('service')).toBe(true);
    expect(isValidActivityType('retail')).toBe(false);
  });

  it('returns human-readable labels', () => {
    expect(getActivityTypeLabel('service')).toBe('Service');
    expect(getActivityTypeLabel('commerce')).toBe('Commerce');
    expect(getActivityTypeLabel('artisanat')).toBe('Artisanat');
  });
});
