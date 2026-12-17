namespace DinaricChords.Catalog.Application;

public sealed record ArtistInitial(string Latin, string Cyrillic, string ExcludedLatin)
{
    private static readonly string[] LatinLetters =
        "a b c č ć d dž đ e f g h i j k l lj m n nj o p q r s š t u v w x y z ž".Split(' ');
    private static readonly string[] CyrillicLetters =
        "а б ц ч ћ д џ ђ е ф г х и ј к л љ м н њ о п - р с ш т у в - - - з ж".Split(' ');

    public static ArtistInitial? Parse(string value)
    {
        var index = Array.IndexOf(LatinLetters, value.Trim().Normalize().ToLowerInvariant());
        return index < 0 ? null : new ArtistInitial(LatinLetters[index], CyrillicLetters[index], LatinLetters[index] switch
        {
            "d" => "dž",
            "l" => "lj",
            "n" => "nj",
            _ => "",
        });
    }
}
