/* globals expect, test */
import { canBeLogged } from '../../../test-utils'
import { Text, Rectangle } from '../..'

test('should create a Text layer', () => {
  const text = new Text()
  expect(text.type).toBe('Text')
  canBeLogged(text, Text)
})

test('should be able to change the text value', () => {
  const text = new Text({ text: 'blah' })
  expect(text.text).toBe('blah')
  text.text = 'doodah'
  expect(text.text).toBe('doodah')
})

test('should adjust its size to the string with `adjustToFit`', () => {
  const text = new Text({
    text: 'blah',
    frame: new Rectangle(10, 10, 1000, 1000),
  })
  text.adjustToFit()
  expect(text.frame).toEqual(new Rectangle(10, 10, 23, 14))
})

test('should change the text alignment', () => {
  const text = new Text({
    text: 'blah',
    frame: new Rectangle(10, 10, 1000, 1000),
  })

  // default to left
  expect(text.style.alignment).toBe(Text.Alignment.left)

  // TextAlignmentMap/TextAlignmentReverseMap are private APIs. Test API
  // the way users would set them instead using raw values.
  const map = {
    left: 'left', // Visually left aligned
    right: 'right', // Visually right aligned
    center: 'center', // Visually centered
    justified: 'justified', // Fully-justified. The last line in a paragraph is natural-aligned.
    natural: 'natural', // Indicates the default alignment for script
  }

  // The 'natural' aligment defaults to left and is therefore specifically
  // included in the expectation.
  Object.keys(Text.Alignment).forEach((key) => {
    // test setting by name
    text.style.alignment = key
    expect(text.style.alignment).toBe(
      Text.Alignment[key] === 'natural' ? 'left' : Text.Alignment[key]
    )

    // test setting by value
    text.style.alignment = map[key]
    expect(text.style.alignment).toBe(
      Text.Alignment[key] === 'natural' ? 'left' : Text.Alignment[key]
    )
  })
})

test('should change the line spacing behavior', () => {
  const text = new Text({
    text: 'blah',
    frame: new Rectangle(10, 10, 1000, 1000),
  })

  // the default will change over time as we improve behaviour.  default is always "newest"
  // and right now thats what we're calling 'natural' - see the map below for an explanation.
  //
  // Note that there is a change, currently under feature flag, that will change the default
  // to `system` #38929. Once the feature flag is removed, we should update this expectation.
  expect(text.lineSpacing).toBe(Text.LineSpacing.natural)

  // TextLineSpacingBehaviourMap is private API.
  const TextLineSpacingBehaviourMap = {
    variable: 1, // Uses min & max line height on paragraph style
    constantBaseline: 2, // Uses MSConstantBaselineTypesetter for fixed line height
    natural: 3, // Uses MSConstantBaselineTypesetter for fixed line heights, and MSEmojiAwareLayoutManagerDelegate for natural line heights
    system: 4, // Natural, but uses MSConstantBaselineTypesetter with Apple-supplied baseline values instead of calculating our own
  }

  Object.keys(Text.LineSpacing).forEach((key) => {
    // test setting by name
    text.lineSpacing = key
    expect(text.lineSpacing).toBe(Text.LineSpacing[key])

    // test setting by value
    text.lineSpacing = TextLineSpacingBehaviourMap[key]
    expect(text.lineSpacing).toBe(Text.LineSpacing[key])
  })
})

test('should fix the width', () => {
  const text = new Text({
    text: 'blah',
    frame: new Rectangle(10, 10, 1000, 1000),
  })

  // default to true
  expect(text.fixedWidth).toBe(false)

  text.fixedWidth = true

  expect(text.fixedWidth).toBe(true)
})

