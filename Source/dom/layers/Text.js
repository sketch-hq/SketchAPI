import { DefinedPropertiesKey } from '../WrappedObject'
import { StyledLayer } from './StyledLayer'
import { Rectangle } from '../models/Rectangle'
import { Types } from '../enums'
import { Factory } from '../Factory'
import { parseEnumValue } from '../utils'
import { wrapObject } from '../wrapNativeObject'
import { toArray } from 'util'

const TextLineSpacingBehaviour = {
  variable: 'variable', // Uses min & max line height on paragraph style
  constantBaseline: 'constantBaseline', // Uses MSConstantBaselineTypesetter for fixed line height
  natural: 'natural', // Uses MSConstantBaselineTypesetter for fixed line heights, and MSEmojiAwareLayoutManagerDelegate for natural line heights
  system: 'system', // Natural, but uses MSConstantBaselineTypesetter with Apple-supplied baseline values instead of calculating our own
}

export const TextLineSpacingBehaviourMap = {
  variable: 1, // Uses min & max line height on paragraph style
  constantBaseline: 2, // Uses MSConstantBaselineTypesetter for fixed line height
  natural: 3, // Uses MSConstantBaselineTypesetter for fixed line heights, and MSEmojiAwareLayoutManagerDelegate for natural line heights
  system: 4, // Natural, but uses MSConstantBaselineTypesetter with Apple-supplied baseline values instead of calculating our own
}

// Mapping between text alignment names and values.
const TextAlignment = {
  left: 'left', // Visually left aligned
  right: 'right', // Visually right aligned
  center: 'center', // Visually centered
  justified: 'justified', // Fully-justified. The last line in a paragraph is natural-aligned.
  natural: 'natural', // Indicates the default alignment for script
}

// Mapping between vertical text alignment names and values.
const VerticalTextAlignment = {
  top: 'top', // Visually top aligned
  center: 'center', // Visually center aligned
  bottom: 'bottom', // Visually bottom aligned
}

// The style properties that can differ within a paragraph, which `Text.runs` reports and
// `Text.setStyle()` sets.
const RunStyleProperties = [
  'fontFamily',
  'fontWeight',
  'fontSize',
  'fontStyle',
  'fontStretch',
  'textColor',
  'textUnderline',
  'textStrikethrough',
  'textTransform',
  'kerning',
]

// Returns the `{ location, length }` of `range`, or throws if it isn't within text of the given
// length.
function parseRange(range, textLength, method) {
  const location = Number(range?.location)
  const length = Number(range?.length)
  if (
    !Number.isInteger(location) ||
    !Number.isInteger(length) ||
    location < 0 ||
    length < 0 ||
    location + length > textLength
  ) {
    throw new Error(
      `Text.${method}() range { location: ${range?.location}, length: ${range?.length} } ` +
        `is outside the text, which has ${textLength} characters`
    )
  }
  return { location, length }
}

/**
 * Represents a text layer.
 */
export class Text extends StyledLayer {
  /**
   * Make a new text object.
   *
   * @param [Object] properties - The properties to set on the object as a JSON object.
   *                              If `sketchObject` is provided, will wrap it.
   *                              Otherwise, creates a new native object.
   */
  constructor(text = {}) {
    if (!text.sketchObject) {
      // eslint-disable-next-line no-param-reassign
      text.sketchObject = Factory.createNative(Text)
        .alloc()
        .initWithFrame(new Rectangle(0, 0, 100, 100).asCGRect())
    }

    super(text)

    if (!text.frame) {
      this.adjustToFit()
    }
  }

  get swiftBridge() {
    if (!this._object) {
      return null
    }
    return MSSketchAPITextBridge.alloc().initWithTextLayer(this._object)
  }

  /**
   * Set the font of the layer to an NSFont object.
   *
   * @param {NSFont} value The font to use.
   */
  set font(value) {
    console.warn(
      '`Text.font` is deprecated. Use `Text.style.fontFamily` instead'
    )
    this.swiftBridge?.setFont(value)
  }

