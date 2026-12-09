/**
 * The universal entry, for Node, Deno, Bun and workers: XML is parsed and written by
 * @xmldom/xmldom, which runs anywhere JavaScript does.
 */
import { DOMParser, XMLSerializer, type Document as XmldomDocument, type Node as XmldomNode } from '@xmldom/xmldom';
import { bindPlatform } from './core/public-api.js';
import { ScoringEngineError } from './core/errors.js';
import { stripByteOrderMark, type XmlPlatform } from './core/xml.js';

export * from './core/public-api.js';

export const universalPlatform: XmlPlatform = {
  parse(xml) {
    try {
      const doc = new DOMParser({
        onError: (level, message) => {
          if (level !== 'warning') {
            throw new ScoringEngineError(`Invalid XML: ${message}`);
          }
        },
      }).parseFromString(stripByteOrderMark(xml), 'application/xml');
      return doc as unknown as Document;
    } catch (error) {
      if (error instanceof ScoringEngineError) throw error;
      throw new ScoringEngineError(`Invalid XML: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
  serialize(node) {
    return new XMLSerializer().serializeToString(node as unknown as XmldomNode | XmldomDocument);
  },
};

const bound = bindPlatform(universalPlatform);

export const {
  engine,
  processResponses,
  processOutcomes,
  processResponsesAndOutcomes,
  parse,
  serialize,
  addTotalAndCategoryScores,
} = bound;
