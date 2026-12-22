using System.Text;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums;

namespace MoneyTracker.Infrastructure.Jobs
{
    /// <summary>
    /// Builds the single daily summary email from every notification <see cref="NotificationGeneratorJob"/> created in one run:
    /// alerts grouped by section (design/emails/README.md), rendered through the resumen-diario template.
    /// </summary>
    public static class NotificationDigestEmailBuilder
    {
        private sealed record Section(string Name, string Color, string Tint, int Order);

        private static readonly Section Budgets = new("Presupuestos", "#BA2222", "#FBE7E7", 1);
        private static readonly Section Loans = new("Préstamos", "#036C4E", "#E3F3EC", 2);
        private static readonly Section Cards = new("Tarjetas de crédito", "#2C5CD2", "#E7EEFC", 3);
        private static readonly Section Reminders = new("Recordatorios", "#925000", "#FBF1E2", 4);
        private static readonly Section Goals = new("Metas de ahorro", "#0E7490", "#E2F3F7", 5);
        private static readonly Section ToReview = new("Movimientos por revisar", "#6D28D9", "#EFE9FD", 6);
        private static readonly Section General = new("General", "#243EB0", "#E7EBF8", 7);

        public static string AlertCountLabel(int count) => count == 1 ? "1 alerta" : $"{count} alertas";

        public static RenderedEmail Build(IEmailTemplateRenderer renderer, IReadOnlyList<AppNotification> notifications, string? displayName, string? publicBaseUrl)
        {
            var baseUrl = publicBaseUrl?.Trim().TrimEnd('/') ?? string.Empty;

            var sections = notifications
                .GroupBy(n => SectionFor(n.Type))
                .OrderBy(g => g.Key.Order)
                .ToList();

            var html = new StringBuilder();
            var text = new List<string>();

            foreach (var section in sections)
            {
                html.Append(renderer.RenderFragment(EmailFragment.ResumenSeccion, new Dictionary<string, object?>
                {
                    ["SectionName"] = section.Key.Name,
                    ["SectionColor"] = section.Key.Color,
                    ["SectionTint"] = section.Key.Tint,
                    ["SectionCount"] = section.Count()
                }));

                var lines = new List<string> { section.Key.Name.ToUpperInvariant() };
                foreach (var n in section)
                {
                    var url = UrlFor(baseUrl, n.Link);
                    html.Append(renderer.RenderFragment(EmailFragment.ResumenAlerta, new Dictionary<string, object?>
                    {
                        ["Title"] = n.Title,
                        ["Message"] = n.Message,
                        ["Url"] = url,
                        ["SectionColor"] = section.Key.Color
                    }));

                    lines.Add($"- {n.Title} — {n.Message}");
                    if (baseUrl.Length > 0 && !string.IsNullOrWhiteSpace(n.Link)) lines.Add($"  Ver: {url}");
                }

                text.Add(string.Join("\n", lines) + "\n");
            }

            return renderer.Render(EmailTemplate.ResumenDiario, new Dictionary<string, object?>
            {
                ["AlertCount"] = AlertCountLabel(notifications.Count),
                ["TopAlertTitle"] = sections.FirstOrDefault()?.First().Title ?? string.Empty,
                ["DisplayName"] = string.IsNullOrWhiteSpace(displayName) ? "ahí" : displayName,
                ["Sections"] = html.ToString(),
                ["SectionsText"] = string.Join("\n", text)
            });
        }

        // Without a link on the alert, "Ver" opens the app itself.
        private static string UrlFor(string baseUrl, string? link) =>
            string.IsNullOrWhiteSpace(link) ? baseUrl : $"{baseUrl}{link}";

        private static Section SectionFor(NotificationType type) => type switch
        {
            NotificationType.BudgetAlert => Budgets,
            NotificationType.LoanReminder => Loans,
            NotificationType.CreditCardCut or NotificationType.CreditCardDue => Cards,
            NotificationType.CalendarReminder => Reminders,
            NotificationType.GoalContributionReminder => Goals,
            NotificationType.EmailTransactionsFound => ToReview,
            _ => General
        };
    }
}
