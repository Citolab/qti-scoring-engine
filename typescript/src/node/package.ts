/**
 * Scoring the assessment results of a QTI package, from files on disk. Node only: the port of
 * the C# Console.ScoringEngine.
 */
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { ScoringEngineError } from '../core/errors.js';
import type { Logger } from '../core/logger.js';
import type { ResponseProcessingOptions } from '../core/options.js';
import type { CustomOperator } from '../core/model/types.js';
import { findElementsByName, getAttributeValue, rootElement } from '../core/xml.js';
import {
  processOutcomes,
  processResponses,
  processResponsesAndOutcomes,
  parse,
  serialize,
} from '../universal.js';

/** A resource of a package manifest: an item or a test. */
export interface ResourceRef {
  identifier: string;
  /** The path of the resource, relative to the package root. */
  href: string;
}

/** The items and the test a package manifest lists. */
export interface Manifest {
  items: ResourceRef[];
  test: ResourceRef | null;
}

/** A QTI package, unzipped or as a folder: its files by path, relative to the manifest. */
export interface QtiPackage {
  manifest: Manifest;
  /** Reads a file of the package as text, by its path relative to the manifest. */
  readText(href: string): Promise<string>;
}

const decoder = new TextDecoder('utf-8');

/**
 * Reads the resources of an imsmanifest.xml. Items are the resources whose type contains
 * "_item_" (imsqti_item_xmlv2p1, imsqti_item_xmlv3p0), the test the first whose type contains
 * "_test_", as the C# tool does.
 */
export function readManifest(manifestXml: string): Manifest {
  const resources = findElementsByName(rootElement(parse(manifestXml)), 'resource').map((resource) => ({
    type: getAttributeValue(resource, 'type').toLowerCase(),
    ref: { identifier: getAttributeValue(resource, 'identifier'), href: getAttributeValue(resource, 'href') },
  }));
  return {
    items: resources.filter((r) => r.type.includes('_item_')).map((r) => r.ref),
    test: resources.find((r) => r.type.includes('_test_'))?.ref ?? null,
  };
}

/** A href of a manifest as a path: hrefs are URIs, so "my%20item.xml" is "my item.xml". */
function hrefToPath(href: string): string {
  let decoded = href;
  try {
    decoded = decodeURIComponent(href);
  } catch {
    // not encoded after all
  }
  return path.posix.normalize(decoded.replaceAll('\\', '/')).replace(/^(\.\/)+/, '');
}

/** The shallowest imsmanifest.xml among some paths, as the package root. */
function findManifestPath(paths: string[]): string | null {
  const manifests = paths
    .filter((p) => path.posix.basename(p).toLowerCase() === 'imsmanifest.xml')
    .sort((a, b) => a.split('/').length - b.split('/').length);
  return manifests[0] ?? null;
}

/** Opens a QTI package from the bytes of its zip file. Nothing is written to disk. */
export function openPackageZip(zip: Uint8Array): QtiPackage {
  const files = unzipSync(zip);
  const paths = Object.keys(files).filter((p) => !p.endsWith('/'));
  const manifestPath = findManifestPath(paths);
  if (!manifestPath) {
    throw new ScoringEngineError('The package has no imsmanifest.xml');
  }
  const root = path.posix.dirname(manifestPath);
  const byLowerPath = new Map(paths.map((p) => [p.toLowerCase(), p]));
  const read = (relative: string): string => {
    const full = path.posix.normalize(root === '.' ? relative : `${root}/${relative}`);
    // zip paths are case-sensitive, but packages made on Windows are not always consistent
    const entry = files[full] ?? files[byLowerPath.get(full.toLowerCase()) ?? ''];
    if (!entry) {
      throw new ScoringEngineError(`The package has no file: ${relative}`);
    }
    return decoder.decode(entry);
  };
  return {
    manifest: readManifest(read(path.posix.basename(manifestPath))),
    readText: async (href) => read(hrefToPath(href)),
  };
}

