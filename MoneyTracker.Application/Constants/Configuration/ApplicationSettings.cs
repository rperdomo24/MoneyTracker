namespace MoneyTracker.Application.Constants.Configuration
{
    public class ApplicationSettings
    {
        public bool EnablePublicRegistration { get; set; }
        /// <summary>Comma-separated emails allowed to send invitations; empty means nobody.</summary>
        public string InvitationAdmins { get; set; } = string.Empty;
        public string PublicBaseUrl { get; set; } = string.Empty;
        public string DefaultTimeZone { get; set; } = "America/New_York";
        public string DateFormat { get; set; } = "yyyy-MM-dd";
        public string DateTimeFormat { get; set; } = "yyyy-MM-dd HH:mm:ss";
    }
}
