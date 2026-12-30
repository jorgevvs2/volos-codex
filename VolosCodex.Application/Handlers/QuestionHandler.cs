using System.Runtime.CompilerServices;
using Microsoft.Extensions.Logging;
using VolosCodex.Application.Services;
using VolosCodex.Domain;

namespace VolosCodex.Application.Handlers
{
    public class QuestionHandler
    {
        private readonly PromptService _promptService;
        private readonly BookSearchService _bookSearchService;
        private readonly ILogger<QuestionHandler> _logger;

        public QuestionHandler(PromptService promptService, BookSearchService bookSearchService, ILogger<QuestionHandler> logger)
        {
            _promptService = promptService;
            _bookSearchService = bookSearchService;
            _logger = logger;
        }

        public async Task<string> HandleQuestionAsync(string userQuestion, RpgSystem system, string? language = null)
        {
            _logger.LogInformation("Starting to handle question: {UserQuestion} for System: {System}", userQuestion, system);

            try
            {
                var (pages, fallbackMessage) = await GetContextAsync(userQuestion, system, language);
                if (fallbackMessage != null) return fallbackMessage;

                _logger.LogInformation("Sending final prompt with context to AI...");
                var answer = await _promptService.SendQuestionPromptAsync(userQuestion, system, pages);
                _logger.LogInformation("Received answer from AI.");

                return answer;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error handling question: {UserQuestion}", userQuestion);
                throw;
            }
        }

        /// <summary>Same flow as <see cref="HandleQuestionAsync"/>, but yields the answer piece by piece as the LLM generates it.</summary>
        public async IAsyncEnumerable<string> StreamQuestionAsync(
            string userQuestion, RpgSystem system, string? language = null, [EnumeratorCancellation] CancellationToken ct = default)
        {
            _logger.LogInformation("Starting to stream answer for question: {UserQuestion} for System: {System}", userQuestion, system);

            var (pages, fallbackMessage) = await GetContextAsync(userQuestion, system, language);
            if (fallbackMessage != null)
            {
                yield return fallbackMessage;
                yield break;
            }

            _logger.LogInformation("Streaming final prompt with context to AI...");
            await foreach (var piece in _promptService.StreamQuestionPromptAsync(userQuestion, system, pages, ct))
            {
                yield return piece;
            }
        }

        // Returns the context chunks, or a ready-made message when the LLM should not be called at all.
        private async Task<(List<string> Pages, string? FallbackMessage)> GetContextAsync(string userQuestion, RpgSystem system, string? language)
        {
            var english = string.Equals(language, "en", StringComparison.OrdinalIgnoreCase);

            _logger.LogInformation("Searching for relevant context in books for system {System}...", system);

            List<string> relevantPages;
            try
            {
                relevantPages = await _bookSearchService.SearchKeywordInBooksAsync(userQuestion, system);
            }
            catch (HttpRequestException ex) when (ex.StatusCode == System.Net.HttpStatusCode.ServiceUnavailable)
            {
                _logger.LogWarning("rag-service index is still being built (503); not calling the LLM without context.");
                return (new List<string>(), english
                    ? "The rulebook index is still being built. Please try again in a few minutes."
                    : "O índice dos livros de regras ainda está sendo construído. Tente novamente em alguns minutos.");
            }
            _logger.LogInformation("Found {Count} relevant pages.", relevantPages.Count);

            // Without context a small model just hallucinates, so skip the LLM call.
            if (relevantPages.Count == 0)
            {
                _logger.LogWarning("RAG returned no chunks for the question; not calling the LLM.");
                return (relevantPages, english
                    ? "I couldn't find relevant passages in the books for that question. Try rephrasing it in Portuguese, using the terms from the rules."
                    : "Não encontrei trechos relevantes nos livros para essa pergunta. Tente reformulá-la com os termos usados nas regras.");
            }

            return (relevantPages, null);
        }
    }
}
