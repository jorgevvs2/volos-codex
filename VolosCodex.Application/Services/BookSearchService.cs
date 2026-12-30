using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using VolosCodex.Application.Utils;
using VolosCodex.Domain;
using VolosCodex.Domain.Interfaces;
using VolosCodex.Infrastructure.ExternalServices;

namespace VolosCodex.Application.Services
{
    /// <summary>
    /// Retrieves rulebook context from the LangChain rag-service (hybrid BM25 + vector search, reranked).
    /// Each returned entry carries a "[Livro, p. N]" header so the model can cite its sources.
    /// </summary>
    public class BookSearchService
    {
        // Small LLM + CPU: fewer, better chunks keep the prompt short and latency down.
        private const int TopK = 3;

        // Questions up to this many words are expanded into search keywords before hitting the RAG.
        private const int MaxWordsToRewrite = 4;
        private const int RewriteMaxTokens = 40;
        private const int MaxRewriteWords = 12;
        private const int RewriteCacheLimit = 500;

        private static readonly ConcurrentDictionary<string, string> RewriteCache = new();

        private readonly RagClient _ragClient;
        private readonly IQuestionRepository _questionRepository;
        private readonly PromptBuilder _promptBuilder;
        private readonly ILogger<BookSearchService> _logger;

        public BookSearchService(
            RagClient ragClient,
            IQuestionRepository questionRepository,
            PromptBuilder promptBuilder,
            ILogger<BookSearchService> logger)
        {
            _ragClient = ragClient;
            _questionRepository = questionRepository;
            _promptBuilder = promptBuilder;
            _logger = logger;
        }

        public async Task<List<string>> SearchKeywordInBooksAsync(string query, RpgSystem system)
        {
            if (string.IsNullOrWhiteSpace(query))
            {
                return new List<string>();
            }

            var original = query.Trim();
            var rewritten = await RewriteQueryAsync(original, system);

            // The rewrite finds tables the bare question misses ("adaga"), but its generic words can also bury
            // the right chunk ("sortudo talento"), so search with both and keep the best-scored chunks.
            var queries = new[] { original, rewritten }.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            _logger.LogInformation("Searching for queries: {Queries} in system: {System}", string.Join(" | ", queries), system);
            var results = await Task.WhenAll(queries.Select(q => _ragClient.SearchAsync(q, system.ToString(), TopK)));

            return MergeByScore(results).Select(FormatChunk).ToList();
        }

        // A chunk found by both queries counts once, with its highest score.
        private static IEnumerable<RagChunk> MergeByScore(IEnumerable<List<RagChunk>> results) =>
            results.SelectMany(r => r)
                .GroupBy(c => (c.Book, c.Page, c.Text))
                .Select(g => g.MaxBy(c => c.Score)!)
                .OrderByDescending(c => c.Score)
                .Take(TopK);

        // Short questions ("adaga") match the book's back index better than the rules text, so the LLM expands
        // them into keywords (type of subject + rule fields). Falls back to the original query on any problem.
        private async Task<string> RewriteQueryAsync(string query, RpgSystem system)
        {
            if (query.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length > MaxWordsToRewrite)
            {
                return query;
            }

            var cacheKey = $"{system}|{query.ToLowerInvariant()}";
            if (RewriteCache.TryGetValue(cacheKey, out var cached))
            {
                return cached;
            }

            try
            {
                var raw = await _questionRepository.AskQuestionAsync(
                    _promptBuilder.BuildQueryRewritePrompt(system), query, system, RewriteMaxTokens);

                var rewritten = CleanRewrite(raw);
                if (string.IsNullOrWhiteSpace(rewritten))
                {
                    return query;
                }

                // Always keep the player's own words in the query.
                if (!rewritten.Contains(query, StringComparison.OrdinalIgnoreCase))
                {
                    rewritten = $"{query} {rewritten}";
                }

                _logger.LogInformation("QUERY REWRITE '{Original}' -> '{Rewritten}'", query, rewritten);

                if (RewriteCache.Count >= RewriteCacheLimit) RewriteCache.Clear();
                RewriteCache[cacheKey] = rewritten;
                return rewritten;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Query rewrite failed; using the original query.");
                return query;
            }
        }

        // Keeps the first line and drops quotes, arrows and bullets a small model may add.
        private static string CleanRewrite(string raw)
        {
            var line = (raw ?? string.Empty)
                .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .FirstOrDefault() ?? string.Empty;

            var arrow = line.LastIndexOf("->", StringComparison.Ordinal);
            if (arrow >= 0) line = line[(arrow + 2)..];

            line = line.Trim().Trim('"', '\'', '`', '-', '*', ' ');

            // A rambling rewrite dilutes the search; keep it short.
            var words = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            return string.Join(' ', words.Take(MaxRewriteWords));
        }

        private static string FormatChunk(RagChunk chunk)
        {
            var book = Path.GetFileNameWithoutExtension(chunk.Book ?? "livro");
            var location = chunk.Page.HasValue ? $"{book}, p. {chunk.Page}" : book;
            var section = string.IsNullOrWhiteSpace(chunk.Section) ? "" : $" — {chunk.Section}";
            return $"[{location}{section}]\n{chunk.Text}";
        }
    }
}
