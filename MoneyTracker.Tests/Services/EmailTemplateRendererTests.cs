using FluentAssertions;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Services;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class EmailTemplateRendererTests
    {
        // El Salvador is UTC-6: 18:30 UTC is 12:30 p. m. local.
        private static readonly DateTime NowUtc = new(2026, 12, 22, 18, 20, 0, DateTimeKind.Utc);

        private static EmailTemplateRenderer Create(string baseUrl = "https://app.example.com/")
        {
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d.AddHours(-6));
            tz.Setup(x => x.GetNowInUtc()).Returns(NowUtc);
            tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(NowUtc.AddHours(-6));
            return new EmailTemplateRenderer(tz.Object, Options.Create(new ApplicationSettings { PublicBaseUrl = baseUrl }));
        }

        private static Dictionary<string, object?> V(params (string Key, object? Value)[] values) => values.ToDictionary(v => v.Key, v => v.Value);

        public static IEnumerable<object[]> AllTemplates() => new[]
        {
            new object[] { EmailTemplate.Invitacion, V(("InviteUrl", "https://app.example.com/invite?token=abc"), ("ExpiresAt", new EmailDay(NowUtc.AddDays(7)))) },
            new object[] { EmailTemplate.ConfirmarCorreo, V(("DisplayName", "Ana"), ("ConfirmUrl", "https://app.example.com/confirm-email?userId=1&code=x")) },
            new object[] { EmailTemplate.CodigoAcceso, V(("Code", "482913"), ("ExpiresAt", NowUtc.AddMinutes(10))) },
            new object[] { EmailTemplate.CodigoRestablecer, V(("Code", "482913"), ("ExpiresAt", NowUtc.AddMinutes(10))) },
            new object[] { EmailTemplate.ResumenDiario, V(("AlertCount", "2 alertas"), ("TopAlertTitle", "Presupuesto excedido: Comida"), ("DisplayName", "Ana"), ("Sections", "<tr><td>x</td></tr>"), ("SectionsText", "PRESUPUESTOS\n- x\n")) },
            new object[] { EmailTemplate.Bienvenida, V(("DisplayName", "Ana")) },
            new object[] { EmailTemplate.ContrasenaCambiada, V(("ChangedAt", "hoy a las 12:30 p. m.")) },
            new object[] { EmailTemplate.NuevoInicioSesion, V(("Device", "Chrome en Windows"), ("Location", "San Salvador"), ("SignedInAt", NowUtc), ("SecurityUrl", "https://app.example.com/configuracion/perfil")) },
        };

        [Theory]
        [MemberData(nameof(AllTemplates))]
        public void Render_FillsEveryPlaceholderInHtmlTextAndSubject(EmailTemplate template, Dictionary<string, object?> values)
        {
            var email = Create().Render(template, values);

            email.Html.Should().NotContain("{{").And.Contain("<html");
            email.Text.Should().NotContain("{{").And.NotBeNullOrWhiteSpace();
            email.Subject.Should().NotContain("{{").And.NotBeNullOrWhiteSpace();
        }

        [Fact]
        public void Render_PutsTheCodeInTheSubjectAndTheLocalExpiry()
        {
            var email = Create().Render(EmailTemplate.CodigoAcceso, V(("Code", "482913"), ("ExpiresAt", NowUtc.AddMinutes(10))));

            email.Subject.Should().Be("Tu código de acceso: 482913");
            email.Text.Should().Contain("Vence hoy a las 12:30 p. m. (10 min).");
            email.Html.Should().Contain("hoy a las 12:30 p. m.").And.NotContain("UTC");
            email.Text.Should().Contain("https://app.example.com/forgot-password");
        }

        [Fact]
        public void Render_RoundsMinutesValidUpAndNeverShowsZero()
        {
            var renderer = Create();

            renderer.Render(EmailTemplate.CodigoRestablecer, V(("Code", "1"), ("ExpiresAt", NowUtc.AddSeconds(9 * 60 + 1)))).Text.Should().Contain("(10 min)");
            renderer.Render(EmailTemplate.CodigoRestablecer, V(("Code", "1"), ("ExpiresAt", NowUtc.AddSeconds(5)))).Text.Should().Contain("(1 min)");
            renderer.Render(EmailTemplate.CodigoRestablecer, V(("Code", "1"), ("ExpiresAt", NowUtc.AddMinutes(-3)))).Text.Should().Contain("(1 min)");
        }

        [Fact]
        public void Render_ShowsAnEmailDayAsALocalDate()
        {
            // 03:00 UTC on the 29th is still the 28th at 9 p. m. in El Salvador.
            var email = Create().Render(EmailTemplate.Invitacion, V(("InviteUrl", "https://x/i"), ("ExpiresAt", new EmailDay(new DateTime(2026, 12, 29, 3, 0, 0, DateTimeKind.Utc)))));

            email.Text.Should().Contain("La invitación vence el 28 de diciembre de 2026 y solo funciona una vez.");
        }

        [Fact]
        public void Render_HtmlEncodesValuesButNotTheTextOrTheSubject()
        {
            var email = Create().Render(EmailTemplate.ConfirmarCorreo, V(("DisplayName", "Ana <b>&</b>"), ("ConfirmUrl", "https://x/confirm?a=1&b=2")));

            email.Html.Should().Contain("Ana &lt;b&gt;&amp;&lt;/b&gt;").And.NotContain("<b>&</b>");
            email.Html.Should().Contain("https://x/confirm?a=1&amp;b=2");
            email.Text.Should().Contain("Ana <b>&</b>").And.Contain("https://x/confirm?a=1&b=2");
        }

        [Fact]
        public void Render_KeepsLineBreaksOutOfTheSubject()
        {
            var email = Create().Render(EmailTemplate.CodigoAcceso, V(("Code", "12\r\nBcc: x@evil.test"), ("ExpiresAt", NowUtc.AddMinutes(5))));

            email.Subject.Should().NotContain("\n").And.NotContain("\r");
        }

        [Fact]
        public void Render_InsertsSectionsAsHtmlAndEncodesTheRest()
        {
            var email = Create().Render(EmailTemplate.ResumenDiario, V(("AlertCount", "1 alerta"), ("TopAlertTitle", "t"), ("DisplayName", "Ana"),
                ("Sections", "<tr><td id=\"sec\">hola</td></tr>"), ("SectionsText", "TEXTO\n")));

            email.Html.Should().Contain("<tr><td id=\"sec\">hola</td></tr>");
            email.Text.Should().Contain("TEXTO").And.NotContain("<tr>");
            email.Subject.Should().Be("Tu resumen de hoy: 1 alerta");
        }

        [Fact]
        public void Render_WhenAValueIsMissing_ThrowsNamingIt()
        {
            var act = () => Create().Render(EmailTemplate.CodigoAcceso, V(("ExpiresAt", NowUtc.AddMinutes(5))));

            act.Should().Throw<InvalidOperationException>().WithMessage("*'Code'*codigo-acceso*");
        }

        [Fact]
        public void Render_WithoutPublicBaseUrl_RefusesToBuildRelativeLinks()
        {
            var act = () => Create(baseUrl: "").Render(EmailTemplate.Bienvenida, V(("DisplayName", "Ana")));

            act.Should().Throw<InvalidOperationException>().WithMessage("*'AppUrl'*");
        }

        [Fact]
        public void Render_LetsTheCallerOverrideTheDefaultUrls()
        {
            var email = Create().Render(EmailTemplate.CodigoAcceso, V(("Code", "1"), ("ExpiresAt", NowUtc.AddMinutes(5)), ("ResetUrl", "https://otro.example.com/reset")));

            email.Text.Should().Contain("https://otro.example.com/reset").And.NotContain("/forgot-password");
        }

        [Fact]
        public void RenderFragment_EncodesTheValuesOfTheAlert()
        {
            var html = Create().RenderFragment(EmailFragment.ResumenAlerta, V(("Title", "A & B"), ("Message", "<script>"), ("Url", "https://x/y?a=1&b=2"), ("SectionColor", "#BA2222")));

            html.Should().Contain("A &amp; B").And.Contain("&lt;script&gt;").And.Contain("https://x/y?a=1&amp;b=2").And.NotContain("<script>");
        }

        [Fact]
        public void EveryTemplateInTheEnumIsEmbedded()
        {
            foreach (var template in Enum.GetValues<EmailTemplate>())
                AllTemplates().Single(t => (EmailTemplate)t[0] == template);
        }
    }
}
