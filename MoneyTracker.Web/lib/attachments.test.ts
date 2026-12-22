import { describe, expect, it } from 'vitest'
import { checkFile, formatSize, MAX_FILE_BYTES } from './attachments'

describe('checkFile', () => {
  it('accepts an image or PDF under the limits', () => {
    expect(checkFile({ type: 'image/png', size: 1000 }, 0)).toBeNull()
    expect(checkFile({ type: 'application/pdf', size: MAX_FILE_BYTES }, 4)).toBeNull()
  })
  it('rejects other types, big files and a sixth attachment', () => {
    expect(checkFile({ type: 'text/plain', size: 10 }, 0)).toMatch(/imágenes o PDF/)
    expect(checkFile({ type: '', size: 10 }, 0)).toMatch(/imágenes o PDF/)
    expect(checkFile({ type: 'image/png', size: MAX_FILE_BYTES + 1 }, 0)).toMatch(/10 MB/)
    expect(checkFile({ type: 'image/png', size: 10 }, 5)).toMatch(/Máximo 5/)
  })
})

describe('formatSize', () => {
  it('uses B, KB and MB with Spanish decimals', () => {
    expect(formatSize(512)).toBe('512 B')
    expect(formatSize(1536)).toBe('1,5 KB')
    expect(formatSize(3 * 1024 * 1024)).toBe('3 MB')
  })
})
