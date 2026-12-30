using System.Text.Json.Serialization;
using VolosCodex.Domain;

namespace VolosCodex.Application.Requests;

public class QuestionRequest
{
    [JsonPropertyName("prompt")]
    public string Prompt { get; set; }
    
    [JsonPropertyName("sistema")]
    public RpgSystem System { get; set; }

    /// <summary>UI language ("pt" or "en"): only affects the system messages, answers stay in Portuguese.</summary>
    [JsonPropertyName("language")]
    public string? Language { get; set; }

    [JsonPropertyName("sessionId")]
    public Guid? SessionId { get; set; }
}
