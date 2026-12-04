using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace DinaricChords.Infrastructure.Persistence.Migrations;

[DbContext(typeof(DinaricChordsDbContext))]
[Migration("20261129205600_RegionalSearch")]
public sealed class RegionalSearch : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;
        CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
        CREATE SCHEMA search;

        CREATE FUNCTION search.normalize(input text) RETURNS text
        LANGUAGE sql STABLE STRICT PARALLEL SAFE SET search_path = pg_catalog
        RETURN trim(regexp_replace(regexp_replace(public.unaccent(translate(
            replace(replace(replace(replace(replace(replace(
                lower(normalize(input, NFC)), 'đ', 'dj'), 'ђ', 'dj'), 'љ', 'lj'),
                'њ', 'nj'), 'џ', 'dz'), 'ж', 'z'),
            'абвгдезијклмнопрстуфхцчћш', 'abvgdezijklmnoprstufhcccs')),
            '[^a-z0-9]+', ' ', 'g'), '\mmoll\M', 'mol', 'g'));

        CREATE TABLE search.documents (
            kind text NOT NULL CHECK (kind IN ('artist', 'alias', 'song')),
            id uuid NOT NULL,
            artist_id uuid NOT NULL,
            source_text text NOT NULL,
            normalized text NOT NULL,
            tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, normalized)) STORED,
            PRIMARY KEY (kind, id)
        );

        CREATE INDEX documents_fts ON search.documents USING gin (tokens);
        CREATE INDEX documents_trgm ON search.documents USING gin (normalized public.gin_trgm_ops);

        CREATE FUNCTION search.sync_document() RETURNS trigger
        LANGUAGE plpgsql SET search_path = pg_catalog AS $function$
        DECLARE
            payload jsonb;
            source_value text;
        BEGIN
            IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND OLD.id <> NEW.id) THEN
                DELETE FROM search.documents WHERE kind = TG_ARGV[0] AND id = OLD.id;
            END IF;
            IF TG_OP <> 'DELETE' THEN
                payload := to_jsonb(NEW);
                source_value := payload ->> TG_ARGV[1];
                INSERT INTO search.documents (kind, id, artist_id, source_text, normalized)
                VALUES (TG_ARGV[0], NEW.id, coalesce((payload ->> 'artist_id')::uuid, NEW.id),
                    source_value, search.normalize(source_value))
                ON CONFLICT (kind, id) DO UPDATE SET artist_id = excluded.artist_id,
                    source_text = excluded.source_text, normalized = excluded.normalized;
            END IF;
            RETURN NULL;
        END;
        $function$;

        CREATE TRIGGER search_sync_artist AFTER INSERT OR UPDATE OR DELETE ON catalog.artists
        FOR EACH ROW EXECUTE FUNCTION search.sync_document('artist', 'name');
        CREATE TRIGGER search_sync_alias AFTER INSERT OR UPDATE OR DELETE ON catalog.artist_aliases
        FOR EACH ROW EXECUTE FUNCTION search.sync_document('alias', 'name');
        CREATE TRIGGER search_sync_song AFTER INSERT OR UPDATE OR DELETE ON catalog.songs
        FOR EACH ROW EXECUTE FUNCTION search.sync_document('song', 'title');

        CREATE FUNCTION search.rebuild_documents() RETURNS void
        LANGUAGE plpgsql SET search_path = pg_catalog AS $function$
        BEGIN
            LOCK TABLE catalog.artists, catalog.artist_aliases, catalog.songs IN SHARE MODE;
            DELETE FROM search.documents;
            INSERT INTO search.documents (kind, id, artist_id, source_text, normalized)
            SELECT 'artist', id, id, name, search.normalize(name) FROM catalog.artists
            UNION ALL SELECT 'alias', id, artist_id, name, search.normalize(name) FROM catalog.artist_aliases
            UNION ALL SELECT 'song', id, artist_id, title, search.normalize(title) FROM catalog.songs;
        END;
        $function$;

        SELECT search.rebuild_documents();
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        DROP TRIGGER search_sync_song ON catalog.songs;
        DROP TRIGGER search_sync_alias ON catalog.artist_aliases;
        DROP TRIGGER search_sync_artist ON catalog.artists;
        DROP FUNCTION search.rebuild_documents();
        DROP FUNCTION search.sync_document();
        DROP TABLE search.documents;
        DROP FUNCTION search.normalize(text);
        DROP SCHEMA search;
        """);
}
