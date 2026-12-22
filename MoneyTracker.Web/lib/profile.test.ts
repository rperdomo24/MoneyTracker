import { describe, expect, it } from 'vitest'
import { validatePassword } from './profile'

describe('validatePassword', () => {
  it('accepts a strong, confirmed, different password', () => expect(validatePassword('Vieja12345', 'Nueva12345x', 'Nueva12345x')).toEqual({}))
  it('asks for the current password', () => expect(validatePassword('', 'Nueva12345x', 'Nueva12345x').current).toBeDefined())
  it('applies the API rules', () => {
    expect(validatePassword('a', 'Corta1', 'Corta1').next).toMatch(/10 caracteres/)
    expect(validatePassword('a', 'sinmayuscula123', 'sinmayuscula123').next).toMatch(/mayúscula/)
    expect(validatePassword('a', 'SINMINUSCULA123', 'SINMINUSCULA123').next).toMatch(/minúscula/)
    expect(validatePassword('a', 'SinNumeroAqui', 'SinNumeroAqui').next).toMatch(/número/)
  })
  it('rejects the same password and a bad confirmation', () => {
    expect(validatePassword('Misma12345x', 'Misma12345x', 'Misma12345x').next).toMatch(/distinta/)
    expect(validatePassword('a', 'Nueva12345x', 'Otra12345xx').confirm).toMatch(/no coinciden/)
  })
})
