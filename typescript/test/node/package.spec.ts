import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main } from '../../src/node/cli.js';
import { openPackageZip, readManifest, scorePackage } from '../../src/node.js';
import { parse } from '../../src/universal.js';
import { getScoreForItem, getScoreForTest } from '../helpers.js';

const rwFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../fixtures/2x/QTI-Packages/RW');
const packageFiles = [
  'imsmanifest.xml',
  'Test/RW_E7_4ITM.xml',
  'Items/72757.xml',
  'Items/72759.xml',
  'Items/72784.xml',
  'Items/72833.xml',
];
const itemIdentifiers = ['ITM-72757', 'ITM-72759', 'ITM-72784', 'ITM-72833'];

/** The RW package as a zip, optionally with every file below a folder. */
async function zipPackage(prefix = ''): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  for (const file of packageFiles) {
    files[`${prefix}${file}`] = new Uint8Array(await readFile(path.join(rwFolder, file)));
  }
  return zipSync(files);
}

let work: string;
let resultsFolder: string;

beforeEach(async () => {
  work = await mkdtemp(path.join(tmpdir(), 'qti-score-'));
  resultsFolder = path.join(work, 'results');
  await mkdir(resultsFolder);
  const result = await readFile(path.join(rwFolder, 'AssessmentResults/result1.xml'));
  await writeFile(path.join(resultsFolder, 'result1.xml'), result);
  await writeFile(path.join(resultsFolder, 'result2.xml'), result);
  await writeFile(path.join(resultsFolder, 'notes.txt'), 'not a result');
});

afterEach(async () => {
  await rm(work, { recursive: true, force: true });
});

async function readScored(file: string, folder = path.join(resultsFolder, 'processed')): Promise<Document> {
  return parse(await readFile(path.join(folder, file), 'utf8'));
}

function expectFullyScored(doc: Document): void {
  for (const identifier of itemIdentifiers) {
    expect(getScoreForItem(doc, identifier, 'SCORE')).toBe('1');
  }
  // the values the C# engine writes for this package (the items are weighted)
  expect(getScoreForTest(doc, 'TST-RW_E7_4ITM', 'SCORE')).toBe('7');
  expect(getScoreForTest(doc, 'TST-RW_E7_4ITM', 'SCORE_N')).toBe('4');
  expect(getScoreForTest(doc, 'TST-RW_E7_4ITM', 'SCORE_CATEGORY_aftrekken')).toBe('3');
  expect(getScoreForTest(doc, 'TST-RW_E7_4ITM', 'SCORE_CATEGORY_optellen')).toBe('4');
}

describe('readManifest', () => {
  it('finds the items and the test by resource type', async () => {
    const manifest = readManifest(await readFile(path.join(rwFolder, 'imsmanifest.xml'), 'utf8'));
    expect(manifest.items.map((item) => item.href)).toEqual(packageFiles.slice(2));
    expect(manifest.test).toEqual({ identifier: 'TST-RW_E7_4ITM', href: 'Test/RW_E7_4ITM.xml' });
  });
});

describe('openPackageZip', () => {
  it('reads a package whose files are below a folder in the zip', async () => {
    const qtiPackage = openPackageZip(await zipPackage('package/'));
    expect(qtiPackage.manifest.items).toHaveLength(4);
    expect(await qtiPackage.readText('Items/72757.xml')).toContain('ITM-72757');
  });

  it('throws when there is no manifest', () => {
    expect(() => openPackageZip(zipSync({ 'item.xml': new Uint8Array([60]) }))).toThrow('imsmanifest.xml');
  });
});

describe('scorePackage', () => {
  it('scores every result in the folder with a zipped package, like Console.ScoringEngine', async () => {
    const zipPath = path.join(work, 'package.zip');
    await writeFile(zipPath, await zipPackage());

    const result = await scorePackage({ packagePath: zipPath, resultsFolder });

    expect(result.files).toEqual(['result1.xml', 'result2.xml']);
    expect(result.items).toBe(4);
    expect((await readdir(path.join(resultsFolder, 'processed'))).sort()).toEqual(['result1.xml', 'result2.xml']);
    expectFullyScored(await readScored('result1.xml'));
    expectFullyScored(await readScored('result2.xml'));
  });

  it('scores with an unzipped package folder, and writes to the output folder given', async () => {
    const out = path.join(work, 'out');
    await scorePackage({ packagePath: rwFolder, resultsFolder, outputFolder: out });
    expectFullyScored(await readScored('result1.xml', out));
  });

  it('runs only the response processing when asked', async () => {
    await scorePackage({ packagePath: rwFolder, resultsFolder, run: 'responses' });
    const doc = await readScored('result1.xml');
    expect(getScoreForItem(doc, 'ITM-72757', 'SCORE')).toBe('1');
    expect(getScoreForTest(doc, 'TST-RW_E7_4ITM', 'SCORE')).toBeNull();
  });

  it('leaves the results it read alone', async () => {
    const before = await readFile(path.join(resultsFolder, 'result1.xml'), 'utf8');
    await scorePackage({ packagePath: rwFolder, resultsFolder });
    expect(await readFile(path.join(resultsFolder, 'result1.xml'), 'utf8')).toBe(before);
  });
});

describe('qti-score', () => {
  function capture() {
    const out: string[] = [];
    const err: string[] = [];
    return { io: { out: (t: string) => out.push(t), err: (t: string) => err.push(t) }, out, err };
  }

  it('scores a package and says where the results went', async () => {
    const zipPath = path.join(work, 'package.zip');
    await writeFile(zipPath, await zipPackage());
    const { io, out } = capture();

    expect(await main([zipPath, resultsFolder], io)).toBe(0);

    expect(out.join('\n')).toContain('Scored 2 assessment result(s) with 4 item(s)');
    expectFullyScored(await readScored('result1.xml'));
  });

  it('shows the usage on --help', async () => {
    const { io, out } = capture();
    expect(await main(['--help'], io)).toBe(0);
    expect(out.join('\n')).toContain('Usage: qti-score');
  });

  it('exits with 2 on wrong arguments', async () => {
    const { io, err } = capture();
    expect(await main([rwFolder], io)).toBe(2);
    expect(await main([rwFolder, resultsFolder, '--responses-only', '--outcomes-only'], io)).toBe(2);
    expect(await main(['--nope'], io)).toBe(2);
    expect(err.join('\n')).toContain('Usage: qti-score');
  });

  it('exits with 1 when the package cannot be read', async () => {
    const { io, err } = capture();
    expect(await main([path.join(work, 'missing.zip'), resultsFolder], io)).toBe(1);
    expect(err.join('\n')).toContain('error:');
  });
});
