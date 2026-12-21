import type { VisionType } from '../engine/vision.ts'

/** The kinds of color blindness the Vision view simulates, in plain words. */
export const VISION_TYPES: { id: VisionType; label: string; name: string; who: string; mixes: string }[] = [
  {
    id: 'deutan',
    label: 'Green-blind',
    name: 'Deuteranopia',
    who: 'The most common kind: green-weak or green-blind vision affects about 1 in 17 men.',
    mixes: 'reds, oranges, yellows and greens',
  },
  {
    id: 'protan',
    label: 'Red-blind',
    name: 'Protanopia',
    who: 'Red-weak or red-blind vision affects about 1 in 50 men. Reds also look darker.',
    mixes: 'reds, oranges, yellows and greens',
  },
  {
    id: 'tritan',
    label: 'Blue-blind',
    name: 'Tritanopia',
    who: 'Rare: fewer than 1 in 10,000 people, men and women alike.',
    mixes: 'blues with greens, and yellows with pinks',
  },
]
