export interface CategoryDefinition {
  slug: string;
  name: string;
  description: string;
  emoji: string;
}

export const CATEGORIES: CategoryDefinition[] = [
  {
    slug: "most-cryptic",
    name: "Most Cryptic",
    description: "Message is incomprehensible or wildly vague given the diff size",
    emoji: "🔮",
  },
  {
    slug: "most-desperate",
    name: "Most Desperate",
    description: "Conveys frustration, exhaustion, or pleading",
    emoji: "😫",
  },
  {
    slug: "3am-energy",
    name: "3am Energy",
    description: "Chaotic, unhinged, sleep-deprived vibes",
    emoji: "🌙",
  },
  {
    slug: "brutally-honest",
    name: "Brutally Honest",
    description: "Blunt admission of bad practices or uncertainty",
    emoji: "💀",
  },
  {
    slug: "lazy",
    name: "Lazy",
    description: "Minimal effort message for a significant change",
    emoji: "🦥",
  },
  {
    slug: "overengineered-message",
    name: "Overengineered Message",
    description: "The message is more complex than the change warrants",
    emoji: "🏗️",
  },
  {
    slug: "passive-aggressive",
    name: "Passive Aggressive",
    description: "Subtle blame, sarcasm, or grudging compliance",
    emoji: "😤",
  },
];