async function listFiles(folder: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(path.join(folder, prefix), { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listFiles(folder, relative)));
    } else if (entry.isFile()) {
      files.push(relative);
    }
  }
  return files;
}

/** Opens a QTI package from a zip file or from the folder it was unzipped to. */
export async function openPackage(packagePath: string): Promise<QtiPackage> {
  const info = await stat(packagePath);
  if (info.isFile()) {
    return openPackageZip(new Uint8Array(await readFile(packagePath)));
  }
  const manifestPath = findManifestPath(await listFiles(packagePath));
  if (!manifestPath) {
    throw new ScoringEngineError(`There is no imsmanifest.xml in ${packagePath}`);
  }
  const root = path.join(packagePath, path.dirname(manifestPath));
  return {
    manifest: readManifest(await readFile(path.join(root, path.basename(manifestPath)), 'utf8')),
    readText: (href) => readFile(path.join(root, hrefToPath(href)), 'utf8'),
  };
}

export interface ScorePackageOptions {
  /** The QTI package: a zip file, or the folder it was unzipped to. */
  packagePath: string;
  /** The folder with the assessment results to score: every *.xml in it. */
  resultsFolder: string;
  /** Where the scored results are written, under their own file names. Default: `<resultsFolder>/processed`. */
  outputFolder?: string;
  /** Which processing to run. Default: both. */
  run?: 'responses' | 'outcomes' | 'both';
  logger?: Logger | null;
  customOperators?: Record<string, CustomOperator> | null;
  options?: ResponseProcessingOptions | null;
}

export interface ScorePackageResult {
  outputFolder: string;
  /** The files written, by name. */
  files: string[];
  items: number;
  test: string | null;
  milliseconds: number;
}

/**
 * Scores every assessment result in a folder with the items and the test of a QTI package,
 * and writes the scored results to the output folder, as the C# Console.ScoringEngine does.
 */
export async function scorePackage(settings: ScorePackageOptions): Promise<ScorePackageResult> {
  const qtiPackage = await openPackage(settings.packagePath);
  const { manifest } = qtiPackage;
  const run = settings.run ?? 'both';
  if (manifest.items.length === 0 && run !== 'outcomes') {
    throw new ScoringEngineError('The package manifest lists no items');
  }
  if (!manifest.test && run === 'outcomes') {
    throw new ScoringEngineError('The package manifest lists no test');
  }
  if (!manifest.test && run === 'both') {
    settings.logger?.warn?.('The package manifest lists no test: only the response processing is run.');
  }

  const resultFiles = (await readdir(settings.resultsFolder, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.xml'))
    .map((entry) => entry.name)
    .sort();
  const assessmentResults = await Promise.all(
    resultFiles.map((name) => readFile(path.join(settings.resultsFolder, name), 'utf8')),
  );
  const assessmentItems = await Promise.all(manifest.items.map((item) => qtiPackage.readText(item.href)));
  const assessmentTest = manifest.test ? await qtiPackage.readText(manifest.test.href) : null;

  const started = performance.now();
  const context = {
    assessmentResults,
    logger: settings.logger ?? null,
    customOperators: settings.customOperators ?? null,
  };
  let scored: Document[];
  if (run === 'responses' || !assessmentTest) {
    scored = processResponses({ ...context, assessmentItems }, settings.options);
  } else if (run === 'outcomes') {
    scored = processOutcomes({ ...context, assessmentTest });
  } else {
    scored = processResponsesAndOutcomes({ ...context, assessmentItems, assessmentTest }, settings.options);
  }
  const milliseconds = performance.now() - started;

  const outputFolder = settings.outputFolder ?? path.join(settings.resultsFolder, 'processed');
  await mkdir(outputFolder, { recursive: true });
  await Promise.all(
    scored.map((doc, index) => writeFile(path.join(outputFolder, resultFiles[index]!), serialize(doc), 'utf8')),
  );
  return {
    outputFolder,
    files: resultFiles,
    items: assessmentItems.length,
    test: manifest.test?.href ?? null,
    milliseconds,
  };
}
