using System;
using System.IO;
using System.Text.Json.Nodes;

namespace Citolab.QTI.ScoringEngine.Conformance
{
    /// <summary>
    /// Writes the "expected" values of every conformance case with the C# engine, the reference
    /// the TypeScript and Python packages are checked against.
    /// </summary>
    public static class Program
    {
        public static int Main()
        {
            var root = FindRepositoryRoot();
            if (root == null)
            {
                Console.Error.WriteLine("Run this inside the repository: conformance/cases was not found.");
                return 1;
            }
            var fixtures = Path.Combine(root, "fixtures");
            var changed = 0;
            var total = 0;
            foreach (var conformanceCase in ConformanceCase.LoadAll(Path.Combine(root, "conformance", "cases")))
            {
                total++;
                var expected = conformanceCase.Run(fixtures);
                if (JsonNode.DeepEquals(conformanceCase.Expected, expected))
                {
                    continue;
                }
                conformanceCase.Json["expected"] = expected;
                File.WriteAllText(conformanceCase.FilePath, conformanceCase.Json.ToJsonString(ConformanceCase.JsonOptions) + "\n");
                Console.WriteLine($"updated {conformanceCase.Name}");
                changed++;
            }
            Console.WriteLine($"{total} cases, {changed} updated.");
            return 0;
        }

        private static string FindRepositoryRoot()
        {
            for (var dir = new DirectoryInfo(Directory.GetCurrentDirectory()); dir != null; dir = dir.Parent)
            {
                if (Directory.Exists(Path.Combine(dir.FullName, "conformance", "cases")))
                {
                    return dir.FullName;
                }
            }
            return null;
        }
    }
}
