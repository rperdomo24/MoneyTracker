using MoneyTracker.Application.Common;

namespace MoneyTracker.Application.Interfaces
{
    public interface IEmailTemplateRenderer
    {
        /// <summary>
        /// Fills a template. Every value is HTML-encoded in the HTML body (<c>Sections</c> is the one pre-built HTML value).
        /// A <see cref="DateTime"/> (UTC) is written as local time ("hoy a las 12:30 p. m."), an <see cref="EmailDay"/> as a local date.
        /// <c>AppUrl</c>, <c>SettingsUrl</c> and <c>ResetUrl</c> are filled from PublicBaseUrl, and <c>MinutesValid</c> from <c>ExpiresAt</c>, unless given.
        /// A placeholder left without a value throws: it is a bug in the caller, not something to send to a user.
        /// </summary>
        RenderedEmail Render(EmailTemplate template, IReadOnlyDictionary<string, object?> values);

        /// <summary>One piece of the daily summary as HTML (values encoded); the plain-text version is assembled by the caller.</summary>
        string RenderFragment(EmailFragment fragment, IReadOnlyDictionary<string, object?> values);
    }
}
