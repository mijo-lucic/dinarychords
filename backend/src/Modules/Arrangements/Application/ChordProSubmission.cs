using System.Text.RegularExpressions;

namespace DinaricChords.Arrangements.Application;

public static partial class ChordProSubmission
{
    public const int MaxLength = 32_000;

    public static bool IsValidKey(string key) => KeyPattern().IsMatch(key);

    public static bool IsValid(string source, string title, string artist, string key)
    {
        if (source.Length is 0 or > MaxLength || source.Any(value => char.IsControl(value) && value is not ('\n' or '\t')))
        {
            return false;
        }

        var hasChord = false;
        foreach (var rawLine in source.Split('\n'))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            if (line.StartsWith('{'))
            {
                var directive = DirectivePattern().Match(line);
                if (!directive.Success) return false;
                var value = directive.Groups[2].Value.Trim();
                if (directive.Groups[1].Value.ToLowerInvariant() switch
                {
                    "title" => value != title,
                    "artist" => value != artist,
                    "key" => value != key,
                    _ => false
                }) return false;
                continue;
            }

            var chords = ChordPattern().Matches(line);
            hasChord |= chords.Count > 0;
            if (ChordPattern().Replace(line, "").IndexOfAny(['[', ']']) >= 0) return false;
        }

        return hasChord;
    }

    [GeneratedRegex(@"\A[A-GH][#b♯♭]?(?:m|maj|min)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex KeyPattern();

    [GeneratedRegex(@"\A\{([a-zA-Z_]+)(?::\s*([^{}]*))?\}\z", RegexOptions.CultureInvariant)]
    private static partial Regex DirectivePattern();

    [GeneratedRegex(@"\[[A-GH][#b♯♭]?(?:[a-zA-Z0-9()+#b♯♭°øΔ-]*)(?:/[A-GH][#b♯♭]?)?\]", RegexOptions.CultureInvariant)]
    private static partial Regex ChordPattern();
}
