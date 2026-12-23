namespace MoneyTracker.Application.Common
{
    public static class AppRoles
    {
        public const string Admin = "Admin";
        public const string Basic = "Basic";
    }

    /// <summary>A gated feature. <c>IncludedIn</c> are the roles that get it without a per-user switch.</summary>
    public sealed record AppFeature(string Key, params string[] IncludedIn)
    {
        /// <summary>Admin has everything; otherwise the per-user switch wins over what the role includes.</summary>
        public bool IsOn(string role, bool? userSwitch) =>
            role == AppRoles.Admin || (userSwitch ?? IncludedIn.Contains(role));
    }

    /// <summary>
    /// Only what is not for everyone belongs here; anything unlisted is basic and open to all.
    /// To add one: a line in <see cref="All"/>, RequireFeature on its endpoints, and its label in the web.
    /// </summary>
    public static class AppFeatures
    {
        public const string SmsImport = "sms_import";
        public const string EmailImport = "email_import";

        public const string AiAnalysis = "ai_analysis";

        public static readonly IReadOnlyList<AppFeature> All = [new(SmsImport), new(EmailImport), new(AiAnalysis)];
    }
}
