import type { Agent, Appearance } from "@/lib/types";

export type PortraitAgent = Pick<Agent, "name" | "kind"> & Partial<Pick<Agent, "isHead">>;

const plush = ["nova", "sana", "lina", "rhea", "kofi"] as const;

/** Art is only a visual skin; it never changes a workspace companion's name or role. */
export function companionPortrait(look: Appearance, agent?: PortraitAgent, identity = ""): string {
  const name = agent?.name.trim().toLowerCase();
  const named = plush.find(slug => slug === name);
  if (named) return `/hero-companions/${named}.webp`;

  // Use the real agent ID once assigned. Appearance changes then affect the
  // avatar's frame without changing the plush assigned to that identity.
  const key = identity || name || `${look.color}:${look.head}:${look.eyes}:${look.accessory}`;
  let hash = 2166136261;
  for (const character of key) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return `/hero-companions/${plush[hash % plush.length]}.webp`;
}
