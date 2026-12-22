using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.Infrastructure.Services
{
    /// <summary>
    /// Fills the email templates embedded from design/emails/templates ({{Name}} placeholders).
    /// The subject is the template's own &lt;title&gt;, so the design and the subject line cannot drift apart.
    /// </summary>
    public partial class EmailTemplateRenderer : IEmailTemplateRenderer
    {
        // The only values that are already HTML: the summary sections the digest builder assembled from rendered fragments.
        private static readonly HashSet<string> RawHtmlKeys = ["Sections"];
        private static readonly ConcurrentDictionary<string, string> Cache = new();

        private readonly ITimeZoneService _timeZoneService;
        private readonly string _baseUrl;

        public EmailTemplateRenderer(ITimeZoneService timeZoneService, IOptions<ApplicationSettings> applicationSettings)
        {
            _timeZoneService = timeZoneService;
            _baseUrl = applicationSettings.Value.PublicBaseUrl?.Trim().TrimEnd('/') ?? string.Empty;
        }

        public RenderedEmail Render(EmailTemplate template, IReadOnlyDictionary<string, object?> values)
        {
            var name = FileName(template);
            var data = Resolve(values);
            var html = Load($"{name}.html");
            var text = Load($"{name}.txt");

            var title = TitleRegex().Match(html);
            if (!title.Success) throw new InvalidOperationException($"La plantilla {name} no tiene <title>.");

            // The title is plain text in the subject, never HTML; line breaks would split the header.
            var subject = Fill(WebUtility.HtmlDecode(title.Groups[1].Value), name, data, encode: false).Replace("\r", " ").Replace("\n", " ").Trim();
            return new RenderedEmail(subject, Fill(html, name, data, encode: true), Fill(text, name, data, encode: false));
        }

        public string RenderFragment(EmailFragment fragment, IReadOnlyDictionary<string, object?> values)
        {
            var name = fragment == EmailFragment.ResumenSeccion ? "_resumen-seccion" : "_resumen-alerta";
            return Fill(Load($"{name}.html"), name, Resolve(values), encode: true);
        }

        private Dictionary<string, string> Resolve(IReadOnlyDictionary<string, object?> values)
        {
            var data = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var (key, value) in values) data[key] = Text(value);

            if (_baseUrl.Length > 0)
            {
                data.TryAdd("AppUrl", _baseUrl);
                data.TryAdd("SettingsUrl", $"{_baseUrl}/configuracion/perfil");
                data.TryAdd("ResetUrl", $"{_baseUrl}/forgot-password");
            }

            if (!data.ContainsKey("MinutesValid") && values.TryGetValue("ExpiresAt", out var expires) && expires is DateTime expiresUtc)
            {
                var minutes = (int)Math.Ceiling((expiresUtc - _timeZoneService.GetNowInUtc()).TotalMinutes);
                data["MinutesValid"] = Math.Max(1, minutes).ToString(CultureInfo.InvariantCulture);
            }

            return data;
        }

        private string Text(object? value) => value switch
        {
            null => string.Empty,
            string s => s,
            DateTime utc => SpanishDateFormatter.Format(_timeZoneService.ConvertFromUtc(utc), _timeZoneService.GetLocalTimeInConfiguredTimeZone()),
            EmailDay day => SpanishDateFormatter.FormatDate(_timeZoneService.ConvertFromUtc(day.Utc)),
            IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
            _ => value.ToString() ?? string.Empty
        };

        private static string Fill(string template, string name, Dictionary<string, string> data, bool encode) =>
            PlaceholderRegex().Replace(template, m =>
            {
                var key = m.Groups[1].Value;
                if (!data.TryGetValue(key, out var value))
                    throw new InvalidOperationException($"Falta el valor '{key}' para la plantilla {name}.");
                return encode && !RawHtmlKeys.Contains(key) ? WebUtility.HtmlEncode(value) : value;
            });

        private static string Load(string file) => Cache.GetOrAdd(file, f =>
        {
            using var stream = typeof(EmailTemplateRenderer).Assembly.GetManifestResourceStream($"EmailTemplates/{f}")
                ?? throw new InvalidOperationException($"No existe la plantilla de correo {f}.");
            using var reader = new StreamReader(stream, Encoding.UTF8);
            return reader.ReadToEnd();
        });

        private static string FileName(EmailTemplate template) => template switch
        {
            EmailTemplate.Invitacion => "invitacion",
            EmailTemplate.ConfirmarCorreo => "confirmar-correo",
            EmailTemplate.CodigoAcceso => "codigo-acceso",
            EmailTemplate.CodigoRestablecer => "codigo-restablecer",
            EmailTemplate.ResumenDiario => "resumen-diario",
            EmailTemplate.Bienvenida => "bienvenida",
            EmailTemplate.ContrasenaCambiada => "contrasena-cambiada",
            EmailTemplate.NuevoInicioSesion => "nuevo-inicio-sesion",
            _ => throw new ArgumentOutOfRangeException(nameof(template), template, null)
        };

        [GeneratedRegex(@"\{\{(\w+)\}\}")]
        private static partial Regex PlaceholderRegex();

        [GeneratedRegex(@"<title>(.*?)</title>", RegexOptions.Singleline)]
        private static partial Regex TitleRegex();
    }
}
