/* globals expect, test */
import { base64Image, throws } from '../../../test-utils'
import { Style, Group, ShapePath } from '../..'

test('should set the fills', () => {
  // setting the fills after creation
  const style = new Style()
  style.fills = ['#11223344', '#1234']
  expect(style.sketchObject.fills().count()).toBe(2)

  // setting the fills during creation
  const style2 = new Style({
    fills: ['#11223344', '#1234'],
  })
  expect(style2.sketchObject.fills().count()).toBe(2)

  // setting the fills as an array of object
  const style3 = new Style({
    fills: [
      {
        color: '#11223344',
        thickness: 30,
      },
      {
        color: '#1234',
        fillType: Style.FillType.Color,
      },
    ],
  })
  expect(style3.sketchObject.fills().count()).toBe(2)

  // should still work with `Fill.type`
  const style4 = new Style({
    fills: [
      {
        color: '#1234',
        fill: Style.FillType.Color,
      },
    ],
  })
  expect(style4.sketchObject.fills().count()).toBe(1)
})
;['wrapped', 'native'].forEach((kind) => {
  test(`should copy repeated ${kind} fills without changing other fills`, () => {
    const style = new Style({
      fills: [
        {
          fillType: Style.FillType.Gradient,
          blendingMode: Style.BlendingMode.Multiply,
          gradient: {
            stops: [
              { position: 0, color: '#ff00007f' },
              { position: 1, color: '#00ff00ff' },
            ],
          },
        },
        '#11223344',
      ],
    })
    const [fill, unaffected] = style.fills
    const originalID = String(fill.sketchObject.objectID())
    const unaffectedID = String(unaffected.sketchObject.objectID())
    const value = kind === 'native' ? fill.sketchObject : fill

    style.fills = [value, value, unaffected, value]

    const fills = style.fills
    const ids = fills.map((item) => String(item.sketchObject.objectID()))
    expect(new Set(ids).size).toBe(4)
    expect(ids[0]).toBe(originalID)
    expect(ids[2]).toBe(unaffectedID)
    expect(fills[1].toJSON()).toEqual(fill.toJSON())
    expect(fills[3].toJSON()).toEqual(fill.toJSON())

    fills[1].gradient.stops[0].color = '#0000ffff'
    expect(fills[0].gradient.stops[0].color).toBe('#ff00007f')
  })
})

test('should fill a range with distinct native fills and return the same array', () => {
  const style = new Style({
    fills: ['#11223344', '#55667788', '#99aabbcc', '#ddeeffff'],
  })
  const fills = style.fills
  const originalIDs = fills.map((fill) => String(fill.sketchObject.objectID()))

  expect(fills.fill(fills[0], 1, -1)).toBe(fills)

  const ids = style.fills.map((fill) => String(fill.sketchObject.objectID()))
  expect(new Set(ids).size).toBe(4)
  expect(ids[0]).toBe(originalIDs[0])
  expect(ids[3]).toBe(originalIDs[3])
  expect(style.fills.map((fill) => fill.color)).toEqual([
    '#11223344',
    '#11223344',
    '#11223344',
    '#ddeeffff',
  ])

  expect(fills.fill(fills[0])).toBe(fills)
  expect(style.fills.map((fill) => fill.color)).toEqual(
    Array(4).fill('#11223344')
  )
  expect(
    new Set(style.fills.map((fill) => String(fill.sketchObject.objectID())))
      .size
  ).toBe(4)
})

test('should preserve fill IDs when reversing and sorting', () => {
  const style = new Style({ fills: ['#11223344', '#55667788', '#99aabbcc'] })
  const fills = style.fills
  const ids = fills.map((fill) => String(fill.sketchObject.objectID()))

  fills.reverse()
  expect(
    style.fills.map((fill) => String(fill.sketchObject.objectID()))
  ).toEqual([ids[2], ids[1], ids[0]])

  fills.sort((a, b) => a.color.localeCompare(b.color))
  expect(
    style.fills.map((fill) => String(fill.sketchObject.objectID()))
  ).toEqual(ids)
})

test('should return the stored fills after filling', () => {
  const style = new Style({ fills: ['#11223344', '#55667788', '#99aabbcc'] })
  const fills = style.fills
  const id = (fill) => String(fill.sketchObject.objectID())

  fills.fill(fills[0], 1)
  expect(fills.map(id)).toEqual(style.fills.map(id))

  fills[1].color = '#000000ff'
  expect(style.fills.map((fill) => fill.color)).toEqual([
    '#11223344',
    '#000000ff',
    '#11223344',
  ])
})

