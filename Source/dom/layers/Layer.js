import { toArray } from 'util'
import { WrappedObject, DefinedPropertiesKey } from '../WrappedObject'
import { Factory } from '../Factory'
import { Rectangle } from '../models/Rectangle'
import { wrapObject, wrapNativeObject } from '../wrapNativeObject'
import { Flow } from '../models/Flow'
import { ExportFormat } from '../models/ExportFormat'
import { Types } from '../enums'
import { defineStackItemLayerProperties } from '../models/StackLayout'

/**
 * Abstract class that represents a Sketch layer.
 */
export class Layer extends WrappedObject {
  /**
   * Duplicate this layer.
   * A new identical layer will be inserted into the parent of this layer.
   *
   * @return {Layer} A new layer identical to this one.
   */
  duplicate() {
    const object = this._object
    const duplicate = object.copy()
    if (object.parentGroup()) {
      object.parentGroup().insertLayers_afterLayer([duplicate], object)
    }
    if (this.type === 'SymbolInstance') {
      duplicate.sketchapiEnsureDetachHasUpdatedSkippingOverridesSnapshot()
    }
    return wrapNativeObject(duplicate)
  }

  /**
   * Scale this layer and its style properties, such as borders, shadows, corner radii and text
   * size, the same way the Scale tool does. Layers inside it are scaled along with it.
   *
   * Throws if the layer can't be scaled from the Scale tool, such as a page or a text layer
   * with missing fonts.
   *
   * @param {number} factor - The scale factor. For example, `1.5` scales the layer to 150%.
   * @param {Object} [options]
   * @param {ScaleOrigin|string} [options.origin=ScaleOrigin.TopLeft] - The point of the layer that
   *                                                                   stays in place.
   * @return {Layer} This layer.
   */
  scale(factor, { origin = ScaleOrigin.TopLeft } = {}) {
    if (this.isImmutable()) {
      return this
    }
    if (!Number.isFinite(factor) || factor <= 0) {
      throw new Error(
        'The scale factor must be a finite number greater than zero'
      )
    }
    const corner = typeof origin === 'string' ? ScaleOrigin[origin] : origin
    if (!Object.values(ScaleOrigin).includes(corner)) {
      throw new Error(`Invalid scale origin: ${origin}`)
    }
    if (this.type === Types.Page || !this._object.canScale()) {
      throw new Error(`Can't scale ${this.name}`)
    }
    this._object.sketchapiScale_from(factor, corner)
    // Same as the `frame` setter, apply the deferred concentric corner update now so
    // plugin-visible state is consistent before returning.
    this._object.updateConcentricCorners?.()
    return this
  }

  /**
   * Remove this layer from its parent.
   */
  remove() {
    if (this.isImmutable()) {
      return this
    }
    const layerToRemove = this._object.resolvedLayerToRemove()
    const parent = layerToRemove.parentGroup()
    if (parent) {
      parent.removeLayer(layerToRemove)
    }
    return this
  }

  /**
   * Move this layer to the front of its container.
   */
  moveToFront() {
    if (this.isImmutable()) {
      return this
    }
    MSLayerMovement.moveToFront([this._object])
    return this
  }

  /**
   * Move this layer forward in its container.
   */
  moveForward() {
    if (this.isImmutable()) {
      return this
    }
    MSLayerMovement.moveForward([this._object])
    return this
  }

  /**
   * Move this layer to the back of its container.
   */
  moveToBack() {
    if (this.isImmutable()) {
      return this
    }
    MSLayerMovement.moveToBack([this._object])
    return this
  }

  /**
   * Move this layer backwards in its container.
   */
  moveBackward() {
    if (this.isImmutable()) {
      return this
    }
    MSLayerMovement.moveBackward([this._object])
    return this
  }

  getParentDocument() {
    return this.getParentPage()?.parent
  }

  getParentPage() {
    return wrapNativeObject(this._object.parentPage())
  }

  getParentArtboard() {
    return wrapNativeObject(this._object.canvasFrame())
  }

  getParentSymbolMaster() {
    return wrapNativeObject(this._object.parentSymbol())
  }

  getParentVariantSet() {
    return wrapNativeObject(this._object.variantSetGroup?.())
  }

  getParentShape() {
    return wrapNativeObject(this._object.enclosingShapeGroup())
  }

