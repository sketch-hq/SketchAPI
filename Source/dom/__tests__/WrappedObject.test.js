/* globals expect, test */

import { fromNative, Group, Shape } from '..'
import { throws } from '../../test-utils'

test('should keep the wrapped object in sketchObject', () => {
  const object = MSLayer.new()
  const wrapped = fromNative(object)
  expect(wrapped.sketchObject).toBe(object)
})

test('should expose the ID of the object', () => {
  const object = MSLayer.new()
  const wrapped = fromNative(object)
  expect(wrapped.id).toBe(String(object.objectID()))
})

test('should have _isWrappedObject set to true', () => {
  const object = MSLayer.new()
  const wrapped = fromNative(object)
  expect(wrapped._isWrappedObject).toBe(true)
})

test('should not assign dependencies that are absent from update()', () => {
  const group = new Group()
  const rect = new Shape({ parent: group })
  rect.update({ index: 0 })
  expect(rect.parent.id).toBe(group.id)
})

test('should ignore unknown properties in update()', () => {
  expect(throws(() => new Group({ notAProperty: 1 }))).toBe(false)
})
