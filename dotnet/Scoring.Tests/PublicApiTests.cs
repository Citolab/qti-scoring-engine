using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json.Nodes;
using System.Xml.Linq;
using Citolab.QTI.ScoringEngine.Helpers;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Citolab.QTI.ScoringEngine.Tests
{
    /// <summary>
    /// The behaviours of the public API that every package has: conformance/public-api.json. One
    /// test per behaviour that applies to C#; a behaviour without a test here fails.
    /// </summary>
    public class PublicApiTests
    {
        private const string Item = "Resources/2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml";
        private const string Result = "Resources/2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml";
        private const string Test = "Resources/2x/OutcomeProcessing/Test_Toets.xml";

        private static readonly Dictionary<string, Action> Tests = new Dictionary<string, Action>
        {
            ["takes-parsed-documents"] = TakesParsedDocuments,
            ["leaves-the-documents-handed-in-alone"] = LeavesTheDocumentsHandedInAlone,
            ["writes-the-scored-result-back-to-xml"] = WritesTheScoredResultBackToXml,
            ["logs-to-the-logger-handed-in"] = LogsToTheLoggerHandedIn,
            ["throws-when-the-items-are-missing"] = ThrowsWhenTheItemsAreMissing,
            ["throws-when-the-test-is-missing"] = ThrowsWhenTheTestIsMissing,
            ["adds-total-and-category-scores-as-a-new-document"] = AddsTotalAndCategoryScoresAsANewDocument,
        };

        private static List<string> Applicable() =>
            JsonNode.Parse(File.ReadAllText("public-api.json"))["behaviours"].AsArray()
                .Where(behaviour => behaviour["notIn"]?["dotnet"] == null)
                .Select(behaviour => behaviour["id"].GetValue<string>())
                .ToList();

        public static IEnumerable<object[]> Behaviours() => Applicable().Select(id => new object[] { id });

        [Theory]
        [MemberData(nameof(Behaviours))]
        public void Behaves(string id)
        {
            Assert.True(Tests.TryGetValue(id, out var test), $"No test for '{id}' of conformance/public-api.json");
            test();
        }

        [Fact]
        public void Tests_Only_Behaviours_That_Are_Listed() =>
            Assert.Empty(Tests.Keys.Except(Applicable()));

        private static XDocument Load(string path) => XDocument.Load(path);

        private static List<XDocument> ScoreResponses(ILogger logger = null) =>
            new ScoringEngine().ProcessResponses(new ResponseProcessingContext
            {
                AssessmentItems = new List<XDocument> { Load(Item) },
                AssessmentmentResults = new List<XDocument> { Load(Result) },
                Logger = logger,
            });

        private static void TakesParsedDocuments() =>
            Assert.Equal("1", ScoreResponses().Single().GetScoreForItem("ITM-50066", "SCORE"));

        private static void LeavesTheDocumentsHandedInAlone()
        {
            var item = Load(Item);
            var test = Load(Test);
            var result = Load(Result);
            var before = new[] { item, test, result }.Select(doc => doc.ToString()).ToList();

            var scored = new ScoringEngine().ProcessResponsesAndOutcomes(new ScoringContext
            {
                AssessmentItems = new List<XDocument> { item },
                AssessmentTest = test,
                AssessmentmentResults = new List<XDocument> { result },
            }).Single();

            Assert.Equal("1", scored.GetScoreForItem("ITM-50066", "SCORE"));
            Assert.NotSame(result, scored);
            Assert.Equal(before, new[] { item, test, result }.Select(doc => doc.ToString()).ToList());
        }

        private static void WritesTheScoredResultBackToXml()
        {
            var xml = ScoreResponses().Single().ToString();
            Assert.Equal("1", XDocument.Parse(xml).GetScoreForItem("ITM-50066", "SCORE"));
        }

        private static void LogsToTheLoggerHandedIn()
        {
            var logger = new CollectingLogger();
            Assert.Equal("1", ScoreResponses(logger).Single().GetScoreForItem("ITM-50066", "SCORE"));
            Assert.Contains(logger.Messages, message => message.StartsWith("Setting up"));
        }

        private static void ThrowsWhenTheItemsAreMissing() =>
            Assert.Throws<ScoringEngineException>(() => new ScoringEngine().ProcessResponses(new ResponseProcessingContext
            {
                AssessmentmentResults = new List<XDocument>(),
            }));

        private static void ThrowsWhenTheTestIsMissing() =>
            Assert.Throws<ScoringEngineException>(() => new ScoringEngine().ProcessOutcomes(new OutcomeProcessingContext
            {
                AssessmentmentResults = new List<XDocument>(),
            }));

        private static void AddsTotalAndCategoryScoresAsANewDocument()
        {
            var original = XDocument.Parse(
                @"<assessmentTest xmlns=""http://www.imsglobal.org/xsd/imsqti_v2p1"" identifier=""T""><testPart>" +
                @"<assessmentSection><assessmentItemRef identifier=""I1"" category=""a b""/></assessmentSection>" +
                "</testPart></assessmentTest>");
            var before = original.ToString();

            var added = ScoringEngine.AddTotalAndCategoryScores(original);

            Assert.Equal(before, original.ToString());
            Assert.Equal(XName.Get("qti-assessment-test", "http://www.imsglobal.org/xsd/imsqtiasi_v3p0"), added.Root.Name);
            var identifiers = added.Descendants()
                .Where(element => element.Name.LocalName == "qti-set-outcome-value")
                .Select(element => element.Attribute("identifier")?.Value)
                .ToList();
            foreach (var identifier in new[] { "SCORE_TOTAL", "SCORE_TOTAL_WEIGHTED", "SCORE_TOTAL_a", "SCORE_TOTAL_WEIGHTED_b" })
            {
                Assert.Contains(identifier, identifiers);
            }
        }

        private class CollectingLogger : ILogger
        {
            public List<string> Messages { get; } = new List<string>();

            public IDisposable BeginScope<TState>(TState state) => null;

            public bool IsEnabled(LogLevel logLevel) => true;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception exception, Func<TState, Exception, string> formatter) =>
                Messages.Add(formatter(state, exception));
        }
    }
}
