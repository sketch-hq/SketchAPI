import { toArray } from 'util'
import { WrappedObject, DefinedPropertiesKey } from '../WrappedObject'
import { Document } from './Document'
import { getURLFromPath, isWrappedObject } from '../utils'
import { Types } from '../enums'
import { Factory } from '../Factory'
import { wrapObject } from '../wrapNativeObject'
import { ImportableObject, ImportableObjectType } from './ImportableObject'

const AddStatus = {
  0: 'ok',
  1: 'the library has already been added',
  2: 'the document is not in the new JSON format',
  3: 'there was a problem reading the asset library file',
}

const LibraryTypeMap = {
  0: 'Internal',
  1: 'LocalUser',
  2: 'RemoteUser',
  3: 'RemoteTeam',
  4: 'RemoteThirdParty',
}

const LibraryType = {
  Internal: 'Internal',
  /**
   * @deprecated please use LibraryType.LocalUser instead
   */
  User: 'LocalUser', // This value has been remapped for compatibility and will be removed in the future
  /**
   * @deprecated please use LibraryType.RemoteUser instead
   */
  Remote: 'RemoteUser', // This value has been remapped for compatibility and will be removed in the future
  LocalUser: 'LocalUser', // A library added by a user
  RemoteUser: 'RemoteUser', // A library that can be updated using an appcast
  RemoteTeam: 'RemoteTeam', // A library hosted on Sketch for Teams
  RemoteThirdParty: 'RemoteThirdParty', // A library hosted by a 3rd party
}

export function getLibraries(targetDocument = null, options = {}) {
  // Make sure we allow `options` to be passed as the first and only argument
  if (
    targetDocument &&
    typeof targetDocument === 'object' &&
    !isWrappedObject(targetDocument)
  ) {
    options = targetDocument
    targetDocument = null
  }

  const { includeUnavailable = false } = options || {}
  const libraryController = AppController.sharedInstance().librariesController()

  let nativeLibraries
  if (includeUnavailable) {
    nativeLibraries = libraryController.librariesForDocumentWithIdentifier(
      targetDocument?.id
    )
  } else {
    nativeLibraries = libraryController.availableLibrariesForDocumentWithIdentifier(
      targetDocument?.id
    )
  }

  return toArray(nativeLibraries).map(Library.fromNative.bind(Library))
}
/* eslint-enable */

/**
 * A Sketch Library.
 */
export class Library extends WrappedObject {
  constructor(library = {}) {
    if (!library.sketchObject) {
      throw new Error('Cannot create a new Library directly')
    }

    super(library)
  }

  static getLibraries(...args) {
    return getLibraries(...args)
  }

  static getLibraryForDocumentAtPath(path) {
    const libUrl = getURLFromPath(path)

    const libraryController = AppController.sharedInstance().librariesController()

    // check if we already imported the library
    // Resolve symlinks like the native controller, so /tmp/… matches /private/tmp/…
    const resolvedLibUrl = libUrl.URLByResolvingSymlinksAndAliases()
    const existingLibraries = libraryController.appLibraries()
    for (let i = 0; i < existingLibraries.count(); i += 1) {
      const existingLibrary = existingLibraries.objectAtIndex(i)
      const location = existingLibrary.locationOnDisk()
      if (location && location.isEqual(resolvedLibUrl)) {
        return Library.fromNative(existingLibrary)
      }
    }

    // otherwise, let's add it
    const status = libraryController.addAssetLibraryAtURL(libUrl)

    if (status !== 0) {
      throw new Error(`Error while adding the library: ${AddStatus[status]}.`)
    }

    const lib = libraryController.userLibraries().firstObject()

    if (!lib) {
      throw new Error('could not find the added library')
    }

    // refresh the UI
    libraryController.notifyLibraryChange(lib)

    return Library.fromNative(lib)
  }

  static getRemoteLibraryWithRSS(appcast, callback) {
    const libUrl = NSURL.URLWithString(appcast)

    const libraryController = AppController.sharedInstance().librariesController()

    // check if we already imported the library
    const existingLibrary = libraryController.remoteLibraryWithAppcast(libUrl)
    if (existingLibrary) {
      callback(null, Library.fromNative(existingLibrary))
      return
    }

    const fiber = coscript.createFiber()

    // otherwise, let's add it
    libraryController.addRemoteLibraryFromAppcastURL_context_callback(
      libUrl,
      coscript,
      (lib, err) => {
        try {
          if (err && !err.isEqual(NSNull.null())) {
            callback(new Error(err.description()))
          } else {
            callback(null, Library.fromNative(lib))
          }
          fiber.cleanup()
        } catch (error) {
          fiber.cleanup()
          throw error
        }
      }
    )
  }

