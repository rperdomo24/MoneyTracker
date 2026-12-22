using System.Net;
using FluentAssertions;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums;
using MoneyTracker.Infrastructure.Jobs;
using MoneyTracker.Infrastructure.Services;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class NotificationDigestEmailBuilderTests
    {
        private const string BaseUrl = "https://app.example.com";

        // The real renderer and the real templates: the digest is only right if both agree.
        private static EmailTemplateRenderer Renderer()
        {
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.GetNowInUtc()).Returns(new DateTime(2026, 12, 22, 14, 0, 0, DateTimeKind.Utc));
            tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(new DateTime(2026, 12, 22, 8, 0, 0));
            return new EmailTemplateRenderer(tz.Object, Options.Create(new ApplicationSettings { PublicBaseUrl = BaseUrl }));
        }

        private static AppNotification N(NotificationType type, string title, string message = "m", string? link = "/x") =>
            new() { Title = title, Message = message, Type = type, Link = link };

        // WebUtility.HtmlEncode writes accents as numeric entities (Pr&#233;stamos): valid HTML, so compare what a mail client shows.
        private static string Shown(RenderedEmail email) => WebUtility.HtmlDecode(email.Html);

        private static RenderedEmail Build(params AppNotification[] items) => Build(items, "Ana");
        private static RenderedEmail Build(IReadOnlyList<AppNotification> items, string? name) =>
            NotificationDigestEmailBuilder.Build(Renderer(), items, name, BaseUrl);

        [Fact]
        public void Build_GroupsBySpanishSectionInTheDesignOrder()
        {
            var email = Build(
                N(NotificationType.General, "General uno"),
                N(NotificationType.CalendarReminder, "Recordatorio: Pagar luz"),
                N(NotificationType.CreditCardDue, "Pago de tarjeta hoy: Visa"),
                N(NotificationType.BudgetAlert, "Presupuesto excedido: Comida"),
                N(NotificationType.LoanReminder, "Cuota de préstamo mañana"));

            string[] order = ["Presupuestos", "Préstamos", "Tarjetas de crédito", "Recordatorios", "General"];
            var positions = order.Select(s => Shown(email).IndexOf(s + " · 1", StringComparison.Ordinal)).ToList();
            positions.Should().OnlyContain(p => p >= 0).And.BeInAscendingOrder();
            Shown(email).Should().NotContain("Budgets").And.NotContain("Loans");
        }

        [Fact]
        public void Build_PutsCardCutAndDueInOneSectionWithTheirTotal()
        {
            var email = Build(N(NotificationType.CreditCardCut, "Hoy cierra el corte: Visa"), N(NotificationType.CreditCardDue, "Pago de tarjeta hoy: Visa"));

            Shown(email).Should().Contain("Tarjetas de crédito · 2");
            Shown(email).Split("Tarjetas de crédito").Length.Should().Be(2);
        }

        [Fact]
        public void Build_GivesEmailTransactionsFoundItsOwnSection()
        {
            var email = Build(N(NotificationType.EmailTransactionsFound, "2 correos bancarios por revisar"), N(NotificationType.General, "otra"));

            email.Html.Should().Contain("Movimientos por revisar · 1").And.Contain("#6D28D9").And.Contain("General · 1");
            email.Html.IndexOf("Movimientos por revisar", StringComparison.Ordinal).Should().BeLessThan(email.Html.IndexOf("General · 1", StringComparison.Ordinal));
        }

        [Theory]
        [InlineData(1, "Tu resumen de hoy: 1 alerta")]
        [InlineData(3, "Tu resumen de hoy: 3 alertas")]
        public void Build_PutsTheAlertCountInTheSubject(int count, string subject)
        {
            var items = Enumerable.Range(1, count).Select(i => N(NotificationType.General, $"Alerta {i}")).ToList();

            Build(items, "Ana").Subject.Should().Be(subject);
        }

        [Fact]
        public void Build_UsesTheFirstAlertOfTheFirstSectionAsPreheader()
        {
            var email = Build(N(NotificationType.General, "Última"), N(NotificationType.BudgetAlert, "Presupuesto excedido: Comida"));

            email.Html.Should().Contain("Presupuesto excedido: Comida y más.");
        }

        [Fact]
        public void Build_WithBaseUrl_ProducesAbsoluteLinksInHtmlAndText()
        {
            var email = Build(N(NotificationType.BudgetAlert, "Presupuesto excedido: Comida", link: "/budgets"));

            email.Html.Should().Contain("href=\"https://app.example.com/budgets\"");
            email.Text.Should().Contain("  Ver: https://app.example.com/budgets");
        }

        [Fact]
        public void Build_WithoutALink_OpensTheAppAndSkipsTheTextLine()
        {
            var email = Build(N(NotificationType.General, "Aviso", link: null));

            email.Html.Should().Contain("href=\"https://app.example.com\"");
            email.Text.Should().NotContain("Ver:").And.Contain("- Aviso — m");
        }

        [Fact]
        public void Build_TextListsUppercaseSectionsThenAlerts()
        {
            var email = Build(N(NotificationType.LoanReminder, "Cuota de préstamo mañana", "La cuota 3 de Ana ($120.00) vence el 28 de diciembre de 2026."), N(NotificationType.BudgetAlert, "Presupuesto excedido: Comida", "Llevas el 92 %."));

            email.Text.Should().Contain("Hola Ana.");
            email.Text.Should().Contain("PRESUPUESTOS\n- Presupuesto excedido: Comida — Llevas el 92 %.");
            email.Text.Should().Contain("PRÉSTAMOS\n- Cuota de préstamo mañana — La cuota 3 de Ana ($120.00) vence el 28 de diciembre de 2026.");
            email.Text.IndexOf("PRESUPUESTOS", StringComparison.Ordinal).Should().BeLessThan(email.Text.IndexOf("PRÉSTAMOS", StringComparison.Ordinal));
            email.Text.TrimEnd().Should().EndWith("Abrir MoneyTracker: https://app.example.com");
        }

        [Fact]
        public void Build_HtmlEncodesNotificationTitlesAndMessages()
        {
            var email = Build(N(NotificationType.General, "<script>alert(1)</script>", "Tom & Jerry"));

            email.Html.Should().NotContain("<script>alert").And.Contain("&lt;script&gt;alert(1)&lt;/script&gt;").And.Contain("Tom &amp; Jerry");
            email.Text.Should().Contain("<script>alert(1)</script>");
        }

        [Fact]
        public void Build_WithoutADisplayName_StillGreets()
        {
            Build([N(NotificationType.General, "x")], null).Text.Should().Contain("Hola ahí.");
        }
    }
}