test('should get the fills', () => {
  const style = new Style()
  style.fills = ['#11223344', '#1234']
  expect(style.fills.map((f) => f.toJSON())).toEqual([
    {
      color: '#11223344',
      fillType: 'Color',
      blendingMode: 'Normal',
      enabled: true,
      gradient: {
        gradientType: 'Linear',
        from: { x: 0.5, y: 0 },
        to: { x: 0.5, y: 1 },
        aspectRatio: 0,
        stops: [
          { position: 0, color: '#ffffffff' },
          { position: 1, color: '#000000ff' },
        ],
        colorInterpolation: 'RGB',
      },
      pattern: { patternType: 'Fill', image: null, tileScale: 1 },
    },
    {
      color: '#11223344',
      fillType: 'Color',
      blendingMode: 'Normal',
      enabled: true,
      gradient: {
        gradientType: 'Linear',
        from: { x: 0.5, y: 0 },
        to: { x: 0.5, y: 1 },
        aspectRatio: 0,
        stops: [
          { position: 0, color: '#ffffffff' },
          { position: 1, color: '#000000ff' },
        ],
        colorInterpolation: 'RGB',
      },
      pattern: { patternType: 'Fill', image: null, tileScale: 1 },
    },
  ])
})

test('should use the correct default fill color for Frames', (_context, document) => {
  const canvasFrame = new Group.Frame({
    parent: document.selectedPage,
    style: {
      fills: [
        {
          fillType: Style.FillType.Color,
        },
      ],
    },
  })
  const nestedFrame = new Group.Frame({
    parent: canvasFrame,
    style: {
      fills: [
        {
          fillType: Style.FillType.Color,
        },
      ],
    },
  })
  const shape = new ShapePath({
    style: {
      fills: [
        {
          fillType: Style.FillType.Color,
        },
      ],
    },
  })

  expect(canvasFrame.style.fills[0].color).toBe('#ffffffff')
  expect(nestedFrame.style.fills[0].color).not.toBe('#ffffffff')
  expect(shape.style.fills[0].color).not.toBe(canvasFrame.style.fills[0].color)
  expect(shape.style.fills[0].color).not.toBe(nestedFrame.style.fills[0].color)
})

test('should set the pattern', () => {
  const style = new Style()
  style.fills = [
    {
      fillType: 'Pattern',
      pattern: {
        patternType: 'Fit',
        image: {
          base64: base64Image,
        },
        tileScale: 2,
      },
    },
  ]
  expect(style.fills[0].fill).toBe('Pattern')
  expect(style.fills[0].pattern.patternType).toBe('Fit')
  expect(style.fills[0].pattern.tileScale).toBe(2)
  expect(style.fills[0].pattern.image.type).toBe('ImageData')
})

test('should set and get blending mode', () => {
  const style = new Style({ blendingMode: Style.BlendingMode.Multiply })
  style.fills = [
    {
      fillType: Style.FillType.Color,
      color: '#aabbccff',
      blendingMode: Style.BlendingMode.HardLight,
    },
    {
      fillType: Style.FillType.Color,
      color: '#ffccbbaa',
      blendingMode: Style.BlendingMode.Exclusion,
    },
  ]
  expect(style.fills[0].blendingMode).toBe(Style.BlendingMode.HardLight)
  expect(style.fills[1].blendingMode).toBe(Style.BlendingMode.Exclusion)

  style.fills[0].blendingMode = Style.BlendingMode.Difference
  style.fills[1].blendingMode = Style.BlendingMode.Luminosity
  style.blendingMode = Style.BlendingMode.Hue

  expect(style.fills[0].blendingMode).toBe(Style.BlendingMode.Difference)
  expect(style.fills[1].blendingMode).toBe(Style.BlendingMode.Luminosity)
})

