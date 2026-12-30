using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;

namespace VolosCodex.Infrastructure.ExternalServices
{
    public record RagChunk(
        [property: JsonPropertyName("text")] string Text,
        [property: JsonPropertyName("book")] string? Book,
        [property: JsonPropertyName("page")] int? Page,
        [property: JsonPropertyName("section")] string? Section,
        [property: JsonPropertyName("score")] double Score);

    /// <summary>Typed client for the Python LangChain rag-service (hybrid search + rerank).</summary>
    public class RagClient
    {
        private readonly HttpClient _http;
        private readonly ILogger<RagClient> _logger;

        public RagClient(HttpClient http, ILogger<RagClient> logger)
        {
            _http = http;
            _logger = logger;
        }

        public async Task<List<RagChunk>> SearchAsync(string query, string system, int? k = null, CancellationToken ct = default)
        {
            var response = await _http.PostAsJsonAsync("/search", new { query, system, k }, ct);
            response.EnsureSuccessStatusCode();
            var chunks = await response.Content.ReadFromJsonAsync<List<RagChunk>>(cancellationToken: ct) ?? new();
            var details = chunks.Select((c, i) =>
                $"  #{i + 1} score={c.Score:F4} {c.Book} p.{c.Page} [{c.Section ?? "-"}] ({c.Text.Length} chars)\n" +
                $"     {Preview(c.Text)}");
            _logger.LogInformation(
                "RAG OUTPUT query: '{Query}' system: {System} k: {K} -> {Count} chunks\n{Chunks}",
                query, system, k, chunks.Count, chunks.Count == 0 ? "  (no results)" : string.Join("\n", details));
            return chunks;
        }

        private static string Preview(string text)
        {
            var flat = text.Replace("\r", " ").Replace("\n", " ");
            return flat.Length > 300 ? flat[..300] + "…" : flat;
        }
    }
}
