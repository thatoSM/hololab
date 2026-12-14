/** Disclosure label under the guide. The likeness wording appears only when a custom guide.glb is in use. */
export function guideLabel(hasCustomModel: boolean): string {
  return hasCustomModel
    ? "AI guide with Thato's likeness. It is not Thato, and he did not write its words."
    : 'AI guide'
}
