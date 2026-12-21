import { describe, expect, it } from 'vitest'
import { operationMessage, problemMessage, safeNext } from './errors'

describe('safeNext', () => {
  it.each([['/movimientos?x=1', '/movimientos?x=1'], [null, '/'], ['//evil.com', '/'], ['https://evil.com', '/'], ['/\\evil.com', '/'], ['', '/']])('%s -> %s', (i, o) => expect(safeNext(i)).toBe(o))
})

describe('messages', () => {
  it('reads ProblemDetails detail, with friendly 429 and fallback', async () => {
    expect(await problemMessage(Response.json({ detail: 'Código incorrecto' }, { status: 401 }))).toBe('Código incorrecto')
    expect(await problemMessage(new Response('', { status: 429 }))).toMatch(/Demasiados intentos/)
    expect(await problemMessage(new Response('nope', { status: 500 }))).toMatch(/Algo salió mal/)
  })

  it('decodes the URL-encoded operation message', () => {
    expect(operationMessage(new Response('', { headers: { 'x-operation-message': 'Contrase%C3%B1a%20actualizada' } }))).toBe('Contraseña actualizada')
    expect(operationMessage(new Response(''))).toBeUndefined()
  })
})