  /**
   * The section this layer belongs to, or `undefined` if it is not inside one. Sections can nest,
   * so this reports the innermost one. Available on any layer — a frame, group or instance can sit
   * inside a section, not just another section. Immutable snapshots don't carry the accessor, so
   * they report `undefined`.
   *
   * Like any section read back from the document, this is a plain {@link Group}; check `isSection`
   * on it rather than its class.
   *
   * @return {Group}
   */
  getParentSection() {
    return wrapNativeObject(this._object.sectionGroup?.())
  }

  // @deprecated
  localRectToPageRect(rect) {
    console.warn(
      'Layer.layerRectToPageRect(rect) is deprecated. Use rect.changeBasis({ from: layer }) instead'
    )
    return rect.changeBasis({
      from: this,
    })
  }

  // @deprecated
  localRectToParentRect(rect) {
    console.warn(
      'Layer.localRectToParentRect(rect) is deprecated. Use rect.changeBasis({ from: layer, to: layer.parent }) instead'
    )
    return rect.changeBasis({
      from: this,
      to: this.parent,
    })
  }
}

Layer[DefinedPropertiesKey] = { ...WrappedObject[DefinedPropertiesKey] }
Factory.registerClass(Layer, MSLayer)
Factory.registerClass(Layer, MSImmutableLayer)

Layer.define('index', {
  exportable: false,
  depends: 'parent',
  /**
   * Return the index of this layer in it's container.
   * The layer at the back of the container (visually) will be layer 0. The layer at the front will be layer n - 1 (if there are n layers).
   *
   * @return {number} The layer order.
   */
  get() {
    const ourLayer = this._object
    if (!ourLayer.parentGroup()) {
      return undefined
    }
    return parseInt(ourLayer.parentGroup().indexOfLayer_(ourLayer), 10)
  },
  set(index) {
    const parent = this._object.parentGroup()
    if (!parent) {
      return
    }
    const safeIndex = Math.max(Math.min(parent.layers().length - 1, index), 0)
    this._object.removeFromParent()
    parent.insertLayer_atIndex(this._object, safeIndex)
  },
})

Layer.define('parent', {
  enumerable: false,
  exportable: false,
  // Frames and Graphics must have their traits set up before they are inserted into a parent
  // for us to be able to configure their defaults correctly
  depends: 'groupBehavior',
  /**
   * Return the parent container of this layer.
   *
   * @return {Group} The containing layer of this layer.
   */
  get() {
    return wrapNativeObject(this._object.parentGroup())
  },
  set(layer) {
    if (this.isImmutable()) {
      return
    }

    layer = wrapObject(layer) // eslint-disable-line

    if (
      layer &&
      (!layer._object || typeof layer._object.addLayers !== 'function')
    ) {
      throw new Error(`This object cannot accept layers: ${layer}`)
    }

    if (this._object.parentGroup()) {
      this._object.removeFromParent()
    }

    if (!layer) {
      // we want to remove the layer from its parent
      // without adding it somewhere else right away
      return
    }

    layer._object.addLayers([this._object])
    this.adjustAfterInsert?.()
    this.style?.corners.setNeedsUpdateConcentricCorners()
  },
})

Layer.define('frame', {
  /**
   * The frame of the layer.
   * This is given in coordinates that are local to the parent of the layer.
   *
   * @return {Rectangle} The layer's frame.
   */
  get() {
    const f = this._object.frame()
    const rect = new Rectangle(f.x(), f.y(), f.width(), f.height())
    rect._parent = this
    rect._parentKey = 'frame'
    return rect
  },

  /**
   * Set the frame of the layer.
   * This will move and/or resize the layer as appropriate.
   * The new frame should be given in coordinates that are local to the parent of the layer.
   *
   * @param {Rectangle} frame - The new frame of the layer.
   */
  set(value) {
    if (this.isImmutable()) {
      return
    }
    const f = this._object.frame()
    f.setRect(NSMakeRect(value.x, value.y, value.width, value.height))
    // The native rect observer schedules a deferred concentric corner update that the
    // SketchAPI run loop doesn't wait for; apply it now so plugin-visible state is
    // consistent before returning.
    this._object.updateConcentricCorners?.()
  },
})

Layer.define('name', {
  /**
   * The name of the layer.
   *
   * @return {string} The layer's name.
   */
  get() {
    return String(this._object.name())
  },

  /**
   * Set the name of the layer.
   *
   * @param {string} name The new name.
   */
  set(value) {
    if (this.isImmutable()) {
      return
    }
    this._object.setName(value)
    this.nameIsFixed = true
  },
})

