using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Nodes;
using System.Xml.Linq;
using Citolab.QTI.ScoringEngine.Helpers;
using Citolab.QTI.ScoringEngine.Model;
using Citolab.QTI.ScoringEngine.ResponseProcessing;
using Microsoft.Extensions.Logging.Abstractions;

namespace Citolab.QTI.ScoringEngine.Conformance
{
    /// <summary>
    /// Evaluates one expression of an expression case: a QTI expression on its own, in the
    /// response processing of an item without declarations. See conformance/README.md.
    /// </summary>
    public static class ExpressionCase
    {
        private const string Item =
            "<assessmentItem xmlns=\"http://www.imsglobal.org/xsd/imsqti_v2p2\" identifier=\"ITM-EXPRESSION\" title=\"expression\" timeDependent=\"false\">" +
            "<responseProcessing/></assessmentItem>";

        private const string Result =
            "<assessmentResult xmlns=\"http://www.imsglobal.org/xsd/imsqti_result_v2p2\"><context sourcedId=\"900001\"/></assessmentResult>";

        /// <summary>
        /// The result as JSON: true or false for a condition, null for NULL, otherwise the value
        /// with its base type (see Value).
        /// </summary>
        public static JsonNode Evaluate(string expressionXml)
        {
            var logger = NullLogger.Instance;
            var factory = new ExpressionFactory(null, logger);
            var item = new AssessmentItem(logger, XDocument.Parse(Item), factory)
            {
                OutcomeDeclarations = new Dictionary<string, OutcomeDeclaration>(),
                ResponseDeclarations = new Dictionary<string, ResponseDeclaration>(),
            };
            var assessmentResult = new AssessmentResult(logger, XDocument.Parse(Result));
            assessmentResult.ItemResults.Add(item.Identifier, new ItemResult
            {
                Identifier = item.Identifier,
                OutcomeVariables = new Dictionary<string, OutcomeVariable>(),
                ResponseVariables = new Dictionary<string, ResponseVariable>(),
            });
            var context = new ResponseProcessorContext(logger, assessmentResult, item);

            var element = XElement.Parse(expressionXml);
            var condition = factory.GetConditionExpression(element, false);
            if (condition != null)
            {
                return JsonValue.Create(condition.Execute(context));
            }
            var expression = factory.GetValueExpression(element, false)
                ?? throw new InvalidOperationException($"Not an expression: {element.Name.LocalName}");
            return Value(expression.Apply(context));
        }

        /// <summary>
        /// A value as JSON: its baseType, and its cardinality when it has one; then value for a
        /// single value, values for the members of a container, fields for a record.
        /// </summary>
        private static JsonNode Value(BaseValue value)
        {
            if (value == null)
            {
                return null;
            }
            var json = new JsonObject { ["baseType"] = value.BaseType.GetString() };
            if (value.Cardinality is Cardinality cardinality)
            {
                json["cardinality"] = cardinality.ToString().ToLowerInvariant();
            }
            if (value.Value != null)
            {
                json["value"] = value.Value;
            }
            if (value.Values != null)
            {
                json["values"] = new JsonArray(value.Values.Select(member => (JsonNode)JsonValue.Create(member)).ToArray());
            }
            if (value.Fields != null)
            {
                var fields = new JsonObject();
                foreach (var field in value.Fields.OrderBy(field => field.Key, StringComparer.Ordinal))
                {
                    fields[field.Key] = Value(field.Value);
                }
                json["fields"] = fields;
            }
            return json;
        }
    }
}
