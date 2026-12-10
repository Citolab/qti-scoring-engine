using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Xml.Linq;
using Citolab.QTI.ScoringEngine.Helpers;
using Citolab.QTI.ScoringEngine.Interfaces;

namespace Citolab.QTI.ScoringEngine.Conformance
{
    /// <summary>
    /// A case of the conformance suite shared by the C#, TypeScript and Python packages: fixture
    /// files to score, how to score them, and the outcome values every engine must give. See
    /// conformance/README.md.
    /// </summary>
    public class ConformanceCase
    {
        public static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            WriteIndented = true,
            NewLine = "\n",
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        };

        public string Name { get; private set; }
        public string FilePath { get; private set; }
        public JsonObject Json { get; private set; }

        public JsonNode Expected => Json["expected"];

        /// <summary>A case with candidates: each candidate's responses with the outcome values they score.</summary>
        public bool HasCandidates => Json["candidates"] != null;

        /// <summary>An expression case: expressions with their results instead of files to score.</summary>
        public bool IsExpressionCase => Json["processing"]?.GetValue<string>() == "expressions";

        public static ConformanceCase Load(string filePath) => new ConformanceCase
        {
            Name = Path.GetFileNameWithoutExtension(filePath),
            FilePath = filePath,
            Json = JsonNode.Parse(File.ReadAllText(filePath)).AsObject(),
        };

        public static IEnumerable<ConformanceCase> LoadAll(string casesFolder) =>
            Directory.GetFiles(casesFolder, "*.json")
                .OrderBy(file => file, StringComparer.Ordinal)
                .Select(Load);

        /// <summary>
        /// The case as this engine would write it: for an expression case, the result of every
        /// expression in its "expected"; otherwise the outcome values of every result file.
        /// </summary>
        public JsonObject WithExpectedValues(string fixturesFolder)
        {
            var json = Json.DeepClone().AsObject();
            if (IsExpressionCase)
            {
                foreach (var entry in json["expressions"].AsArray().Select(node => node.AsObject()))
                {
                    entry["expected"] = ExpressionCase.Evaluate(entry["expression"].GetValue<string>());
                }
            }
            else if (json["candidates"] is JsonArray candidates)
            {
                foreach (var candidate in candidates.Select(node => node.AsObject()))
                {
                    var result = CandidateResult(candidate["responses"].AsObject());
                    candidate["expected"] = Outcomes(Score(fixturesFolder, new List<XDocument> { result })[0]);
                }
            }
            else
            {
                json["expected"] = Run(fixturesFolder);
            }
            return json;
        }

        /// <summary>
        /// What differs between the case and the case as this engine would write it: the
        /// description of each expression whose result differs, or the scored outcome values.
        /// </summary>
        public IEnumerable<string> Differences(JsonObject withExpectedValues)
        {
            if (Json["candidates"] is JsonArray candidates)
            {
                var scoredCandidates = withExpectedValues["candidates"].AsArray();
                for (var i = 0; i < candidates.Count; i++)
                {
                    var candidate = candidates[i].AsObject();
                    if (!candidate.ContainsKey("expected") || !JsonNode.DeepEquals(candidate["expected"], scoredCandidates[i]["expected"]))
                    {
                        yield return $"{candidate["description"]}\n  scores {scoredCandidates[i]["expected"].ToJsonString()}";
                    }
                }
                yield break;
            }
            if (!IsExpressionCase)
            {
                if (!JsonNode.DeepEquals(Expected, withExpectedValues["expected"]))
                {
                    yield return "Scored:\n" + withExpectedValues["expected"].ToJsonString(JsonOptions);
                }
                yield break;
            }
            var expected = Json["expressions"].AsArray();
            var actual = withExpectedValues["expressions"].AsArray();
            for (var i = 0; i < expected.Count; i++)
            {
                var entry = expected[i].AsObject();
                if (!entry.ContainsKey("expected") || !JsonNode.DeepEquals(entry["expected"], actual[i]["expected"]))
                {
                    yield return $"{entry["description"]}: {entry["expression"]}\n  gives {actual[i]["expected"]?.ToJsonString() ?? "null"}";
                }
            }
        }

        /// <summary>Scores the case and returns its outcome values, by result file.</summary>
        public JsonObject Run(string fixturesFolder)
        {
            XDocument load(string path) => XDocument.Load(Path.Combine(fixturesFolder, path));
            List<string> paths(string key) =>
                Json[key]?.AsArray().Select(node => node.GetValue<string>()).ToList() ?? new List<string>();

            var resultPaths = paths("results");
            var scored = Score(fixturesFolder, resultPaths.Select(load).ToList());

            var expected = new JsonObject();
            for (var i = 0; i < resultPaths.Count; i++)
            {
                expected[resultPaths[i]] = Outcomes(scored[i]);
            }
            return expected;
        }

