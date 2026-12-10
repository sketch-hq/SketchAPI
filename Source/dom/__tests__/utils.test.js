/* globals expect, test */
// Created by Hamish McNeill
import { Group, ShapePath } from '..'
import { throws } from '../../test-utils'

test('should sort layers with a comparator and return the same array', (_context, document) => {
  const group = new Group({
    parent: document.selectedPage,
    layers: ['C', 'A', 'B'].map((name) => new ShapePath({ name })),
  })
  const layers = group.layers

  expect(layers.sort((a, b) => a.name.localeCompare(b.name))).toBe(layers)
  expect(group.layers.map((layer) => layer.name)).toEqual(['A', 'B', 'C'])
  expect(
    layers
      .sort((a, b) => b.name.localeCompare(a.name))
      .map((layer) => layer.name)
  ).toEqual(['C', 'B', 'A'])
  expect(group.layers.map((layer) => layer.name)).toEqual(['C', 'B', 'A'])
})

test('should reverse layers and return the same array', (_context, document) => {
  const group = new Group({
    parent: document.selectedPage,
    layers: ['A', 'B', 'C'].map((name) => new ShapePath({ name })),
  })
  const layers = group.layers

  expect(layers.reverse()).toBe(layers)
  expect(group.layers.map((layer) => layer.name)).toEqual(['C', 'B', 'A'])
})

test('should reject filling layers with one layer and leave them unchanged', (_context, document) => {
  const group = new Group({
    parent: document.selectedPage,
    layers: ['A', 'B', 'C'].map((name) => new ShapePath({ name })),
  })
  const layers = group.layers
  const ids = layers.map((layer) => layer.id)

  expect(throws(() => layers.fill(layers[0], 1))).toBe(true)
  expect(group.layers.map((layer) => layer.id)).toEqual(ids)
  expect(layers.map((layer) => layer.id)).toEqual(ids)
  ids.forEach((id) => {
    expect(document.getLayerWithID(id)).toBeDefined()
  })
})
