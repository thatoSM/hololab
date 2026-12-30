/** Which picture size to use. 2K always loads first; this is what it swaps to afterwards. */
export type Tier = '2k' | '4k' | '8k'

export function pickTier({ maxTexture, lowData, reduced, screenWidth }: { maxTexture: number; lowData: boolean; reduced: boolean; screenWidth: number }): Tier {
  if (lowData || maxTexture < 4096) return '2k'
  // 8K day and night need about 350 MB of graphics memory: not for phones or a struggling machine.
  if (!reduced && maxTexture >= 8192 && screenWidth >= 1000) return '8k'
  return '4k'
}

/** Only the day and night pictures exist at 8K; relief and water stay at 4K. */
export function textureUrl(base: string, name: 'day' | 'night' | 'brc' | 'wat', tier: Tier): string {
  const t = tier === '8k' && (name === 'brc' || name === 'wat') ? '4k' : tier
  return `${base}earth/${name}_${t}.${name === 'brc' ? 'jpg' : 'webp'}`
}
