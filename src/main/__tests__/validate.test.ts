import { describe, it, expect } from 'vitest'
import { isTrustedUrl } from '../validate'

const prod = { indexFileUrl: 'file:///app/out/renderer/index.html' }
const dev = { rendererUrl: 'http://localhost:5173', indexFileUrl: prod.indexFileUrl }

describe('isTrustedUrl', () => {
  it('accepts only the expected renderer page', () => {
    expect(isTrustedUrl('file:///app/out/renderer/index.html', prod)).toBe(true)
    expect(isTrustedUrl('file:///app/out/renderer/index.html#/x', prod)).toBe(true)
    expect(isTrustedUrl('file:///etc/passwd', prod)).toBe(false)
    expect(isTrustedUrl('https://evil.com', prod)).toBe(false)
    expect(isTrustedUrl('', prod)).toBe(false)
    expect(isTrustedUrl(undefined, prod)).toBe(false)
  })
  it('dev compares origin exactly (no prefix match)', () => {
    expect(isTrustedUrl('http://localhost:5173/', dev)).toBe(true)
    expect(isTrustedUrl('http://localhost:5173.evil.com/', dev)).toBe(false)
    expect(isTrustedUrl('file:///app/out/renderer/index.html', dev)).toBe(false)
  })
})
