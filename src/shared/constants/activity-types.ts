export const ACTIVITY_TYPES = [
  {
    value: 'service',
    label: 'Service',
    emoji: '🔧',
    hint: 'coiffure, réparation, transport...',
    keywords: ['service', 'services', 'prestation'],
  },
  {
    value: 'commerce',
    label: 'Commerce',
    emoji: '🏪',
    hint: 'boutique, épicerie, vente...',
    keywords: ['commerce', 'commerces', 'boutique', 'vente'],
  },
  {
    value: 'artisanat',
    label: 'Artisanat',
    emoji: '🛠️',
    hint: 'menuiserie, couture, poterie...',
    keywords: ['artisanat', 'artisan', 'artisans', 'artisanal'],
  },
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number]['value'];

export const ACTIVITY_TYPE_VALUES: ActivityType[] = ACTIVITY_TYPES.map(
  (type) => type.value,
);

export function isValidActivityType(value: string): value is ActivityType {
  return ACTIVITY_TYPE_VALUES.includes(value as ActivityType);
}

export function getActivityTypeLabel(value: string): string {
  const match = ACTIVITY_TYPES.find((type) => type.value === value);
  return match ? match.label : value;
}

export function parseActivityTypeSelection(message: string): ActivityType | null {
  const normalizedMessage = message.toLowerCase().trim();

  const numericMatch = normalizedMessage.match(/^[1-3]$/);
  if (numericMatch) {
    const index = Number(normalizedMessage) - 1;
    return ACTIVITY_TYPES[index]?.value ?? null;
  }

  for (const type of ACTIVITY_TYPES) {
    if (
      normalizedMessage === type.value ||
      type.keywords.some((keyword) => normalizedMessage.includes(keyword)) ||
      normalizedMessage.includes(type.label.toLowerCase())
    ) {
      return type.value;
    }
  }

  return null;
}

export function getActivityTypeSelectionMessage(): string {
  const options = ACTIVITY_TYPES.map(
    (type, index) =>
      `${index + 1}️⃣ ${type.emoji} ${type.label} (${type.hint})`,
  ).join('\n');

  return (
    `Quel est votre secteur d'activité ?\n\n` +
    `${options}\n\n` +
    `Tapez 1, 2 ou 3 pour continuer.`
  );
}

export function getActivityTypeHelpMessage(): string {
  const options = ACTIVITY_TYPES.map(
    (type, index) =>
      `**${index + 1}️⃣ ${type.label}** : ${type.hint}`,
  ).join('\n');

  return (
    `ℹ️ **Aide - Secteur d'activité**\n\n` +
    `${options}\n\n` +
    `Tapez le numéro correspondant (1, 2 ou 3).`
  );
}
