using MigraDoc.DocumentObjectModel;
using MigraDoc.Rendering;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using SoundLens.Api.Features.Reports.Common;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationReportPdfWriter
{
    private static readonly object FontResolverLock = new();

    public static byte[] Write(PreparedInvestigationReport report)
    {
        EnsureFontResolver();
        var document = new Document();
        document.Info.Title = "SoundLens audio-verification investigation";
        document.Info.Author = "SoundLens";
        ConfigureStyles(document);
        var section = document.AddSection();
        section.PageSetup.PageFormat = PageFormat.A4;
        section.PageSetup.TopMargin = Unit.FromCentimeter(1.7);
        section.PageSetup.RightMargin = Unit.FromCentimeter(1.7);
        section.PageSetup.BottomMargin = Unit.FromCentimeter(1.7);
        section.PageSetup.LeftMargin = Unit.FromCentimeter(1.7);
        AddFooter(section);

        foreach (var rawLine in InvestigationReportMarkdownWriter.Write(report).Split('\n'))
        {
            var line = rawLine.TrimEnd('\r');
            if (line.StartsWith("# ", StringComparison.Ordinal))
                section.AddParagraph(Clean(line[2..]), StyleNames.Heading1);
            else if (line.StartsWith("## ", StringComparison.Ordinal))
                section.AddParagraph(Clean(line[3..]), StyleNames.Heading2);
            else if (line.StartsWith("### ", StringComparison.Ordinal))
                section.AddParagraph(Clean(line[4..]), StyleNames.Heading3);
            else if (line.StartsWith("- ", StringComparison.Ordinal))
            {
                var paragraph = section.AddParagraph(Clean(line[2..]));
                paragraph.Style = "List";
            }
            else if (line.Length > 0)
                section.AddParagraph(Clean(line));
        }

        var renderer = new PdfDocumentRenderer { Document = document };
        renderer.RenderDocument();
        renderer.PdfDocument.PageLayout = PdfPageLayout.OneColumn;
        using var stream = new MemoryStream();
        renderer.PdfDocument.Save(stream, closeStream: false);
        return stream.ToArray();
    }

    private static string Clean(string value) =>
        value.Replace("**", string.Empty, StringComparison.Ordinal)
            .Replace("`", string.Empty, StringComparison.Ordinal);

    private static void ConfigureStyles(Document document)
    {
        var normal = document.Styles[StyleNames.Normal]!;
        normal.Font.Name = SoundLensPdfFontResolver.FamilyName;
        normal.Font.Size = Unit.FromPoint(9);
        normal.ParagraphFormat.SpaceAfter = Unit.FromPoint(4);
        ConfigureHeading(document.Styles[StyleNames.Heading1]!, 16, 12, 6);
        ConfigureHeading(document.Styles[StyleNames.Heading2]!, 12, 11, 4);
        ConfigureHeading(document.Styles[StyleNames.Heading3]!, 10, 8, 3);

        var list = document.Styles.AddStyle("List", StyleNames.Normal);
        list.ParagraphFormat.LeftIndent = Unit.FromCentimeter(0.45);
        list.ParagraphFormat.FirstLineIndent = Unit.FromCentimeter(-0.25);
        list.ParagraphFormat.AddTabStop(Unit.FromCentimeter(0.45));
        list.ParagraphFormat.SpaceAfter = Unit.FromPoint(2);
    }

    private static void ConfigureHeading(Style style, double size, double before, double after)
    {
        style.Font.Name = SoundLensPdfFontResolver.FamilyName;
        style.Font.Size = Unit.FromPoint(size);
        style.Font.Bold = true;
        style.ParagraphFormat.SpaceBefore = Unit.FromPoint(before);
        style.ParagraphFormat.SpaceAfter = Unit.FromPoint(after);
        style.ParagraphFormat.KeepWithNext = true;
    }

    private static void AddFooter(Section section)
    {
        var footer = section.Footers.Primary.AddParagraph();
        footer.Format.Alignment = ParagraphAlignment.Right;
        footer.Format.Font.Name = SoundLensPdfFontResolver.FamilyName;
        footer.Format.Font.Size = Unit.FromPoint(8);
        footer.AddText("SoundLens  |  Page ");
        footer.AddPageField();
        footer.AddText(" of ");
        footer.AddNumPagesField();
    }

    private static void EnsureFontResolver()
    {
        if (GlobalFontSettings.FontResolver is SoundLensPdfFontResolver) return;
        lock (FontResolverLock)
        {
            GlobalFontSettings.FontResolver ??= SoundLensPdfFontResolver.Instance;
        }
    }
}
