import { describe, expect, it } from 'vitest'
import { coverCrop, validateAvatarFile } from './avatar'

describe('coverCrop', () => {
  it('centres a landscape image', () => {
    expect(coverCrop(400, 200)).toEqual({ sx: 100, sy: 0, side: 200 })
  })
  it('centres a portrait image', () => {
    expect(coverCrop(200, 600)).toEqual({ sx: 0, sy: 200, side: 200 })
  })
  it('keeps a square as is', () => {
    expect(coverCrop(300, 300)).toEqual({ sx: 0, sy: 0, side: 300 })
  })
})

describe('validateAvatarFile', () => {
  it('accepts normal images', () => {
    expect(validateAvatarFile({ type: 'image/jpeg', size: 2_000_000 })).toBeNull()
  })
  it('rejects other file types and huge files', () => {
    expect(validateAvatarFile({ type: 'application/pdf', size: 1000 })).not.toBeNull()
    expect(validateAvatarFile({ type: 'image/png', size: 11 * 1024 * 1024 })).not.toBeNull()
  })
})