test('should set and get gradient property', () => {
  const style = new Style({
    fills: [
      {
        fillType: Style.FillType.Color,
        color: '#000000ff',
      },
    ],
  })
  expect(style.fills[0].fillType).toBe(Style.FillType.Color)

  style.fills[0].fillType = Style.FillType.Gradient
  style.fills[0].gradient = {
    gradientType: Style.GradientType.Linear,
    from: { x: 0, y: 0 },
    to: { x: 1, y: 1 },
    stops: [
      { position: 0, color: '#ff00007f' },
      { position: 1, color: '#00ff00ff' },
    ],
  }

  expect(style.fills[0].gradient.toJSON()).toEqual({
    gradientType: Style.GradientType.Linear,
    from: { x: 0, y: 0 },
    to: { x: 1, y: 1 },
    aspectRatio: 0,
    stops: [
      { position: 0, color: '#ff00007f' },
      { position: 1, color: '#00ff00ff' },
    ],
    colorInterpolation: 'RGB',
  })
})

test('should only return regular fills', () => {
  const style = new Style({
    fills: [
      {
        fillType: Style.FillType.Color,
        color: '#aa00ccff',
      },
      {
        fillType: Style.FillType.Color,
        color: '#00bb00ff',
      },
    ],
  })

  expect(style.fills.length).toBe(2)
  expect(style.tint).toBeUndefined()

  style.fills[0].sketchObject.setLayeringType(1) // Make it a tint fill

  expect(style.fills.length).toBe(1)
  expect(style.tint).toBeDefined()
})

test('should set, get, and remove tint', () => {
  const style = new Style({
    fills: [
      {
        fillType: Style.FillType.Color,
        color: '#aa00ccff',
      },
    ],
  })

  expect(style.fills.length).toBe(1)
  expect(style.tint).toBeUndefined()

  style.tint = {
    fillType: Style.FillType.Gradient, // will be ignored
    color: '#00bb00ff',
  }

  expect(style.fills.length).toBe(1)
  expect(style.tint.color).toBe('#00bb00ff')
  expect(style.tint.fillType).toBe(Style.FillType.Color)

  style.tint = null

  expect(style.fills.length).toBe(1)
  expect(style.tint).toBeUndefined()
})

test('should only add a tint to layers that support one', (_context, document) => {
  const frame = new Group.Frame({
    parent: document.selectedPage,
    style: { tint: { color: '#00bb00ff' } },
  })
  const shape = new ShapePath({
    parent: frame,
    style: { tint: { color: '#00bb00ff' } },
  })

  expect(frame.style.tint.color).toBe('#00bb00ff')
  expect(shape.style.tint).toBeUndefined()
})

test('should set and get color swatch as tint', (_context, document) => {
  document.swatches = [
    {
      name: 'Safety Orange',
      color: '#ff6600',
    },
    {
      name: 'Just Green',
      color: '#00ff00',
    },
    {
      name: 'Bright Blue',
      color: '#0000ff',
    },
  ]
  const swatch1 = document.swatches[0]
  const swatch2 = document.swatches[1]
  const swatch3 = document.swatches[2]

  // Make sure this host layer is actually part of the same document as the swatch itself
  document.selectedPage.layers = [
    new Group.Frame({
      style: {
        tint: {
          color: swatch1.referencingColor,
        },
      },
    }),
    new Group.Frame({
      style: {
        tint: {
          swatch: swatch2,
          color: '#11223344', // should be ignored
        },
      },
    }),
    new Group.Frame({
      style: {
        tint: {
          color: '#11223344', // will be replaced with the swatch color
        },
      },
    }),
  ]

  let layer1 = document.selectedPage.layers[0]
  expect(layer1.style.tint.swatch).toBeDefined()
  expect(layer1.style.tint.swatch.id).toBe(swatch1.id)
  expect(layer1.style.tint.swatch.name).toBe(swatch1.name)
  expect(layer1.style.tint.swatch.color).toBe(swatch1.color)
  expect(layer1.style.tint.color).toBe(swatch1.color)

  let layer2 = document.selectedPage.layers[1]
  expect(layer2.style.tint.swatch).toBeDefined()
  expect(layer2.style.tint.swatch.id).toBe(swatch2.id)
  expect(layer2.style.tint.swatch.name).toBe(swatch2.name)
  expect(layer2.style.tint.swatch.color).toBe(swatch2.color)
  expect(layer2.style.tint.color).toBe(swatch2.color)

  let layer3 = document.selectedPage.layers[2]
  expect(layer3.style.tint.swatch).toBeUndefined()

  layer3.style.tint.swatch = swatch3
  expect(layer3.style.tint.swatch).toBeDefined()
  expect(layer3.style.tint.swatch.id).toBe(swatch3.id)
  expect(layer3.style.tint.swatch.name).toBe(swatch3.name)
  expect(layer3.style.tint.swatch.color).toBe(swatch3.color)
  expect(layer3.style.tint.color).toBe(swatch3.color)
})

