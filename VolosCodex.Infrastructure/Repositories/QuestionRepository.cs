using Microsoft.Extensions.Logging;
using VolosCodex.Domain;
using VolosCodex.Domain.Interfaces;
using VolosCodex.Infrastructure.ExternalServices;

namespace VolosCodex.Infrastructure.Repositories
{
    public class QuestionRepository : IQuestionRepository
    {
        private readonly OllamaExternalService _llm;
        private readonly ILogger<QuestionRepository> _logger;

        public QuestionRepository(OllamaExternalService llm, ILogger<QuestionRepository> logger)
        {
            _llm = llm;
            _logger = logger;
        }

        public async Task<string> AskQuestionAsync(string systemPrompt, string userMessage, RpgSystem system, int? maxTokens = null)
        {
            _logger.LogInformation("Asking question to local LLM for system: {System}", system);

            var response = await _llm.GenerateContentAsync(systemPrompt, userMessage, maxTokens);
            _logger.LogDebug("Received response from local LLM (Length: {Length})", response.Length);

            return response;
        }

        public IAsyncEnumerable<string> StreamQuestionAsync(
            string systemPrompt, string userMessage, RpgSystem system, CancellationToken ct = default)
        {
            _logger.LogInformation("Streaming question to local LLM for system: {System}", system);
            return _llm.StreamContentAsync(systemPrompt, userMessage, ct);
        }
    }
}
