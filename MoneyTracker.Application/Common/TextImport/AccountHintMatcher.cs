using System.Text.RegularExpressions;
using MoneyTracker.Domain.Entities;

namespace MoneyTracker.Application.Common.TextImport
{
    // Finds which account a bank message talks about, by the last 4 digits kept in the account name.
    // An ambiguous or missing match gives null: the user picks, rather than saving to the wrong account.
    public static class AccountHintMatcher
    {
        private static readonly Regex Last4 = new(@"(?<!\d)\d{4}(?!\d)", RegexOptions.Compiled);

        public static int? ByHint(string? hint, IReadOnlyCollection<Account> accounts)
        {
            var digits = hint is null ? null : Last4.Matches(hint).LastOrDefault()?.Value;
            return digits is null ? null : Only(accounts.Where(a => NameDigits(a) == digits));
        }

        public static int? InText(string? text, IReadOnlyCollection<Account> accounts)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;

            // Years are everywhere in a message, so they never identify an account here.
            var found = Last4.Matches(text).Select(m => m.Value)
                .Where(v => !v.StartsWith("19") && !v.StartsWith("20"))
                .ToHashSet();
            return Only(accounts.Where(a => NameDigits(a) is { } d && found.Contains(d)));
        }

        private static string? NameDigits(Account account) => Last4.Matches(account.Name).LastOrDefault()?.Value;

        private static int? Only(IEnumerable<Account> matches)
        {
            var two = matches.Take(2).ToList();
            return two.Count == 1 ? two[0].Id : null;
        }
    }
}