test('should get color swatch', (_context, document) => {
  document.swatches = [
    {
      name: 'Safety Orange',
      color: '#ff6600',
    },
  ]
  const swatch = document.swatches[0]

  // Make sure this host layer is actually part of the same document as the swatch itself
  document.selectedPage.layers = [
    {
      type: 'ShapePath',
      style: {
        fills: [
          {
            fillType: Style.FillType.Color,
            color: swatch.referencingColor,
          },
        ],
      },
    },
  ]

  let layer = document.selectedPage.layers[0]
  expect(layer.style.fills[0].swatch).toBeDefined()
  expect(layer.style.fills[0].swatch.name).toBe(swatch.name)
  expect(layer.style.fills[0].swatch.color).toBe(swatch.color)
  expect(layer.style.fills[0].color).toBe(swatch.color)
})

test('should set color swatch', (_context, document) => {
  document.swatches = [
    {
      name: 'Safety Orange',
      color: '#ff6600',
    },
  ]

  // Make sure this host layer is actually part of the same document as the swatch itself
  document.selectedPage.layers = [
    {
      type: 'ShapePath',
      style: {
        fills: [
          {
            fillType: Style.FillType.Color,
            color: '#11223344', // will be replaced with the swatch color
          },
        ],
      },
    },
  ]

  let layer = document.selectedPage.layers[0]
  expect(layer.style.fills[0].swatch).toBeUndefined()

  const swatch = document.swatches[0]
  layer.style.fills[0].swatch = swatch
  expect(layer.style.fills[0].swatch).toBeDefined()
  expect(layer.style.fills[0].swatch.name).toBe(swatch.name)
  expect(layer.style.fills[0].swatch.color).toBe(swatch.color)
  expect(layer.style.fills[0].color).toBe(swatch.color)
})

test('should assign swatch directly', (_context, document) => {
  document.swatches = [
    {
      name: 'Safety Orange',
      color: '#ff6600',
    },
  ]
  const swatch = document.swatches[0]

  // Make sure this host layer is actually part of the same document as the swatch itself
  document.selectedPage.layers = [
    {
      type: 'ShapePath',
      style: {
        fills: [
          {
            fillType: Style.FillType.Color,
            swatch: swatch,
            color: '##11223344', // should be ignored
          },
        ],
      },
    },
  ]
  let layer = document.selectedPage.layers[0]

  expect(layer.style.fills[0].swatch).toBeDefined()
  expect(layer.style.fills[0].swatch.id).toBe(swatch.id)
  expect(layer.style.fills[0].swatch.name).toBe(swatch.name)
  expect(layer.style.fills[0].swatch.color).toBe(swatch.color)
  expect(layer.style.fills[0].color).toBe(swatch.color)
})

const fillKinds = (style) =>
  Array.from(style.sketchObject.fills()).map((fill) =>
    Number(fill.layeringType())
  )

test('should keep the tint and backdrop fill when setting fills', () => {
  const style = new Style({ fills: ['#ff0000ff', '#00ff00ff'] })
  style.tint = { color: '#0000ffff' }
  // Add a backdrop fill, as the prototyping inspector does for overlays
  style.sketchObject.addStylePartOfType(2)
  expect(fillKinds(style)).toEqual([0, 0, 1, 2])

  const { fills } = style
  style.fills = fills
  style.fills.reverse()
  style.fills.sort(() => 0)
  style.fills.fill(style.fills[0])
  style.fills = ['#123456ff']

  expect(fillKinds(style)).toEqual([0, 1, 2])
  expect(style.fills.map((fill) => fill.color)).toEqual(['#123456ff'])
  expect(style.tint.color).toBe('#0000ffff')
})

