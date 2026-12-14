import { describe, expect, it } from 'vitest'
import { guideLabel } from './label'

describe('guideLabel', () => {
  it('says only "AI guide" for the built-in avatar', () => {
    expect(guideLabel(false)).toBe('AI guide')
  })
  it('uses the likeness disclosure when guide.glb is loaded', () => {
    expect(guideLabel(true)).toBe("AI guide with Thato's likeness. It is not Thato, and he did not write its words.")
  })
})