  /**
   * Set the font of the layer to the system font at a given size.
   *
   * @param {number} size The system font size to use.
   */
  set systemFontSize(size) {
    console.warn(
      '`Text.systemFontSize = size` is deprecated. Use `Text.style.fontFamily = "system"; Text.style.fontSize = size` instead.'
    )
    this.swiftBridge?.setSystemFontSize(size)
  }

  /**
   * Adjust the frame of the layer to fit its contents.
   */
  adjustToFit() {
    this.swiftBridge?.adjustFrameToFit()
  }

  /**
   * Replace the text in `range` with `text`, keeping the styling of the rest of the text. Unlike
   * setting `text`, which gives all the text the styling of its first character, this keeps mixed
   * styling, like a bold word in a paragraph.
   *
   * The new text takes the styling of the first replaced character. When nothing is replaced, it
   * takes the styling of the character before the range. A range with a length of 0 inserts the
   * text, and an empty `text` deletes the range.
   *
   * @param {object} range The `{ location, length }` of the text to replace, as in `runs`.
   * @param {string} text The text to put in its place.
   */
  replaceRange(range, text) {
    if (this.isImmutable()) {
      throw new Error("Can't replace text in an immutable text layer")
    }
    const { location, length } = parseRange(
      range,
      this.text.length,
      'replaceRange'
    )
    const replaced = this.swiftBridge?.replaceCharactersAtLocation_length_withString(
      location,
      length,
      String(text)
    )
    if (!replaced) {
      throw new Error("Can't replace text in a text layer that is being edited")
    }
  }

  /**
   * The runs of the text with the same styling, in order. Each one has the `range` of the text it
   * covers, as `{ location, length }` in the same units as JavaScript string indexes, its `text`,
   * and its `style`, with the style properties that can differ within a paragraph.
   *
   * @return {array} The runs.
   */
  get runs() {
    const { text } = this
    const runs = []
    this._attributeRuns(0, text.length).forEach(
      ({ location, length, style }) => {
        const snapshot = {}
        RunStyleProperties.forEach((property) => {
          const value = style[property]
          if (value !== undefined && value !== null) {
            snapshot[property] = value
          }
        })
        const last = runs[runs.length - 1]
        if (last && JSON.stringify(last.style) === JSON.stringify(snapshot)) {
          last.range.length += length
          last.text = text.substr(last.range.location, last.range.length)
        } else {
          runs.push({
            range: { location, length },
            text: text.substr(location, length),
            style: snapshot,
          })
        }
      }
    )
    return runs
  }

  /**
   * Change the style of part of the text, keeping the rest of its styling.
   *
   * @param {object} range The `{ location, length }` of the text to change, as in `runs`.
   * @param {object} properties The style properties to set, among `fontFamily`, `fontWeight`,
   *                            `fontSize`, `fontStyle`, `fontStretch`, `textColor`,
   *                            `textUnderline`, `textStrikethrough`, `textTransform`, and
   *                            `kerning`.
   */
  setStyle(range, properties) {
    if (this.isImmutable()) {
      throw new Error("Can't change the style of an immutable text layer")
    }
    const keys = Object.keys(properties || {})
    const unsupported = keys.filter(
      (property) => !RunStyleProperties.includes(property)
    )
    if (unsupported.length) {
      throw new Error(
        `Text.setStyle() can't set ${unsupported.join(', ')}. ` +
          `Set paragraph properties on the whole layer with Text.style instead.`
      )
    }
    const { location, length } = parseRange(range, this.text.length, 'setStyle')
    if (length === 0 || keys.length === 0) {
      return
    }

    const nativeRuns = this.swiftBridge?.attributeRunsAtLocation_length(
      location,
      length
    )
    toArray(nativeRuns).forEach((run) => {
      const style = wrapObject(run.style)
      keys.forEach((property) => {
        style[property] = properties[property]
      })
    })
    if (!this.swiftBridge?.applyAttributeRuns(nativeRuns)) {
      throw new Error(
        "Can't change the style of a text layer that is being edited"
      )
    }
  }

  _attributeRuns(location, length) {
    const nativeRuns = this.swiftBridge?.attributeRunsAtLocation_length(
      location,
      length
    )
    return toArray(nativeRuns).map((run) => ({
      location: Number(run.location),
      length: Number(run.length),
      style: wrapObject(run.style),
    }))
  }

