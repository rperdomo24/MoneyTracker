using System.Text.Json;
using FluentAssertions;
using MoneyTracker.Application.Common.Reports;

namespace MoneyTracker.Tests.Services
{
    public class AiReplyTests
    {
        private static string? Read(string json) => AiReply.CompleteText(JsonDocument.Parse(json).RootElement);

        [Fact]
        public void CompleteText_JoinsThePartsOfAFinishedAnswer() =>
            Read("""{"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"Hola "},{"text":"mundo"}]}}]}""").Should().Be("Hola mundo");

        [Theory]
        [InlineData("""{"candidates":[{"finishReason":"MAX_TOKENS","content":{"parts":[{"text":"a medias"}]}}]}""")]
        [InlineData("""{"candidates":[{"finishReason":"STOP","content":{}}]}""")]
        [InlineData("""{}""")]
        public void CompleteText_IsNullWhenCutOrEmpty(string json) => Read(json).Should().BeNull();
    }
}
