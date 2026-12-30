using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace VolosCodex.Infrastructure.ExternalServices
{
    /// <summary>Typed client for the private Ollama server (small local LLM) using /api/chat.</summary>
    public class OllamaExternalService
    {
        private readonly HttpClient _http;
        private readonly ILogger<OllamaExternalService> _logger;
        private readonly string _model;
        private readonly int _numCtx;
        private readonly int _numPredict;
        private readonly string _keepAlive;

        public OllamaExternalService(HttpClient http, IConfiguration configuration, ILogger<OllamaExternalService> logger)
        {
            _http = http;
            _logger = logger;
            _model = configuration["Llm:Model"] ?? "gemma4:e4b";
            _numCtx = int.TryParse(configuration["Llm:NumCtx"], out var ctx) ? ctx : 4096;
            _numPredict = int.TryParse(configuration["Llm:NumPredict"], out var pred) ? pred : 450;
            _keepAlive = configuration["Llm:KeepAlive"] ?? "30m";
        }

        public async Task<string> GenerateContentAsync(
            string systemPrompt, string userMessage, int? numPredict = null, CancellationToken ct = default)
        {
            try
            {
                LogInput(systemPrompt, userMessage);
                var sw = System.Diagnostics.Stopwatch.StartNew();

                var response = await _http.PostAsJsonAsync("/api/chat", BuildRequest(systemPrompt, userMessage, stream: false, numPredict), ct);
                response.EnsureSuccessStatusCode();

                var body = await response.Content.ReadFromJsonAsync<ChatResponse>(cancellationToken: ct);
                var text = body?.Message?.Content?.Trim() ?? string.Empty;
                LogOutput(text, sw.Elapsed.TotalSeconds, body?.DoneReason);
                return text;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Erro ao consultar o LLM local (model {Model}): {Message}", _model, ex.Message);
                throw new Exception($"Erro no VolosCodex: {ex.Message}", ex);
            }
        }

        /// <summary>Streams the answer token by token (Ollama NDJSON), so the UI can show text as it is generated.</summary>
        public async IAsyncEnumerable<string> StreamContentAsync(
            string systemPrompt, string userMessage, [EnumeratorCancellation] CancellationToken ct = default)
        {
            LogInput(systemPrompt, userMessage);
            var sw = System.Diagnostics.Stopwatch.StartNew();

            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/chat")
            {
                Content = JsonContent.Create(BuildRequest(systemPrompt, userMessage, stream: true))
            };
            // ResponseHeadersRead: don't buffer the body, hand tokens over as soon as Ollama emits them.
            using var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
            response.EnsureSuccessStatusCode();

            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            using var reader = new StreamReader(stream);

            var full = new StringBuilder();
            string? doneReason = null;
            var firstToken = true;

            while (await reader.ReadLineAsync(ct) is { } line)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;

                var chunk = JsonSerializer.Deserialize<ChatResponse>(line);
                var piece = chunk?.Message?.Content;
                if (!string.IsNullOrEmpty(piece))
                {
                    if (firstToken)
                    {
                        _logger.LogInformation("LLM first token after {Elapsed:F1}s", sw.Elapsed.TotalSeconds);
                        firstToken = false;
                    }
                    full.Append(piece);
                    yield return piece;
                }

                if (chunk?.Done == true)
                {
                    doneReason = chunk.DoneReason;
                    break;
                }
            }

            LogOutput(full.ToString(), sw.Elapsed.TotalSeconds, doneReason);
        }

        private ChatRequest BuildRequest(string systemPrompt, string userMessage, bool stream, int? numPredict = null) =>
            new(_model,
                new[] { new ChatMessage("system", systemPrompt), new ChatMessage("user", userMessage) },
                stream,
                Think: false, // reasoning tokens would eat num_predict and delay the answer
                _keepAlive,
                new ChatOptions(0.1, _numCtx, numPredict ?? _numPredict));

        private void LogInput(string systemPrompt, string userMessage) =>
            _logger.LogInformation(
                "LLM INPUT (Model: {Model}, num_ctx: {NumCtx}, num_predict: {NumPredict})\n" +
                "===== SYSTEM ({SysLen} chars) =====\n{System}\n" +
                "===== USER ({UserLen} chars) =====\n{User}\n" +
                "===== END INPUT =====",
                _model, _numCtx, _numPredict,
                systemPrompt.Length, systemPrompt,
                userMessage.Length, userMessage);

        private void LogOutput(string text, double elapsedSeconds, string? doneReason)
        {
            if (doneReason == "length")
            {
                _logger.LogWarning("Ollama response was truncated by num_predict ({NumPredict}).", _numPredict);
            }
            _logger.LogInformation(
                "LLM OUTPUT ({Length} chars, {Elapsed:F1}s, done_reason: {Reason})\n{Text}\n===== END OUTPUT =====",
                text.Length, elapsedSeconds, doneReason, text);
        }

        private record ChatMessage(
            [property: JsonPropertyName("role")] string Role,
            [property: JsonPropertyName("content")] string Content);

        private record ChatOptions(
            [property: JsonPropertyName("temperature")] double Temperature,
            [property: JsonPropertyName("num_ctx")] int NumCtx,
            [property: JsonPropertyName("num_predict")] int NumPredict);

        private record ChatRequest(
            [property: JsonPropertyName("model")] string Model,
            [property: JsonPropertyName("messages")] ChatMessage[] Messages,
            [property: JsonPropertyName("stream")] bool Stream,
            [property: JsonPropertyName("think")] bool Think,
            [property: JsonPropertyName("keep_alive")] string KeepAlive,
            [property: JsonPropertyName("options")] ChatOptions Options);

        private record ChatResponse(
            [property: JsonPropertyName("message")] ChatMessage? Message,
            [property: JsonPropertyName("done")] bool Done,
            [property: JsonPropertyName("done_reason")] string? DoneReason);
    }
}