test('should index regular fills only when adding and removing fills', () => {
  const style = new Style({ fills: ['#ff0000ff'] })
  style.tint = { color: '#0000ffff' }
  // Add a fill after the tint, so the native list is [fill, tint, fill]
  style.sketchObject.addStylePartOfType(0)
  style.fills[1].color = '#00ff00ff'
  expect(fillKinds(style)).toEqual([0, 1, 0])

  style.fills.splice(1, 0, '#123456ff')
  expect(style.fills.map((fill) => fill.color)).toEqual([
    '#ff0000ff',
    '#123456ff',
    '#00ff00ff',
  ])

  expect(style.fills.pop().color).toBe('#00ff00ff')
  expect(style.fills.map((fill) => fill.color)).toEqual([
    '#ff0000ff',
    '#123456ff',
  ])
  expect(style.tint.color).toBe('#0000ffff')
})

const fillIDs = (style) =>
  Array.from(style.sketchObject.fills()).map((fill) => String(fill.objectID()))

test('should store a tint or backdrop fill passed to fills as a regular fill', (_context, document) => {
  const other = new Group.Frame({
    parent: document.selectedPage,
    style: { tint: { color: '#ff0000ff' } },
  })
  const { style } = new Group.Frame({
    parent: document.selectedPage,
    style: { fills: ['#ffffffff'], tint: { color: '#0000ffff' } },
  })
  // Add a backdrop fill, as the prototyping inspector does for overlays
  const backdrop = style.sketchObject.addStylePartOfType(2)

  style.fills = [style.tint, other.style.tint]
  style.fills.push(backdrop)

  expect(fillKinds(style)).toEqual([0, 0, 0, 1, 2])
  expect(new Set(fillIDs(style)).size).toBe(5)
  expect(style.fills.slice(0, 2).map((fill) => fill.color)).toEqual([
    '#0000ffff',
    '#ff0000ff',
  ])
  expect(style.tint.color).toBe('#0000ffff')
  expect(other.style.tint.color).toBe('#ff0000ff')
})

test('should not add a tint to a shape through its fills', (_context, document) => {
  const frame = new Group.Frame({
    parent: document.selectedPage,
    style: { tint: { color: '#ff0000ff' } },
  })
  const shape = new ShapePath({
    parent: frame,
    style: { fills: ['#ffffffff'] },
  })

  shape.style.fills.push(frame.style.tint)

  expect(fillKinds(shape.style)).toEqual([0, 0])
  expect(shape.style.fills.map((fill) => fill.color)).toEqual([
    '#ffffffff',
    '#ff0000ff',
  ])
  expect(frame.style.tint.color).toBe('#ff0000ff')
})

const tintCount = (style) =>
  fillKinds(style).filter((kind) => kind === 1).length

test('should ignore unknown and undefined tint properties', (_context, document) => {
  const { style } = new Group.Frame({ parent: document.selectedPage })

  style.tint = { color: '#ff0000ff', swatch: undefined, thickness: 2 }
  expect(style.tint.color).toBe('#ff0000ff')

  style.tint = { color: undefined, enabled: false }
  expect(style.tint.color).toBe('#ff0000ff')
  expect(style.tint.enabled).toBe(false)

  style.tint = null
  style.tint = { color: undefined, enabled: true }
  expect(style.tint.enabled).toBe(true)
  expect(tintCount(style)).toBe(1)
})

test('should not add a tint when setting it fails', (_context, document) => {
  const { style } = new Group.Frame({ parent: document.selectedPage })

  expect(
    throws(() => {
      style.tint = { color: 42 }
    })
  ).toBe(true)
  expect(style.tint).toBeUndefined()
})

test('should copy a fill from another layer as the tint', (_context, document) => {
  const source = new Group.Frame({
    parent: document.selectedPage,
    style: {
      fills: [{ color: '#00ff00ff', fillType: Style.FillType.Gradient }],
      tint: { color: '#ff0000ff' },
    },
  })
  const { style } = new Group.Frame({
    parent: document.selectedPage,
    style: { tint: { color: '#0000ffff' } },
  })
  const id = (fill) => String(fill.sketchObject.objectID())

  style.tint = source.style.tint
  expect(style.tint.color).toBe('#ff0000ff')
  expect(id(style.tint)).not.toBe(id(source.style.tint))
  expect(tintCount(style)).toBe(1)

  style.tint = source.style.fills[0].sketchObject
  expect(style.tint.color).toBe('#00ff00ff')
  expect(style.tint.fillType).toBe(Style.FillType.Color)
  expect(tintCount(style)).toBe(1)
  expect(source.style.fills.length).toBe(1)
  expect(source.style.tint.color).toBe('#ff0000ff')
})
