using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using VolosCodex.Domain;

namespace VolosCodex.Domain.Interfaces
{
    public interface IQuestionRepository
    {
        /// <param name="maxTokens">Optional cap on generated tokens (short helper calls such as query rewriting).</param>
        Task<string> AskQuestionAsync(string systemPrompt, string userMessage, RpgSystem system, int? maxTokens = null);
        IAsyncEnumerable<string> StreamQuestionAsync(string systemPrompt, string userMessage, RpgSystem system, CancellationToken ct = default);
    }
}