Layer.define('nameIsFixed', {
  get() {
    return Boolean(this._object.nameIsFixed())
  },
  set(fixed) {
    if (this.isImmutable()) {
      return
    }
    this._object.setNameIsFixed(Boolean(fixed))
  },
})

Layer.define('selected', {
  /**
   * Whether the layer is selected or not.
   *
   * @return {Boolean} selected.
   */
  get() {
    // undefined when immutable
    return this._object.isSelected && !!this._object.isSelected()
  },

  set(value) {
    if (this.isImmutable()) {
      return
    }
    if (value) {
      this._object.select_byExtendingSelection(true, true)
    } else {
      this._object.select_byExtendingSelection(false, true)
    }
  },
})

Layer.define('flow', {
  get() {
    if (!this._object.flow()) {
      return undefined
    }
    return Flow.fromNative(this._object.flow())
  },
  /**
   * Assigns a prototype interaction to this layer, or removes it with a falsy value.
   *
   * Layers the model won't accept as an interaction source — sections and pages — throw. A
   * variant set carries the section trait too, and is rejected the same way. Removing an
   * interaction is always allowed.
   */
  set(flow) {
    if (this.isImmutable()) {
      return
    }
    if (!flow) {
      this._object.flow = null
      return
    }
    if (!this._object.canBeFlowSource()) {
      throw new Error(`Can't add a prototype interaction to ${this.name}`)
    }
    this._object.flow = Flow.from(flow).sketchObject
  },
})

Layer.define('hidden', {
  get() {
    return !this._object.isVisible()
  },
  set(hidden) {
    if (this.isImmutable()) {
      return
    }
    this._object.setIsVisible(!hidden)
  },
})

Layer.define('locked', {
  get() {
    return !!this._object.isLocked()
  },
  set(locked) {
    if (this.isImmutable()) {
      return
    }
    this._object.setIsLocked(locked)
  },
})

Layer.define('exportFormats', {
  array: true,
  get() {
    return toArray(this._object.exportOptions().exportFormats() || []).map(
      ExportFormat.fromNative.bind(ExportFormat)
    )
  },
  set(exportFormats) {
    if (this.isImmutable()) {
      return
    }

    this._object
      .exportOptions()
      .setExportFormats(
        toArray(exportFormats).map(
          (e) => wrapObject(e, Types.ExportFormat).sketchObject
        )
      )
  },
  insertItem(item, index) {
    if (this.isImmutable()) {
      return undefined
    }
    const arr = toArray(this._object.exportOptions().exportFormats() || [])
    arr.splice(index, 0, item)
    this.exportFormats = arr
    return wrapObject(item, Types.ExportFormat)
  },
  removeItem(index) {
    if (this.isImmutable()) {
      return undefined
    }
    const arr = toArray(this._object.exportOptions().exportFormats() || [])
    const removed = arr.splice(index, 1)
    this.exportFormats = arr
    return ExportFormat.fromNative(removed[0])
  },
})

Layer.defineObject('transform', {
  rotation: {
    get() {
      // `userVisibleRotation` is only defined on mutable objects.
      let layer = this._parent.isImmutable()
        ? this._object.newMutableCounterpart()
        : this._object

      // Calling `userVisibleRotation` matches what users see in the inspector (which may be different from the raw `rotation` value).
      // Not a tail call, so run_code's native access check still sees SketchAPI
      return Number(layer.userVisibleRotation())
    },
    set(rotation) {
      if (this._parent.isImmutable()) {
        return
      }
      const value = Number(rotation)
      if (!Number.isFinite(value)) {
        throw new Error('The rotation must be a finite number')
      }
      this._object.applyUserVisibleRotation_explicitRotationCenter(value, null)
    },
  },
  flippedHorizontally: {
    get() {
      return Boolean(Number(this._object.isFlippedHorizontal()))
    },
    set(flipped) {
      if (this._parent.isImmutable()) {
        return
      }
      this._object.setIsFlippedHorizontal(flipped)
    },
  },
  flippedVertically: {
    get() {
      return Boolean(Number(this._object.isFlippedVertical()))
    },
    set(flipped) {
      if (this._parent.isImmutable()) {
        return
      }
      this._object.setIsFlippedVertical(flipped)
    },
  },
})