  getDocument() {
    if (!this._object.document() && !this._object.loadSynchronously()) {
      throw new Error(`could not get the document: ${this._object.status}`)
    }
    const document = Document.fromNative(this._object.document())
    if (this._object.appcastURL) {
      document._tempURL = this._object.appcastURL()
    } else if (this._object.locationOnDisk) {
      document._tempURL = this._object.locationOnDisk()
    }
    return document
  }

  getImportableReferencesForDocument(_document, objectType) {
    const documentData = wrapObject(_document)?._getMSDocumentData()
    if (!documentData) {
      return []
    }
    const documentProvider = MSSketchAPIDocumentEnvironment.alloc().initWithDocumentData(
      documentData
    )

    let provider
    switch (objectType) {
      case ImportableObjectType.Symbol:
        provider = MSForeignSymbolProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.LayerStyle:
        provider = MSSharedLayerStyleProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.TextStyle:
        provider = MSSharedTextStyleProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.Swatch:
        provider = MSSwatchProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.FrameTemplate:
        provider = MSFrameTemplateProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.GraphicTemplate:
        provider = MSGraphicTemplateProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      case ImportableObjectType.VariantSet:
        provider = MSForeignVariantSetProvider.alloc().initWithDocumentProvider(
          documentProvider
        )
        break
      default:
        throw new Error('Unknown object type')
    }

    const collector = MSForeignObjectCollector.alloc().initWithProvider(
      provider
    )
    const shareableObjectRefs = toArray(
      collector.collectImportableReferencesFromLibrary(this.sketchObject)
    )

    return toArray(shareableObjectRefs).map((ref) => {
      const obj = ImportableObject.fromNative(ref)
      obj._documentData = documentData
      return obj
    })
  }

  getImportableSymbolReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.Symbol
    )
  }

  getImportableLayerStyleReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.LayerStyle
    )
  }

  getImportableTextStyleReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.TextStyle
    )
  }

  getImportableSwatchReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.Swatch
    )
  }

  getImportableFrameTemplateReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.FrameTemplate
    )
  }

  getImportableGraphicTemplateReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.GraphicTemplate
    )
  }

  getImportableVariantSetReferencesForDocument(document) {
    return this.getImportableReferencesForDocument(
      document,
      ImportableObjectType.VariantSet
    )
  }

  remove() {
    const libraryController = AppController.sharedInstance().librariesController()
    libraryController.removeAssetLibrary(this._object)
  }
}

Library.type = Types.Library
Library[DefinedPropertiesKey] = {
  ...WrappedObject[DefinedPropertiesKey],
}

// need to check if we have MSAssetLibrary because it won't be available on jenkins
if (typeof MSAssetLibrary !== 'undefined') {
  Factory.registerClass(Library, MSAssetLibrary)
  Factory.registerClass(Library, MSUserAssetLibrary)
  Factory.registerClass(Library, MSRemoteAssetLibrary)
}

Library.ImportableObjectType = ImportableObjectType

Library.define('id', {
  exportable: true,
  importable: false,
  get() {
    const id = this._object.libraryID()
    if (!id) {
      return undefined
    }
    return String(id)
  },
})

Library.define('name', {
  exportable: true,
  importable: false,
  get() {
    return String(this._object.name())
  },
})

Library.define('valid', {
  exportable: true,
  importable: false,
  get() {
    return !!this._object.valid()
  },
})

Library.define('enabled', {
  get() {
    return !!this._object.enabled()
  },

  set(enabled) {
    this._object.setEnabled(enabled)
  },
})

Library.define('lastModifiedAt', {
  exportable: true,
  importable: false,
  get() {
    const date = this._object.dateLastModified()
    if (!date) {
      return undefined
    }
    return new Date(date.timeIntervalSince1970() * 1000)
  },
})

Library.LibraryType = LibraryType
Library.define('libraryType', {
  exportable: true,
  importable: false,
  get() {
    const type = this._object.libraryType()
    return LibraryTypeMap[type] || type
  },
})
