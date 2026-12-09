import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Logger } from '../core/logger.js';
import { scorePackage } from './package.js';

const USAGE = `Usage: qti-score <package> <results-folder> [options]

Scores every assessment result (*.xml) in <results-folder> with the items and the test of a
QTI package, and writes the scored results to <results-folder>/processed.

  <package>             the QTI package: a .zip file, or the folder it was unzipped to

Options:
  -o, --out <folder>    write the scored results here instead
      --responses-only  run the response processing of the items only
      --outcomes-only   run the outcome processing of the test only
      --strip-alphanumerics
                        compare a numeric response like "12 euro" as 12
  -v, --verbose         log every processing step
  -q, --quiet           log nothing, not even errors
  -h, --help            show this help
`;

export interface CliIo {
  out: (text: string) => void;
  err: (text: string) => void;
}

const defaultIo: CliIo = {
  out: (text) => process.stdout.write(`${text}\n`),
  err: (text) => process.stderr.write(`${text}\n`),
};

/** Runs the command line tool; resolves to the exit code. */
export async function main(argv: string[], io: CliIo = defaultIo): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        'responses-only': { type: 'boolean' },
        'outcomes-only': { type: 'boolean' },
        'strip-alphanumerics': { type: 'boolean' },
        verbose: { type: 'boolean', short: 'v' },
        quiet: { type: 'boolean', short: 'q' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (error) {
    io.err(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    io.out(USAGE);
    return 0;
  }
  if (positionals.length !== 2) {
    io.err(USAGE);
    return 2;
  }
  if (values['responses-only'] && values['outcomes-only']) {
    io.err('--responses-only and --outcomes-only cannot be combined.');
    return 2;
  }
  const [packagePath, resultsFolder] = positionals as [string, string];

  let errors = 0;
  const logger: Logger = values.quiet
    ? {}
    : {
        info: values.verbose ? (message) => io.err(`info: ${message}`) : undefined,
        warn: (message) => io.err(`warn: ${message}`),
        error: (message) => {
          errors++;
          io.err(`error: ${message}`);
        },
      };

  try {
    const result = await scorePackage({
      packagePath: path.resolve(packagePath),
      resultsFolder: path.resolve(resultsFolder),
      outputFolder: values.out ? path.resolve(values.out) : undefined,
      run: values['responses-only'] ? 'responses' : values['outcomes-only'] ? 'outcomes' : 'both',
      logger,
      options: { stripAlphanumericsFromNumericResponses: values['strip-alphanumerics'] ?? false },
    });
    if (!values.quiet) {
      io.out(
        `Scored ${result.files.length} assessment result(s) with ${result.items} item(s)` +
          `${result.test ? ` and test ${result.test}` : ''} in ${(result.milliseconds / 1000).toFixed(2)}s.`,
      );
      io.out(`Written to ${result.outputFolder}${errors ? ` (${errors} error(s) logged)` : ''}.`);
    }
    return 0;
  } catch (error) {
    io.err(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}
