using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json.Nodes;
using Citolab.QTI.ScoringEngine.Conformance;
using Xunit;

namespace ScoringEngine.Tests
{
    /// <summary>
    /// The conformance cases shared with the TypeScript and Python packages. Their expected
    /// values were written by this engine (dotnet/Conformance), so a failure here means the C#
    /// engine changed behaviour: if that was intended, run the generator again and commit the
    /// updated cases, which the other packages must then match.
    /// </summary>
    public class ConformanceTests
    {
        public static IEnumerable<object[]> Cases() =>
            ConformanceCase.LoadAll("Conformance").Select(c => new object[] { c.Name });

        [Theory]
        [MemberData(nameof(Cases))]
        public void ScoresAsTheCaseExpects(string name)
        {
            var conformanceCase = ConformanceCase.Load(Path.Combine("Conformance", $"{name}.json"));
            var actual = conformanceCase.Run("Resources");
            Assert.True(
                JsonNode.DeepEquals(conformanceCase.Expected, actual),
                $"{name} scores differently than conformance/cases/{name}.json expects. Scored:\n" +
                actual.ToJsonString(ConformanceCase.JsonOptions));
        }
    }
}
