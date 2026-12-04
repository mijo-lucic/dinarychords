using DinaricChords.Search.Application;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class SearchQueries(DinaricChordsDbContext database) : ISearchQueries
{
    public async Task<SearchPage> FindAsync(string query, int page, int pageSize, CancellationToken cancellationToken)
    {
        var offset = (page - 1) * pageSize;
        var hits = await database.Database.SqlQuery<SearchHit>($"""
            WITH input AS (
                SELECT search.normalize({query}) AS term
            ), eligible_artists AS NOT MATERIALIZED (
                SELECT a.* FROM catalog.artists a
                WHERE EXISTS (SELECT FROM catalog.songs s WHERE s.artist_id = a.id AND s.is_published)
            ), matches AS MATERIALIZED (
                SELECT d.kind, d.id, d.artist_id, (
                    CASE WHEN d.normalized = i.term THEN 10.0 ELSE 0.0 END
                    + 3.0 * ts_rank(d.tokens, plainto_tsquery('simple', i.term))
                    + public.word_similarity(i.term, d.normalized)
                ) AS score
                FROM search.documents d
                CROSS JOIN input i
                JOIN eligible_artists a ON a.id = d.artist_id
                LEFT JOIN catalog.songs s ON d.kind = 'song' AND s.id = d.id AND s.artist_id = a.id
                LEFT JOIN catalog.artist_aliases al ON d.kind = 'alias' AND al.id = d.id AND al.artist_id = a.id
                WHERE i.term <> ''
                  AND (d.tokens @@ plainto_tsquery('simple', i.term) OR d.normalized OPERATOR(public.%>) i.term)
                  AND CASE d.kind
                      WHEN 'artist' THEN d.id = a.id AND d.source_text = a.name
                      WHEN 'alias' THEN d.source_text = al.name
                      WHEN 'song' THEN s.is_published AND d.source_text = s.title
                      ELSE false END
            ), artist_scores AS (
                SELECT artist_id, max(score) AS score FROM matches WHERE kind IN ('artist', 'alias') GROUP BY artist_id
            ), candidates AS (
                SELECT 'artist' AS kind, artist_id AS id, artist_id, score FROM artist_scores
                UNION ALL
                SELECT 'song', id, artist_id, 1.5 * score FROM matches WHERE kind = 'song'
                UNION ALL
                SELECT 'song', s.id, s.artist_id, 0.25 * a.score
                FROM catalog.songs s JOIN artist_scores a ON a.artist_id = s.artist_id WHERE s.is_published
            ), page AS (
                SELECT kind, id, artist_id, max(score) AS score FROM candidates GROUP BY kind, id, artist_id
                ORDER BY max(score) DESC, id, kind LIMIT {pageSize + 1} OFFSET {offset}
            )
            SELECT p.kind AS "Kind", p.id AS "Id", a.id AS "ArtistId", coalesce(s.title, a.name) AS "Title",
                a.name AS "Artist", a.slug AS "ArtistSlug", s.slug AS "SongSlug", EXISTS (
                    SELECT FROM arrangements.arrangements ar JOIN arrangements.revisions r ON r.arrangement_id = ar.id
                    WHERE ar.song_id = s.id AND r.is_published AND r.is_cleared_for_publication
                ) AS "HasPublicArrangement"
            FROM page p JOIN catalog.artists a ON a.id = p.artist_id
            LEFT JOIN catalog.songs s ON p.kind = 'song' AND s.id = p.id
            ORDER BY p.score DESC, p.id, p.kind
            """).ToListAsync(cancellationToken);

        if (hits.Count <= pageSize)
        {
            return new SearchPage(hits, null);
        }

        hits.RemoveAt(pageSize);
        return new SearchPage(hits, page + 1);
    }
}
