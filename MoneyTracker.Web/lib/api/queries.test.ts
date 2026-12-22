import { describe, expect, it } from 'vitest'
import { OFFLINE_ERROR } from './errors'
import { send, unwrap } from './queries'

describe('unwrap and send', () => {
  it('replace the browser error with a message for people', async () => {
    await expect(unwrap(Promise.reject(new TypeError('Failed to fetch')))).rejects.toThrow(OFFLINE_ERROR)
    await expect(send(Promise.reject(new TypeError('Failed to fetch')))).rejects.toThrow(OFFLINE_ERROR)
  })
})