// Top-level aliases for the `transform` fields, so that `layer.rotation = 42` rotates the layer
// instead of silently setting an unused property on the wrapper.
;['rotation', 'flippedHorizontally', 'flippedVertically'].forEach((field) => {
  Layer.define(field, {
    exportable: false,
    get() {
      return this.transform[field]
    },
    set(value) {
      this.transform[field] = value
    },
  })
})

Layer.define('breaksMaskChain', {
  get() {
    return Boolean(this._object.shouldBreakMaskChain())
  },
  set(shouldIgnoreMask) {
    if (this.isImmutable()) {
      return
    }
    this._object.setShouldBreakMaskChain(Boolean(shouldIgnoreMask))
  },
})

Layer.define('closestMaskingLayer', {
  get() {
    if (this.breaksMaskChain) {
      return undefined
    }
    if (!this._object.closestClippingLayer) {
      return undefined
    }
    return wrapObject(this._object.closestClippingLayer())
  },
})

/**
 * -----------
 * Flex Sizing
 * -----------
 */

export const FlexSizing = {
  /** The item determines its own size, but other properties may override it. */
  Fixed: 0,
  /** The item hugs its children or contents. */
  Fit: 1,
  /** The item fills the available space in the parent container. */
  Fill: 2,
  /** The item is sized proportionally relative to its parent. */
  Relative: 3,
}

/**
 * Determines how the item is sized horizontally relative to its children or
 * its parent group when their size changes.
 */
Layer.define('horizontalSizing', {
  get() {
    // Not a tail call, so run_code's native access check still sees SketchAPI
    return Number(this._object.horizontalSizing())
  },
  set(value) {
    if (this.isImmutable()) {
      return
    }
    const sizingValue = typeof value === 'string' ? FlexSizing[value] : value
    if (Object.values(FlexSizing).includes(sizingValue)) {
      this._object.setHorizontalSizing(sizingValue)
    }
  },
})

/**
 * Determines how the item is sized vertically relative to its children or
 * its parent group when their size changes.
 */
Layer.define('verticalSizing', {
  get() {
    // Not a tail call, so run_code's native access check still sees SketchAPI
    return Number(this._object.verticalSizing())
  },
  set(value) {
    if (this.isImmutable()) {
      return
    }
    const sizingValue = typeof value === 'string' ? FlexSizing[value] : value
    if (Object.values(FlexSizing).includes(sizingValue)) {
      this._object.setVerticalSizing(sizingValue)
    }
  },
})

/**
 * Returns the name of a FlexSizing for a given integer value.
 *
 * @param {number} value The integer value of the sizing
 * @return {string} The name of the sizing
 */
export function getFlexSizing(value) {
  return Object.keys(FlexSizing).find((key) => FlexSizing[key] === value)
}

/**
 * -----------
 * Scale Origin
 * -----------
 */

/** The point of a layer that stays in place when scaling it. */
export const ScaleOrigin = {
  TopLeft: 0,
  TopRight: 1,
  BottomLeft: 2,
  BottomRight: 3,
  Top: 4,
  Left: 5,
  Right: 6,
  Bottom: 7,
  Center: 8,
}

/**
 * -----------
 * Horizontal and Vertical Pinning
 * -----------
 */

export const Pin = {
  /** No pinning. */
  None: 0,
  /** Pin to the leading edge, normally left and top. */
  Min: 1 << 0,
  /** Pin to trailing edge, normally right and bottom. */
  Max: 1 << 2,
  /** Pin to both edges. */
  All: (1 << 0) | (1 << 2),
}

Layer.define('horizontalPins', {
  get() {
    // Not a tail call, so run_code's native access check still sees SketchAPI
    return Number(this._object.horizontalPins())
  },
  set(value) {
    if (this.isImmutable()) {
      return
    }
    const pinValue = typeof value === 'string' ? Pin[value] : value
    if (Object.values(Pin).includes(pinValue)) {
      this._object.setHorizontalPins(pinValue)
    }
  },
})

Layer.define('verticalPins', {
  get() {
    // Not a tail call, so run_code's native access check still sees SketchAPI
    return Number(this._object.verticalPins())
  },
  set(value) {
    if (this.isImmutable()) {
      return
    }
    const pinValue = typeof value === 'string' ? Pin[value] : value
    if (Object.values(Pin).includes(pinValue)) {
      this._object.setVerticalPins(pinValue)
    }
  },
})

defineStackItemLayerProperties(Layer)