        /// <summary>Scores assessment results with the items, test and options of the case.</summary>
        private List<XDocument> Score(string fixturesFolder, List<XDocument> assessmentResults)
        {
            XDocument load(string path) => XDocument.Load(Path.Combine(fixturesFolder, path));
            List<string> paths(string key) =>
                Json[key]?.AsArray().Select(node => node.GetValue<string>()).ToList() ?? new List<string>();

            var items = paths("items").Select(load).ToList();
            var test = Json["test"] is JsonNode testPath ? load(testPath.GetValue<string>()) : null;
            if (test != null && (Json["addTotalAndCategoryScores"]?.GetValue<bool>() ?? false))
            {
                test = ScoringEngine.AddTotalAndCategoryScores(test);
            }

            var options = new ResponseProcessingScoringsOptions();
            if (Json["options"] is JsonObject optionsJson)
            {
                options.StripAlphanumericsFromNumericResponses =
                    optionsJson["stripAlphanumericsFromNumericResponses"]?.GetValue<bool>() ?? false;
                if (optionsJson["qtiContextFields"] is JsonObject fields)
                {
                    options.QtiContextFields = fields.ToDictionary(field => field.Key, field => field.Value.GetValue<string>());
                }
            }

            var context = new ScoringContext
            {
                AssessmentItems = items,
                AssessmentTest = test,
                AssessmentmentResults = assessmentResults,
            };
            var engine = new ScoringEngine();
            var processing = Json["processing"]?.GetValue<string>() ?? "both";
            return processing switch
            {
                "responses" => engine.ProcessResponses(context, options),
                "outcomes" => engine.ProcessOutcomes(context),
                "both" => engine.ProcessResponsesAndOutcomes(context, options),
                _ => throw new InvalidOperationException($"{Name}: unknown processing '{processing}'"),
            };
        }

        /// <summary>
        /// The assessment result of a candidate in a case: an itemResult for every item the
        /// responses name, with a responseVariable for every response. See conformance/README.md.
        /// </summary>
        public static XDocument CandidateResult(JsonObject responses)
        {
            XNamespace ns = "http://www.imsglobal.org/xsd/imsqti_result_v2p2";
            var root = new XElement(ns + "assessmentResult", new XElement(ns + "context", new XAttribute("sourcedId", "900001")));
            foreach (var item in responses)
            {
                var itemResult = new XElement(ns + "itemResult", new XAttribute("identifier", item.Key), new XAttribute("sessionStatus", "final"));
                foreach (var response in item.Value.AsObject())
                {
                    var variable = response.Value.AsObject();
                    var values = variable["values"] is JsonArray members
                        ? members.Select(member => member.GetValue<string>()).ToList()
                        : variable["value"] is JsonNode single ? new List<string> { single.GetValue<string>() } : new List<string>();
                    itemResult.Add(new XElement(ns + "responseVariable",
                        new XAttribute("identifier", response.Key),
                        new XAttribute("cardinality", variable["cardinality"].GetValue<string>()),
                        new XAttribute("baseType", variable["baseType"].GetValue<string>()),
                        new XElement(ns + "candidateResponse", values.Select(value => new XElement(ns + "value", value)))));
                }
                root.Add(itemResult);
            }
            return new XDocument(root);
        }

        /// <summary>The outcome variables of every item and test result, by identifier.</summary>
        public static JsonObject Outcomes(XDocument assessmentResult)
        {
            JsonObject collect(string elementName)
            {
                var byIdentifier = new JsonObject();
                foreach (var result in assessmentResult.Root.Elements().Where(e => e.Name.LocalName == elementName))
                {
                    var outcomes = new JsonObject();
                    foreach (var outcome in result.Elements().Where(e => e.Name.LocalName == "outcomeVariable"))
                    {
                        outcomes[outcome.Attribute("identifier")?.Value ?? ""] = Value(outcome);
                    }
                    byIdentifier[result.Attribute("identifier")?.Value ?? ""] = outcomes;
                }
                return byIdentifier;
            }

            var json = new JsonObject { ["itemResults"] = collect("itemResult") };
            var testResults = collect("testResult");
            if (testResults.Count > 0)
            {
                json["testResults"] = testResults;
            }
            return json;
        }

        /// <summary>
        /// A value as JSON: a string for a single value, an array for multiple and ordered, an
        /// object by field identifier for a record, and null when there is no value.
        /// </summary>
        private static JsonNode Value(XElement outcomeVariable)
        {
            var values = outcomeVariable.Elements().Where(e => e.Name.LocalName == "value").ToList();
            switch (outcomeVariable.Attribute("cardinality")?.Value)
            {
                case "record":
                    var record = new JsonObject();
                    foreach (var value in values)
                    {
                        record[value.Attribute("fieldIdentifier")?.Value ?? ""] = value.Value;
                    }
                    return record;
                case "multiple":
                case "ordered":
                    return new JsonArray(values.Select(value => (JsonNode)JsonValue.Create(value.Value)).ToArray());
                default:
                    return values.Count == 0 ? null
                        : values.Count == 1 ? JsonValue.Create(values[0].Value)
                        : new JsonArray(values.Select(value => (JsonNode)JsonValue.Create(value.Value)).ToArray());
            }
        }
    }
}