test('should return the fragments of a text layer', () => {
  let text = new Text({
    text: 'blah',
  })

  let { fragments } = text

  expect(fragments.length).toBe(1)
  expect(fragments[0].baselineOffset).toBe(3)
  expect(Number(fragments[0].range.location)).toBe(0)
  expect(Number(fragments[0].range.length)).toBe(4)
  expect(fragments[0].rect.toJSON()).toEqual({
    x: 0,
    y: 0,
    width: 22.6875,
    height: 14,
  })
  expect(fragments[0].text).toBe('blah')

  // https://github.com/sketch-hq/SketchAPI/issues/144
  text = new Text({
    text: 'Test\nHello\n123\no',
  })
  // eslint-disable-next-line
  fragments = text.fragments

  expect(fragments.length).toBe(4)
  expect(fragments[0].baselineOffset).toBe(3)
  expect(Number(fragments[0].range.location)).toBe(0)
  expect(Number(fragments[0].range.length)).toBe(5)
  expect(fragments[0].rect.toJSON()).toEqual({
    x: 0,
    y: 0,
    width: 22.0078125,
    height: 14,
  })
  expect(fragments[0].text).toBe('Test\n')
  expect(fragments[1].baselineOffset).toBe(3)
  expect(Number(fragments[1].range.location)).toBe(5)
  expect(Number(fragments[1].range.length)).toBe(6)
  expect(fragments[1].rect.toJSON()).toEqual({
    x: 0,
    y: 14,
    width: 27.345703125,
    height: 14,
  })
  expect(fragments[1].text).toBe('Hello\n')
  expect(fragments[2].baselineOffset).toBe(3)
  expect(Number(fragments[2].range.location)).toBe(11)
  expect(Number(fragments[2].range.length)).toBe(4)
  expect(fragments[2].rect.toJSON()).toEqual({
    x: 0,
    y: 28,
    width: 20.021484375,
    height: 14,
  })
  expect(fragments[2].text).toBe('123\n')
})

test('should not have a border by default when assigned a style', () => {
  const text = new Text({
    text: 'test',
    frame: new Rectangle(10, 10, 100, 100),
    style: {
      // could be empty
    },
  })

  expect(text.style.borders.length).toBe(0)
})

// Returns a text layer reading `text`, in Helvetica, with `bold` in Helvetica Bold.
function makeMixedText(text = 'Read our docs today', bold = 'our') {
  const layer = new Text({ text, frame: new Rectangle(0, 0, 1000, 100) })
  const regularFont = NSFont.fontWithName_size('Helvetica', 12)
  const boldFont = NSFont.fontWithName_size('Helvetica-Bold', 12)
  layer.sketchObject.addAttribute_value_forRange(
    NSFontAttributeName,
    regularFont,
    NSMakeRange(0, text.length)
  )
  layer.sketchObject.addAttribute_value_forRange(
    NSFontAttributeName,
    boldFont,
    NSMakeRange(text.indexOf(bold), bold.length)
  )
  return layer
}

// Returns the text and font weight of each run, like 'Read |our:bold| docs'.
function describeRuns(layer) {
  return layer.runs
    .map(({ text, style }) => (style.fontWeight > 5 ? `${text}:bold` : text))
    .join('|')
}

test('should report a single run for uniformly styled text', () => {
  const text = new Text({ text: 'Hello world' })
  const { runs } = text
  expect(runs.length).toBe(1)
  expect(runs[0].range).toEqual({ location: 0, length: 11 })
  expect(runs[0].text).toBe('Hello world')
  expect(runs[0].style.fontSize).toBe(text.style.fontSize)
  expect(runs[0].style.textColor).toBe(text.style.textColor)
})

test('should report the runs of mixed text', () => {
  const text = makeMixedText()
  expect(describeRuns(text)).toBe('Read |our:bold| docs today')
  expect(text.runs[1].range).toEqual({ location: 5, length: 3 })
  expect(text.runs[1].style.fontFamily).toBe('Helvetica')
})

test('should keep mixed styling when setting the same text', () => {
  const text = makeMixedText()
  text.text = 'Read our docs today'
  expect(describeRuns(text)).toBe('Read |our:bold| docs today')
})

test('should still give all the text one style when setting different text', () => {
  const text = makeMixedText()
  text.text = 'Read the docs today'
  expect(describeRuns(text)).toBe('Read the docs today')
})

test('should style part of the text, keeping the rest of its styling', () => {
  const text = makeMixedText()
  text.setStyle(
    { location: 14, length: 5 },
    { textColor: '#ff0000ff', fontSize: 20 }
  )

  const { runs } = text
  expect(describeRuns(text)).toBe('Read |our:bold| docs |today')
  expect(runs[3].style.textColor).toBe('#ff0000ff')
  expect(runs[3].style.fontSize).toBe(20)
  expect(runs[3].style.fontWeight).toBe(runs[0].style.fontWeight)
  expect(runs[0].style.fontSize).toBe(12)
  expect(runs[0].style.textColor).not.toBe('#ff0000ff')
})

