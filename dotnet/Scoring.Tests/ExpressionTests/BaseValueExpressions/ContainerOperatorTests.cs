using Citolab.QTI.ScoringEngine.Interfaces;
using Citolab.QTI.ScoringEngine.Model;
using System.Collections.Generic;
using System.Xml.Linq;
using Xunit;

namespace Citolab.QTI.ScoringEngine.Tests.ExpressionTests.BaseValueExpressions
{
    /// <summary>The results of the other container operators are expression cases: conformance/cases/expressions-containers.json.</summary>
    public class ContainerOperatorTests
    {
        private static BaseValue Apply(string qtiXml)
        {
            var context = TestHelper.GetDefaultResponseProcessingContext(
                TestHelper.CreateAssessmentItem(new List<OutcomeDeclaration>()));
            var expression = TestHelper.GetExpressionFactory().GetValueExpression(XElement.Parse(qtiXml), true);
            return expression.Apply(context);
        }

        [Fact]
        public void Random_Returns_A_Value_Of_The_Container()
        {
            var result = Apply(@"<qti-random>
                    <qti-multiple>
                        <qti-base-value base-type=""identifier"">ChoiceA</qti-base-value>
                        <qti-base-value base-type=""identifier"">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-random>");

            Assert.Equal(Cardinality.Single, result.Cardinality);
            Assert.Contains(result.Value, new[] { "ChoiceA", "ChoiceB" });
        }

    }
}
