/**
 * The browser entry: XML is parsed and written by the browser's own DOMParser and
 * XMLSerializer, so nothing else is bundled.
 */
import { bindPlatform } from './core/public-api.js';
import { ScoringEngineError } from './core/errors.js';
import { stripByteOrderMark, type XmlPlatform } from './core/xml.js';

export * from './core/public-api.js';

export const browserPlatform: XmlPlatform = {
  parse(xml) {
    const doc = new DOMParser().parseFromString(stripByteOrderMark(xml), 'application/xml');
    // DOMParser does not throw on bad XML: it returns a document with a parsererror in it
    const error = doc.getElementsByTagName('parsererror')[0];
    if (error) {
      throw new ScoringEngineError(`Invalid XML: ${error.textContent?.trim() ?? ''}`);
    }
    return doc;
  },
  serialize(node) {
    return new XMLSerializer().serializeToString(node);
  },
};

const bound = bindPlatform(browserPlatform);

export const {
  engine,
  processResponses,
  processOutcomes,
  processResponsesAndOutcomes,
  parse,
  serialize,
  addTotalAndCategoryScores,
} = bound;