test('should report and set the font stretch of a run', () => {
  const text = new Text({ text: 'Wide narrow' })
  text.style.fontFamily = 'American Typewriter'
  text.setStyle({ location: 5, length: 6 }, { fontStretch: 'condensed' })

  const { runs } = text
  expect(runs.map((run) => run.text)).toEqual(['Wide ', 'narrow'])
  expect(runs[0].style.fontStretch).toBe(undefined)
  expect(runs[1].style.fontStretch).toBe('condensed')
  expect(runs[1].style.fontFamily).toBe('American Typewriter')
})

test('should style a range across runs, keeping each run’s font', () => {
  const text = makeMixedText()
  text.setStyle({ location: 0, length: 13 }, { fontSize: 24 })

  const { runs } = text
  expect(describeRuns(text)).toBe('Read |our:bold| docs| today')
  expect(runs[0].style.fontSize).toBe(24)
  expect(runs[1].style.fontSize).toBe(24)
  expect(runs[2].style.fontSize).toBe(24)
  expect(runs[3].style.fontSize).toBe(12)
})

test('should do nothing when styling without properties', () => {
  const text = makeMixedText()
  text.setStyle({ location: 0, length: 4 })
  expect(describeRuns(text)).toBe('Read |our:bold| docs today')
})

// Returns the message of the error `block` throws, or `undefined` if it doesn't throw.
function errorMessage(block) {
  try {
    block()
  } catch (error) {
    return error.message
  }
  return undefined
}

test('should refuse to style a range outside the text', () => {
  const text = makeMixedText()
  expect(
    errorMessage(() =>
      text.setStyle({ location: 15, length: 10 }, { fontSize: 20 })
    )
  ).toBe(
    'Text.setStyle() range { location: 15, length: 10 } is outside the text, which has 19 characters'
  )
  expect(
    errorMessage(() =>
      text.setStyle({ location: 0, length: 4 }, { alignment: 'center' })
    )
  ).toBe(
    "Text.setStyle() can't set alignment. Set paragraph properties on the whole layer with Text.style instead."
  )
  expect(describeRuns(text)).toBe('Read |our:bold| docs today')
  expect(text.runs[0].style.fontSize).toBe(12)
})

test('should replace a range, keeping mixed styling', () => {
  const text = makeMixedText('our team and our docs', 'our docs')
  const run = text.runs.find((r) => r.text === 'our docs')

  text.replaceRange({ location: run.range.location, length: 3 }, 'the')

  expect(text.text).toBe('our team and the docs')
  expect(describeRuns(text)).toBe('our team and |the docs:bold')
})

test('should insert and delete with a range', () => {
  const text = makeMixedText()
  text.replaceRange({ location: 0, length: 0 }, 'Tip: ')
  expect(describeRuns(text)).toBe('Tip: Read |our:bold| docs today')

  text.replaceRange({ location: 18, length: 6 }, '')
  expect(text.text).toBe('Tip: Read our docs')
  expect(describeRuns(text)).toBe('Tip: Read |our:bold| docs')
})

test('should replace several matches from the last one', () => {
  const text = makeMixedText('Q3 plan: our Q3 goals', 'our Q3')
  for (const m of [...text.text.matchAll(/\bQ3\b/g)].reverse()) {
    text.replaceRange({ location: m.index, length: m[0].length }, 'Q4 2026')
  }
  expect(text.text).toBe('Q4 2026 plan: our Q4 2026 goals')
  expect(describeRuns(text)).toBe('Q4 2026 plan: |our Q4 2026:bold| goals')
})

test('should take the text for a range literally', () => {
  const text = makeMixedText()
  text.replaceRange({ location: 14, length: 5 }, '$& (USD)')
  expect(text.text).toBe('Read our docs $& (USD)')
})

test('should refuse to replace a range outside the text', () => {
  const text = makeMixedText()
  expect(
    errorMessage(() => text.replaceRange({ location: 10, length: 10 }, 'x'))
  ).toBe(
    'Text.replaceRange() range { location: 10, length: 10 } is outside the text, which has 19 characters'
  )
  expect(
    errorMessage(() => text.replaceRange({ location: 1.5, length: 1 }, 'x'))
  ).toBe(
    'Text.replaceRange() range { location: 1.5, length: 1 } is outside the text, which has 19 characters'
  )
  expect(text.text).toBe('Read our docs today')
})
