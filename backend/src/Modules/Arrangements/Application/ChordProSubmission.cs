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
        var timing = new TimingRules();
        foreach (var rawLine in source.Split('\n'))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            if (line.StartsWith('{'))
            {
                var directive = DirectivePattern().Match(line);
                if (!directive.Success) return false;
                var value = directive.Groups[2].Value.Trim();
                var name = directive.Groups[1].Value.ToLowerInvariant();
                if (!timing.Accept(name, value)) return false;
                if (name switch
                {
                    "title" => value != title,
                    "artist" => value != artist,
                    "key" => value != key,
                    _ => false
                }) return false;
                continue;
            }

            timing.MusicalLine();
            var chords = ChordPattern().Matches(line);
            hasChord |= chords.Count > 0;
            if (ChordPattern().Replace(line, "").IndexOfAny(['[', ']']) >= 0) return false;
        }

        return hasChord && !timing.HasEmptyTimedSection;
    }

    private sealed class TimingRules
    {
        private readonly HashSet<string> globals = [];
        private readonly HashSet<string> section = [];
        private bool started;
        private bool inSection;
        private bool hasLines;

        public bool HasEmptyTimedSection => section.Count != 0 && !hasLines;

        public void MusicalLine() => started = hasLines = true;

        public bool Accept(string name, string value)
        {
            if (name is "start_of_verse" or "start_of_chorus" or "end_of_verse" or "end_of_chorus")
            {
                if (HasEmptyTimedSection) return false;
                inSection = name is "start_of_verse" or "start_of_chorus";
                started |= inSection;
                section.Clear();
                hasLines = false;
                return true;
            }

            bool Within(int min, int max) => int.TryParse(value, System.Globalization.NumberStyles.None,
                System.Globalization.CultureInfo.InvariantCulture, out var number) && number >= min && number <= max;

            return name switch
            {
                "dc_duration" => !started && globals.Add(name) && Within(1, 86400),
                "dc_bpm" => !started && globals.Add(name) && Within(20, 300),
                "dc_meter" => !started && globals.Add(name) && value is "2/4" or "3/4" or "4/4" or "6/8",
                "dc_bars" or "dc_hold_bars" => inSection && !hasLines && section.Add(name)
                    && Within(name == "dc_bars" ? 1 : 0, 1024),
                _ => true
            };
        }
    }

    [GeneratedRegex(@"\A[A-GH][#b♯♭]?(?:m|maj|min)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex KeyPattern();

    [GeneratedRegex(@"\A\{([a-zA-Z_]+)(?::\s*([^{}]*))?\}\z", RegexOptions.CultureInvariant)]
    private static partial Regex DirectivePattern();

    [GeneratedRegex(@"\[[A-GH][#b♯♭]?(?:[a-zA-Z0-9()+#b♯♭°øΔ-]*)(?:/[A-GH][#b♯♭]?)?\]", RegexOptions.CultureInvariant)]
    private static partial Regex ChordPattern();
}
