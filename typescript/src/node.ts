/**
 * The Node entry: everything of the universal entry, plus scoring a QTI package from disk.
 */
export * from './universal.js';
export {
  openPackage,
  openPackageZip,
  readManifest,
  scorePackage,
  type Manifest,
  type QtiPackage,
  type ResourceRef,
  type ScorePackageOptions,
  type ScorePackageResult,
} from './node/package.js';