  /**
   * Return a list of the text fragments for the text.
   *
   * @return {array} The line fragments. Each one is a dictionary containing a rectangle, and a baseline offset.
   */
  get fragments() {
    const { text } = this
    const textLayer = this._object
    const storage = this.isImmutable()
      ? textLayer.createTextStorage()
      : textLayer.immutableModelObject().createTextStorage()

    const layout = storage.layoutManagers().firstObject()
    const textContainer = layout.textContainers().firstObject()

    const numberOfGlyphs = layout.numberOfGlyphs()
    const drawingPoint = textLayer.drawingPointForText()

    const fragments = []
    let currentLocation = 0
    while (currentLocation < numberOfGlyphs) {
      // Get end of line index
      const lineRangeStorage = NSMakeRange(0, 0)
      const lineRangePtr = MOPointer.alloc().initWithValue(lineRangeStorage)

      layout.lineFragmentRectForGlyphAtIndex_effectiveRange(
        currentLocation,
        lineRangePtr
      )

      const range = lineRangePtr.value()
      const endOfLineIndex = NSMaxRange(range)

      //	Get bounding rect
      //	Also ignore empty line ends and hard line breaks
      let rangeLength =
        Math.min(endOfLineIndex, numberOfGlyphs) - currentLocation

      const lineText = text.substr(currentLocation, rangeLength)
      const trimmedLineText = lineText.trimRight()

      rangeLength -= lineText.length - trimmedLineText.length

      const glyphRange = NSMakeRange(currentLocation, rangeLength)
      const lineRect = layout.boundingRectForGlyphRange_inTextContainer(
        glyphRange,
        textContainer
      )

      const rect = new Rectangle(
        lineRect.origin.x + drawingPoint.x,
        lineRect.origin.y + drawingPoint.y,
        lineRect.size.width,
        lineRect.size.height
      )

      // get baseline offset
      const baselineOffset = layout
        .typesetter()
        .baselineOffsetInLayoutManager_glyphIndex(layout, currentLocation)

      fragments.push({
        rect,
        baselineOffset,
        range,
        text: String(lineText),
      })

      // move to the next line
      currentLocation = endOfLineIndex
    }

    return fragments
  }
}

Text.type = Types.Text
Text[DefinedPropertiesKey] = { ...StyledLayer[DefinedPropertiesKey] }
Factory.registerClass(Text, MSTextLayer)
Factory.registerClass(Text, MSImmutableTextLayer)

Text.define('text', {
  get() {
    return String(this.swiftBridge?.text())
  },
  /**
   * Set the text of the layer.
   * If the layer hasn't explicitly been given a name, this will also change
   * the layer's name to the text value.
   *
   * @param {string} value The text to use.
   */
  set(value) {
    this.swiftBridge?.setText(String(value))
  },
})

Text.Alignment = TextAlignment
Text.VerticalAlignment = VerticalTextAlignment

Text.define('alignment', {
  enumerable: false,
  exportable: false,
  get() {
    console.warn(
      '`Text.alignment` is deprecated. Use `Text.style.alignment` instead'
    )
    return this.style.alignment
  },
  set(mode) {
    console.warn(
      '`Text.alignment` is deprecated. Use `Text.style.alignment` instead'
    )
    this.style.alignment = mode
  },
})

Text.LineSpacing = TextLineSpacingBehaviour
Text.define('lineSpacing', {
  get() {
    const raw = Number(this.swiftBridge?.lineSpacing())
    return (
      Object.keys(TextLineSpacingBehaviourMap).find(
        (key) => TextLineSpacingBehaviourMap[key] === raw
      ) || raw
    )
  },
  set(mode) {
    const lineSpacingBehaviour = parseEnumValue(
      mode,
      TextLineSpacingBehaviourMap,
      'Text.lineSpacing'
    )
    if (lineSpacingBehaviour !== undefined) {
      this.swiftBridge?.setLineSpacing(lineSpacingBehaviour)
    }
  },
})

Text.define('fixedWidth', {
  get() {
    return Boolean(this.swiftBridge?.fixedWidth())
  },
  set(fixed) {
    this.swiftBridge?.setFixedWidth(Boolean(fixed))
  },
})
