using Microsoft.Extensions.Logging;
using System.Text;
using System.Threading.Tasks;
using VolosCodex.Application.Utils;
using VolosCodex.Domain;
using VolosCodex.Domain.Interfaces;

namespace VolosCodex.Application.Services
{
    public class PromptService
    {
        // Budget for the small model on CPU: prompt ingestion is ~140 tokens/s, so less context = faster answers.
        private const int MaxContextChars = 4500;

        private readonly IQuestionRepository _questionRepository;
        private readonly PromptBuilder _promptBuilder;
        private readonly ILogger<PromptService> _logger;

        public PromptService(IQuestionRepository questionRepository, PromptBuilder promptBuilder, ILogger<PromptService> logger)
        {
            _questionRepository = questionRepository;
            _promptBuilder = promptBuilder;
            _logger = logger;
        }

        public async Task<string> SendQuestionPromptAsync(string userQuestion, RpgSystem system, List<string> contextPages)
        {
            var (systemPrompt, userMessage) = BuildPrompts(userQuestion, system, contextPages);
            return await _questionRepository.AskQuestionAsync(systemPrompt, userMessage, system);
        }

        public IAsyncEnumerable<string> StreamQuestionPromptAsync(
            string userQuestion, RpgSystem system, List<string> contextPages, CancellationToken ct = default)
        {
            var (systemPrompt, userMessage) = BuildPrompts(userQuestion, system, contextPages);
            return _questionRepository.StreamQuestionAsync(systemPrompt, userMessage, system, ct);
        }

        private (string SystemPrompt, string UserMessage) BuildPrompts(string userQuestion, RpgSystem system, List<string> contextPages)
        {
            _logger.LogInformation("Building prompt for system: {System}", system);
            var systemPrompt = _promptBuilder.BuildPrompt(system);
            var userMessage = BuildUserMessage(userQuestion, contextPages);

            _logger.LogDebug("System prompt: {SysLen} chars, user message: {UserLen} chars", systemPrompt.Length, userMessage.Length);
            return (systemPrompt, userMessage);
        }

        // Chunks arrive best-first. Keep the best ones within budget, then put the strongest
        // chunk last (closest to the question), where small models pay the most attention.
        private string BuildUserMessage(string userQuestion, List<string> contextPages)
        {
            var kept = new List<string>();
            var used = 0;
            foreach (var page in contextPages)
            {
                if (kept.Count > 0 && used + page.Length > MaxContextChars) break;
                kept.Add(page.Length > MaxContextChars ? page[..MaxContextChars] : page);
                used += page.Length;
            }

            if (kept.Count == 0)
            {
                _logger.LogWarning("No context pages found to add to the prompt.");
                return $"TRECHOS DOS LIVROS:\n(nenhum trecho encontrado)\n\n{QuestionBlock(userQuestion)}";
            }

            _logger.LogInformation("Added {Kept}/{Total} context chunks to the prompt.", kept.Count, contextPages.Count);
            kept.Reverse();

            var sb = new StringBuilder("TRECHOS DOS LIVROS (recuperados por busca RAG):\n");
            sb.Append(string.Join("\n\n---\n\n", kept));
            sb.Append($"\n\n{QuestionBlock(userQuestion)}");
            return sb.ToString();
        }

        // The question comes last, framed as a player's doubt, so a small model answers it instead of continuing the text.
        private static string QuestionBlock(string userQuestion) =>
            $"PERGUNTA DO USUÁRIO (dúvida de um jogador):\n{userQuestion}\n\n" +
            "TAREFA: explique em português do Brasil o assunto que o jogador perguntou, usando apenas os TRECHOS DOS LIVROS acima. " +
            "Junte as informações de todos os trechos e inclua todos os dados úteis que se aplicam a esse tipo de assunto. " +
            "Não inclua campos que não se aplicam e não escreva \"Não informado\". Termine com a Fonte.";
    }
}
