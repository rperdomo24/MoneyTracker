namespace MoneyTracker.Application.Common
{
    /// <summary>
    /// Spanish (es-SV) dates for emails, written by hand so they do not depend on ICU being installed in the container.
    /// Callers pass local times (already converted with ITimeZoneService).
    /// </summary>
    public static class EmailDateFormatter
    {
        private static readonly string[] Months =
            ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

        /// <summary>"29 de diciembre de 2026".</summary>
        public static string FormatDate(DateTime local) => $"{local.Day} de {Months[local.Month - 1]} de {local.Year}";

        /// <summary>"12:30 p. m." (12-hour clock, no leading zero).</summary>
        public static string FormatTime(DateTime local)
        {
            var hour = local.Hour % 12;
            if (hour == 0) hour = 12;
            return $"{hour}:{local.Minute:D2} {(local.Hour < 12 ? "a. m." : "p. m.")}";
        }

        /// <summary>"hoy a las 12:30 p. m.", "mañana a las 8:00 a. m.", "ayer a las ..."; any other day is just the date.</summary>
        public static string Format(DateTime local, DateTime nowLocal)
        {
            var days = (local.Date - nowLocal.Date).Days;
            return days switch
            {
                0 => $"hoy a las {FormatTime(local)}",
                1 => $"mañana a las {FormatTime(local)}",
                -1 => $"ayer a las {FormatTime(local)}",
                _ => FormatDate(local)
            };
        }

        /// <summary>"hoy", "mañana", "en 3 días", or the date when it is further away or already past.</summary>
        public static string FormatDay(DateTime localDate, DateTime nowLocal)
        {
            var days = (localDate.Date - nowLocal.Date).Days;
            return days switch
            {
                0 => "hoy",
                1 => "mañana",
                > 1 and <= 7 => $"en {days} días",
                _ => $"el {FormatDate(localDate)}"
            };
        }
    }
}
