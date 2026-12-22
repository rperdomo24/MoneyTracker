namespace MoneyTracker.Application.Common
{
    /// <summary>Email templates; the name is the file name under Email/Templates (kebab-case).</summary>
    public enum EmailTemplate
    {
        Invitacion,
        ConfirmarCorreo,
        CodigoAcceso,
        CodigoRestablecer,
        ResumenDiario,
        // Designed but not sent yet; see design/emails/README.md.
        Bienvenida,
        ContrasenaCambiada,
        NuevoInicioSesion
    }

    /// <summary>Pieces the daily summary is assembled from.</summary>
    public enum EmailFragment
    {
        ResumenSeccion,
        ResumenAlerta
    }

    /// <summary>A finished email: plain-text subject, HTML body and plain-text body.</summary>
    public sealed record RenderedEmail(string Subject, string Html, string Text);

    /// <summary>A UTC moment shown as a local calendar day only ("29 de diciembre de 2026"), for phrases like "vence el ...".</summary>
    public readonly record struct EmailDay(DateTime Utc);
}
