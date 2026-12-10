using Microsoft.Extensions.Logging;
using Moq;
using Citolab.QTI.ScoringEngine.Helpers;
using Citolab.QTI.ScoringEngine.Model;
using Citolab.QTI.ScoringEngine.OutcomeProcessing;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Xml.Linq;
using Xunit;

namespace Citolab.QTI.ScoringEngine.Tests.OutcomeProcessingTests
{
    /// <summary>The tests that only score fixtures are outcome cases: conformance/cases/outcomes-*.json.</summary>
    public class AddedVariablesTests
    {
        /// <summary>
        /// Verify that the SCORE_TOTAL_WEIGHTED  and SCORE_TOTAL nodes are correct when WEIGHT hasn't been set
        /// </summary>
        [Fact]
        public void OutcomeProcessing_Without_Weights()
        {
            var mockLogger = new Mock<ILogger>();
            var assessmentResult = TestHelper.AddVariablesAndStartOutcomeProcessing("Test_Toets_Without_Weights", "AssessmentResult_Add_OutcomeVariable", mockLogger);

            // missing weight identifier must be logged as a warning
            mockLogger.VerifyLog((state, t) => state.ContainsValue("TST-Test_toets - 900001: Cannot find weight: WEIGHT for item: ITM-SN02945"), LogLevel.Error, 4);

            Assert.Equal("2", assessmentResult.GetScoreForTest("TST-Test_toets", "SCORE_TOTAL"));
            Assert.Equal("2", assessmentResult.GetScoreForTest("TST-Test_toets", "SCORE_TOTAL_WEIGHTED"));
        }


        /// <summary>
        /// BUG: https://github.com/Citolab/qti-scoring-engine/issues/1
        /// </summary>
        [Fact]
        public void OutcomeProcessing_Replaces_Score()
        {
            var assessmentResult = TestHelper.AddVariablesAndStartOutcomeProcessing("Test_Toets", "AssessmentResult_Update_OutcomeVariable_With_Score");
            var numberOfOutcomeScoreTotalElements = assessmentResult.FindElementsByElementAndAttributeValue("outcomeVariable", "identifier", "SCORE_TOTAL").Count();
            var numberOfOutcomeScoreElements = assessmentResult.FindElementByName("testResult").FindElementsByElementAndAttributeValue("outcomeVariable", "identifier", "SCORE").Count();

            Assert.Equal(1, numberOfOutcomeScoreTotalElements);
            Assert.Equal(1, numberOfOutcomeScoreElements);
        }


        [Fact]
        public void OutcomeProcessing_Correct_BaseType()
        {
            var assessmentResultFloat = TestHelper.AddVariablesAndStartOutcomeProcessing("Test_Toets_Float", "AssessmentResult_BaseType_Check");
            var assessmentResultInteger = TestHelper.AddVariablesAndStartOutcomeProcessing("Test_Toets", "AssessmentResult_BaseType_Check");

            var baseTypeFloat = assessmentResultFloat.FindElementByName("testResult").FindElementsByElementAndAttributeValue("outcomeVariable", "identifier", "SCORE").First().GetAttributeValue("baseType");
            var baseTypeInteger = assessmentResultInteger.FindElementByName("testResult").FindElementsByElementAndAttributeValue("outcomeVariable", "identifier", "SCORE").First().GetAttributeValue("baseType");
           
            Assert.Equal("float", baseTypeFloat);
            Assert.Equal("integer", baseTypeInteger);
        }

    }
}
