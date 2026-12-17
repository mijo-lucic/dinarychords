\set ON_ERROR_STOP on
\getenv runtime_password STAGING_DB_RUNTIME_PASSWORD
BEGIN;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SELECT 'CREATE ROLE dinaricchords_runtime LOGIN' WHERE NOT EXISTS (
    SELECT FROM pg_roles WHERE rolname = 'dinaricchords_runtime'
) \gexec
ALTER ROLE dinaricchords_runtime PASSWORD :'runtime_password';
GRANT USAGE ON SCHEMA catalog, arrangements, search, identity TO dinaricchords_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA catalog, arrangements, search TO dinaricchords_runtime;
GRANT INSERT ON catalog.artists, catalog.songs, arrangements.arrangements, arrangements.revisions TO dinaricchords_runtime;
GRANT INSERT ON catalog.song_submissions TO dinaricchords_runtime;
GRANT UPDATE ("Status", "ReviewerId", "ReviewedAt", "SongId") ON catalog.song_submissions TO dinaricchords_runtime;
GRANT INSERT ON catalog.song_drafts TO dinaricchords_runtime;
GRANT UPDATE ("SubmissionId", "Artist", "Title", "OriginalKey", "ChordPro", "Version", "UpdatedAt") ON catalog.song_drafts TO dinaricchords_runtime;
GRANT INSERT, UPDATE, DELETE ON search.documents TO dinaricchords_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA identity TO dinaricchords_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA identity TO dinaricchords_runtime;
REVOKE EXECUTE ON FUNCTION search.rebuild_documents() FROM PUBLIC;
COMMIT;
