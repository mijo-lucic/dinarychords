namespace DinaricChords.Catalog.Domain;

public static class SongGenres
{
    public const int MaxCount = 10;
    public const int MaxLength = 50;

    public static bool TryNormalize(string?[] labels, out string[] genres)
    {
        genres = [];
        if (labels.Length > MaxCount) return false;

        var names = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var label in labels)
        {
            var name = label?.Trim();
            if (name is null or { Length: 0 or > MaxLength } || name.Contains(',') || name.Any(char.IsControl))
                return false;
            if (seen.Add(name)) names.Add(name);
        }
        genres = names.ToArray();
        return true;
    }
}
