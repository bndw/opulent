import { expect, it } from 'vitest'
import { join } from './join'

it('adds a space only where one is missing', () => {
  expect(join('', 'hello')).toBe('hello')
  expect(join('hello', '')).toBe('hello')
  expect(join('hello', 'there')).toBe('hello there')
  expect(join('hello ', 'there')).toBe('hello there')
  expect(join('hello', ', you')).toBe('hello, you')
  expect(join('hello\n', 'there')).toBe('hello\nthere')
})
