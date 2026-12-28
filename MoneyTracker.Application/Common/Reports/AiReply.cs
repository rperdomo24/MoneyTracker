using System.Text.Json;

namespace MoneyTracker.Application.Common.Reports
{
    public static class AiReply
    {
        /// <summary>Room for the answer plus what a thinking model spends before writing it.</summary>
        public const int MinReportTokens = 8192;

        /// <summary>The text of a generateContent response, or null when it was cut off or came empty.</summary>
        public static string? CompleteText(JsonElement root)
        {
            if (!root.TryGetProperty("candidates", out var candidates) || candidates.GetArrayLength() == 0) return null;

            var first = candidates[0];
            if (first.TryGetProperty("finishReason", out var reason) && reason.GetString() == "MAX_TOKENS") return null;
            if (!first.TryGetProperty("content", out var content) || !content.TryGetProperty("parts", out var parts)) return null;

            var text = string.Concat(parts.EnumerateArray().Select(p => p.TryGetProperty("text", out var t) ? t.GetString() : null));
            return string.IsNullOrWhiteSpace(text) ? null : text;
        }
    }
}
