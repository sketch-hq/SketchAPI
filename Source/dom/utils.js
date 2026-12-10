export function isWrappedObject(object) {
  return object && object._isWrappedObject
}

export function getURLFromPath(path) {
  return typeof path === 'string'
    ? NSURL.fileURLWithPath(
        NSString.stringWithString(
          path.replace(/^file:\/\//, '')
        ).stringByExpandingTildeInPath()
      )
    : path
}

export function initProxyProperties(object) {
  Object.defineProperty(object, '_parent', {
    enumerable: false,
    writable: true,
  })

  Object.defineProperty(object, '_parentKey', {
    enumerable: false,
    writable: true,
  })

  Object.defineProperty(object, '_inArray', {
    enumerable: false,
    writable: true,
  })
}

export function proxyProperty(object, property, value, parser) {
  Object.defineProperty(object, `_${property}`, {
    enumerable: false,
    writable: true,
    value,
  })

  /* eslint-disable no-param-reassign */
  if (parser) {
    Object.defineProperty(object, property, {
      enumerable: true,
      get() {
        return object[`_${property}`]
      },
      set(x) {
        object[`_${property}`] = parser(x)
        if (object._parent && object._parentKey) {
          if (object._inArray) {
            object._parent[object._parentKey][
              object._parent[object._parentKey].indexOf(object)
            ] = object
          } else {
            object._parent[object._parentKey] = object
          }
        }
      },
    })
  } else {
    Object.defineProperty(object, property, {
      enumerable: true,
      get() {
        return object[`_${property}`]
      },
      set(x) {
        object[`_${property}`] = x
        if (object._parent && object._parentKey) {
          if (object._inArray) {
            object._parent[object._parentKey][
              object._parent[object._parentKey].indexOf(object)
            ] = object
          } else {
            object._parent[object._parentKey] = object
          }
        }
      },
    })
  }
}

export function FloatingPointNumber(x) {
  // 32-bits numbers
  const precision = 7
  // cast to number to handle NSInteger and such
  const number = Number(x)
  return Number(number.toFixed(precision))
}

/*
  This function returns an array which mutating methods (`reverse`, `pop`, etc.)
  have been hooked so that they can trigger a mutation in the Sketch model

  * descriptor needs `set`, `removeItem` and `insertItem`
  * descriptor can have `didRemoveItems`, called once after a splice that removed items
*/
export function hookedArray(arr, binding, descriptor) {
  if (!Array.isArray(arr)) {
    return arr
  }

  arr.reverse = () => {
    Array.prototype.reverse.apply(arr)
    descriptor.set.bind(binding)(arr)
    return arr
  }
  arr.sort = (compareFunction) => {
    Array.prototype.sort.apply(arr, [compareFunction])
    descriptor.set.bind(binding)(arr)
    return arr
  }
  arr.fill = (value, start, end) => {
    const filled = Array.prototype.fill.apply(arr.slice(), [value, start, end])
    descriptor.set.bind(binding)(filled)
    // The setter can store copies of a repeated value, so read back what it stored
    const stored = descriptor.get.bind(binding)()
    Array.prototype.splice.apply(arr, [0, arr.length, ...stored])
    return arr
  }

  arr.splice = (start, count, ...items) => {
    if (start < 0) {
      // eslint-disable-next-line no-param-reassign
      start += arr.length
    }
    if (!start || start < 0 || start > arr.length) {
      // eslint-disable-next-line no-param-reassign
      start = 0
    }

    if (typeof count === 'undefined' || count > arr.length - start) {
      // eslint-disable-next-line no-param-reassign
      count = arr.length - start
    }

    const removedItems = []

    // remove from the end so earlier indices don't shift between removals
    for (let i = start + count - 1; i >= start; i -= 1) {
      removedItems.unshift(descriptor.removeItem.bind(binding)(i))
    }

    const addedItems = []

    items.forEach((item, i) => {
      addedItems.push(descriptor.insertItem.bind(binding)(item, start + i))
    })

    // call the native function
    Array.prototype.splice.apply(arr, [start, count, ...addedItems])

    if (count > 0 && descriptor.didRemoveItems) {
      descriptor.didRemoveItems.bind(binding)()
    }
    return removedItems
  }

  arr.push = (...items) => {
    arr.splice(arr.length, 0, ...items)
    return arr.length
  }
  arr.unshift = (...items) => {
    arr.splice(0, 0, ...items)
    return arr.length
  }
  arr.pop = () => arr.splice(arr.length - 1)[0]
  arr.shift = () => arr.splice(0, 1)[0]
  return arr
}

export function parseEnumValue(value, map, propertyName) {
  if (typeof value === 'undefined' || value === null) {
    return undefined
  }

  const mappedValue = map[value]
  if (typeof mappedValue !== 'undefined') {
    return mappedValue
  }

  // We also want to support passing a native (integer) enum value directly
  // to avoid breaking existing code that relies on doing that
  const mapValues = Object.values(map)
  if (mapValues.includes(value)) {
    return value
  }

  console.warn(
    `Invalid value for "${propertyName}": ${value}. Expected one of: ${Object.keys(
      map
    ).join(', ')}`
  )
  return undefined
}
