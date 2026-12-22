using System.Reflection;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace MoneyTracker.Infrastructure.Pdf;

/// <summary>Brand colors and the embedded Plus Jakarta Sans (OFL) shared by both PDFs; see design/pdfs/README.md.</summary>
internal static class PdfTheme
{
    public const string Font = "Plus Jakarta Sans";
    public static readonly Color Ink = Color.FromHex("#161E30");
    public static readonly Color Secondary = Color.FromHex("#525E76");
    public static readonly Color Line = Color.FromHex("#DDE3EC");
    public static readonly Color Soft = Color.FromHex("#F1F4F9");
    public static readonly Color Brand = Color.FromHex("#243EB0");
    public static readonly Color Accent = Color.FromHex("#2C5CD2");
    public static readonly Color Positive = Color.FromHex("#036C4E");
    public static readonly Color Negative = Color.FromHex("#BA2222");
    public static readonly Color Warning = Color.FromHex("#925000");
    public static readonly Color WarningBg = Color.FromHex("#FBF1E2");

    private static readonly object Gate = new();
    private static bool _ready;

    /// <summary>Registers the fonts once and sets the Community license (free below QuestPDF's revenue cap).</summary>
    public static void Init()
    {
        lock (Gate)
        {
            if (_ready) return;
            QuestPDF.Settings.License = LicenseType.Community;
            var asm = typeof(PdfTheme).Assembly;
            foreach (var name in asm.GetManifestResourceNames().Where(n => n.StartsWith("PdfFonts/", StringComparison.Ordinal)))
            {
                using var s = asm.GetManifestResourceStream(name)!;
                FontManager.RegisterFont(s);
            }
            _ready = true;
        }
    }

    public static void Footer(PageDescriptor page) =>
        page.Footer().Row(r =>
        {
            r.RelativeItem().Text("MoneyTracker").FontSize(7).FontColor(Secondary);
            r.RelativeItem().AlignRight().Text(t =>
            {
                t.DefaultTextStyle(x => x.FontSize(7).FontColor(Secondary));
                t.Span("Página ");
                t.CurrentPageNumber();
                t.Span(" de ");
                t.TotalPages();
            });
        });

    public static void Pill(IContainer c, string text, Color bg, Color fg, float size = 7) =>
        c.Background(bg).PaddingVertical(2).PaddingHorizontal(7)
            .Text(text).FontSize(size).Bold().FontColor(fg);
}
