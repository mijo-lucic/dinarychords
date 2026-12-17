using System.Text;
using System.Xml.Linq;
using DinaricChords.Arrangements.Application;

namespace DinaricChords.Api.Features.Arrangements;

internal static class ChordWebEndpoints
{
    public static void MapChordWebEndpoints(this WebApplication app)
    {
        var webOrigin = new Uri(app.Configuration["Catalog:WebOrigin"] ?? "https://dinaricchords.com");
        app.MapMethods("/akordi/{artistSlug}/{songSlug}", [HttpMethods.Get, HttpMethods.Head], ServeChordPageAsync)
            .ExcludeFromDescription();
        app.MapGet("/sitemap-akordi.xml", (HttpContext context, IArrangementQueries arrangements, CancellationToken cancellationToken) =>
            SongSitemapAsync(webOrigin, context, arrangements, cancellationToken)).ExcludeFromDescription();
    }

    private static async Task<IResult> ServeChordPageAsync(string artistSlug, string songSlug, HttpContext context,
        IArrangementQueries arrangements, CancellationToken cancellationToken)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (!await arrangements.HasSongChordsAsync(artistSlug, songSlug, cancellationToken))
        {
            return TypedResults.NotFound();
        }

        // NGINX serves the same Expo document at the original browser URL.
        context.Response.Headers["X-Accel-Redirect"] = "/_chord-page";
        return TypedResults.Empty;
    }

    private static async Task<IResult> SongSitemapAsync(Uri webOrigin, HttpContext context,
        IArrangementQueries arrangements, CancellationToken cancellationToken)
    {
        context.Response.Headers.CacheControl = "no-store";
        XNamespace sitemap = "http://www.sitemaps.org/schemas/sitemap/0.9";
        var paths = await arrangements.ListSongChordPathsAsync(cancellationToken);
        var xml = new XElement(sitemap + "urlset", paths.Select(path => new XElement(sitemap + "url",
            new XElement(sitemap + "loc", new Uri(webOrigin,
                $"/akordi/{Uri.EscapeDataString(path.ArtistSlug)}/{Uri.EscapeDataString(path.SongSlug)}").AbsoluteUri))));
        return TypedResults.Text(xml.ToString(), "application/xml", Encoding.UTF8);
    }
}
