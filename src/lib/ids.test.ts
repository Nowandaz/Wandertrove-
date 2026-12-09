import { describe, expect, it } from 'vitest'
import { isUuid } from './ids'

describe('isUuid', () => {
  it('accepts database ids', () => {
    expect(isUuid('3f2b8c1e-9d4a-4b7c-8e21-0a1b2c3d4e5f')).toBe(true)
    expect(isUuid('3F2B8C1E-9D4A-4B7C-8E21-0A1B2C3D4E5F')).toBe(true)
  })
  it('rejects anything else', () => {
    for (const bad of ['', 'new', '123', '3f2b8c1e-9d4a-4b7c-8e21-0a1b2c3d4e5', "3f2b8c1e-9d4a-4b7c-8e21-0a1b2c3d4e5f' or 1=1"]) {
      expect(isUuid(bad)).toBe(false)
    }
  })
})
