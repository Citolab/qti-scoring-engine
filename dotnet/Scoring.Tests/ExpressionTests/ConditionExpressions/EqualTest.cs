using Citolab.QTI.ScoringEngine.Helpers;
using Citolab.QTI.ScoringEngine.Expressions.ConditionExpressions;
using Citolab.QTI.ScoringEngine.Tests;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Xml.Linq;
using Xunit;

namespace ScoringEngine.Tests.ExpressionsTests.ConditionExpressions
{
    /// <summary>The results of qti-equal are expression cases: conformance/cases/expressions-comparison.json.</summary>
    public class EqualTest
    {
        [Fact]
        public void ErrorNoFloat()
        {
            // arrange
            var contextInfo = TestHelper.GetDefaultResponseProcessingContextAndLogger(null);

            var base1 = "nofloat".ToBaseValue();
            var base2 = "1,234".ToBaseValue();

            var equal = new Equal();
            var equalElement = XElement.Parse("<qti-equal></qti-equal>");
            equalElement.Add(base1.ToXElement());
            equalElement.Add(base2.ToXElement());
            // act
            equal.Init(equalElement, TestHelper.GetExpressionFactory());
            var result = equal.Execute(contextInfo.Context);

            //assert
            contextInfo.MockLog.VerifyLog((state, t) => state.ContainsValue(" - 900001: couldn't convert nofloat and/or 1,234 to float."), LogLevel.Error, 1);
        }

        [Fact]
        public void ErrorUnsupportedToleranceMode()
        {
            // arrange
            var contextInfo = TestHelper.GetDefaultResponseProcessingContextAndLogger(null);

            var base1 = "nofloat".ToBaseValue();
            var base2 = "1,234".ToBaseValue();

            var equal = new Equal();
            var equalElement = XElement.Parse(@"<qti-equal tolerance-mode=""relative""></qti-equal>");
            equalElement.Add(base1.ToXElement());
            equalElement.Add(base2.ToXElement());
            // act
            equal.Init(equalElement, TestHelper.GetExpressionFactory());
            var result = equal.Execute(contextInfo.Context);

            //assert
            contextInfo.MockLog.VerifyLog((state, t) => state.ContainsValue(" - 900001: Unsupported tolerance-mode: relative"), LogLevel.Error, 1);
        }

    }
}
