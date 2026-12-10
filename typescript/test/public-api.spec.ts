import { describe, expect, it } from "vitest";
import * as browserEntry from "../src/browser.js";
import * as universalEntry from "../src/universal.js";
import {
  getDocument,
  getScoreForItem,
  isBrowser,
  loadResource,
  spyLogger,
} from "./helpers.js";

/**
 * The behaviours of the public API that every package has: conformance/public-api.json. One
 * test per behaviour that applies to TypeScript; a behaviour without a test here fails.
 */
interface Behaviour {
  id: string;
  description: string;
  notIn?: Record<string, string>;
}

const [list] = Object.values(
  import.meta.glob<{ behaviours: Behaviour[] }>(
    "../../conformance/public-api.json",
    { eager: true, import: "default" },
  ),
);
const applicable = list!.behaviours
  .filter((behaviour) => !behaviour.notIn?.typescript)
  .map((behaviour) => behaviour.id);

const item = "2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml";
const result =
  "2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml";
const test = "2x/OutcomeProcessing/Test_Toets.xml";

type Api = typeof universalEntry | typeof browserEntry;

const tests: Record<string, (api: Api) => void> = {
  "takes-parsed-documents": (api) => {
    const [scored] = api.processResponses({
      assessmentItems: [getDocument(item)],
      assessmentResults: [getDocument(result)],
    });
    expect(getScoreForItem(scored!, "ITM-50066", "SCORE")).toBe("1");
  },

  "takes-xml-as-text": (api) => {
    const [scored] = api.processResponses({
      assessmentItems: [loadResource(item)],
      assessmentResults: [loadResource(result)],
    });
    expect(getScoreForItem(scored!, "ITM-50066", "SCORE")).toBe("1");
  },

  "leaves-the-documents-handed-in-alone": (api) => {
    const documents = [
      getDocument(item),
      getDocument(test),
      getDocument(result),
    ] as const;
    const before = documents.map((doc) => api.serialize(doc));
    const [assessmentItem, assessmentTest, assessmentResult] = documents;
    const [scored] = api.processResponsesAndOutcomes({
      assessmentItems: [assessmentItem],
      assessmentTest,
      assessmentResults: [assessmentResult],
    });
    expect(getScoreForItem(scored!, "ITM-50066", "SCORE")).toBe("1");
    expect(scored).not.toBe(assessmentResult);
    expect(documents.map((doc) => api.serialize(doc))).toEqual(before);
  },

  "writes-the-scored-result-back-to-xml": (api) => {
    const [scored] = api.processResponses({
      assessmentItems: [loadResource(item)],
      assessmentResults: [loadResource(result)],
    });
    expect(
      getScoreForItem(api.parse(api.serialize(scored!)), "ITM-50066", "SCORE"),
    ).toBe("1");
  },

  "logs-to-the-logger-handed-in": (api) => {
    const logger = spyLogger();
    const [scored] = api.processResponses({
      assessmentItems: [loadResource(item)],
      assessmentResults: [loadResource(result)],
      logger,
    });
    expect(getScoreForItem(scored!, "ITM-50066", "SCORE")).toBe("1");
    expect(
      logger.info.mock.calls.some(([message]) =>
        String(message).startsWith("Setting up"),
      ),
    ).toBe(true);
  },

  "throws-when-the-items-are-missing": (api) => {
    expect(() =>
      api.processResponses({ assessmentResults: [] } as unknown as Parameters<
        typeof api.processResponses
      >[0]),
    ).toThrow(api.ScoringEngineError);
  },

  "throws-when-the-test-is-missing": (api) => {
    expect(() =>
      api.processOutcomes({ assessmentResults: [] } as unknown as Parameters<
        typeof api.processOutcomes
      >[0]),
    ).toThrow(api.ScoringEngineError);
  },

  "adds-total-and-category-scores-as-a-new-document": (api) => {
    const original = api.parse(
      '<assessmentTest xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1" identifier="T"><testPart>' +
        '<assessmentSection><assessmentItemRef identifier="I1" category="a b"/></assessmentSection>' +
        "</testPart></assessmentTest>",
    );
    const before = api.serialize(original);
    const added = api.addTotalAndCategoryScores(original);
    expect(api.serialize(original)).toBe(before);
    expect(added.documentElement.localName).toBe("qti-assessment-test");
    expect(added.documentElement.namespaceURI).toBe(
      "http://www.imsglobal.org/xsd/imsqtiasi_v3p0",
    );
    const identifiers = Array.from(
      added.getElementsByTagNameNS("*", "qti-set-outcome-value"),
    ).map((element) => element.getAttribute("identifier"));
    expect(identifiers).toEqual(
      expect.arrayContaining([
        "SCORE_TOTAL",
        "SCORE_TOTAL_WEIGHTED",
        "SCORE_TOTAL_a",
        "SCORE_TOTAL_WEIGHTED_b",
      ]),
    );
  },

  "parses-xml-with-a-byte-order-mark-and-a-declaration": (api) => {
    const doc = api.parse(
      '﻿<?xml version="1.0" encoding="utf-8"?><assessmentResult/>',
    );
    expect(doc.documentElement.localName).toBe("assessmentResult");
  },

  "throws-on-xml-that-does-not-parse": (api) => {
    expect(() =>
      api.parse("<assessmentResult><itemResult></assessmentResult>"),
    ).toThrow(api.ScoringEngineError);
  },
};

// In a browser both entries work; in Node only the universal one has a parser.
const entries = isBrowser
  ? ([
      ["browser", browserEntry],
      ["universal", universalEntry],
    ] as const)
  : ([["universal", universalEntry]] as const);

describe.each(entries)("the public API of the %s entry", (_name, api) => {
  it.each(applicable)("%s", (id) => {
    const behaviourTest = tests[id];
    expect(
      behaviourTest,
      `no test for '${id}' of conformance/public-api.json`,
    ).toBeDefined();
    behaviourTest!(api);
  });

  it("tests only behaviours that are listed", () => {
    expect(Object.keys(tests).filter((id) => !applicable.includes(id))).toEqual(
      [],
    );
  });
});
