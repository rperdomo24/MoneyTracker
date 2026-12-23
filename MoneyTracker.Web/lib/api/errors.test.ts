import { describe, expect, it } from 'vitest'
import { operationMessage, problemMessage, safeNext, translate } from './errors'

describe('safeNext', () => {
  it.each([['/movimientos?x=1', '/movimientos?x=1'], [null, '/'], ['//evil.com', '/'], ['https://evil.com', '/'], ['/\\evil.com', '/'], ['', '/'], ['/\t/evil.com', '/'], ['/\n/evil.com', '/'], ['/\r/evil.com', '/'], ['/a\\..\\evil.com', '/'], ['/.//evil.com', '/'], ['//', '/']])('%s -> %s', (i, o) => expect(safeNext(i)).toBe(o))
})

describe('messages', () => {
  it('reads ProblemDetails detail, with friendly 429 and fallback', async () => {
    expect(await problemMessage(Response.json({ detail: 'Código incorrecto' }, { status: 401 }))).toBe('Código incorrecto')
    expect(await problemMessage(new Response('', { status: 429 }))).toMatch(/Demasiados intentos/)
    expect(await problemMessage(new Response('nope', { status: 500 }))).toMatch(/Algo salió mal/)
  })

  it('translates known API messages and leaves unknown ones', async () => {
    expect(await problemMessage(Response.json({ detail: 'Invalid email or password.' }, { status: 401 }))).toBe('Correo o contraseña incorrectos.')
    expect(await problemMessage(Response.json({ detail: 'Something new' }, { status: 400 }))).toBe('Something new')
    expect(operationMessage(new Response('', { headers: { 'x-operation-message': 'Verification%20code%20expired.' } }))).toMatch(/venció/)
  })

  it('decodes the URL-encoded operation message', () => {
    expect(operationMessage(new Response('', { headers: { 'x-operation-message': 'Contrase%C3%B1a%20actualizada' } }))).toBe('Contraseña actualizada')
    expect(operationMessage(new Response(''))).toBeUndefined()
  })
})

describe('translate', () => {
  it('translates messages that carry a value or arrive joined, and leaves unknown ones alone', () => {
    expect(translate('Please wait 16 seconds before requesting another code.')).toBe('Espera 16 segundos antes de pedir otro código.')
    expect(translate('Email is required. Password is required.')).toBe('Escribe tu correo. Escribe tu contraseña.')
    expect(translate('Something new.')).toBe('Something new.')
  })
})
