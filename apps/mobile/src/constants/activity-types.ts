export const ACTIVITY_TYPES = [
  {
    value: 'service' as const,
    label: 'Service',
    hint: 'Coiffure, réparation, transport...',
  },
  {
    value: 'commerce' as const,
    label: 'Commerce',
    hint: 'Boutique, épicerie, vente...',
  },
  {
    value: 'artisanat' as const,
    label: 'Artisanat',
    hint: 'Menuiserie, couture, poterie...',
  },
];

export type ActivityType = (typeof ACTIVITY_TYPES)[number]['value'];

export function getActivityTypeLabel(value: string | null | undefined): string {
  if (!value) return '—';
  return ACTIVITY_TYPES.find(type => type.value === value)?.label ?? value;
}
