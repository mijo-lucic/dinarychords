import { spawnSync } from 'node:child_process';

const result = spawnSync('dotnet', [
  'build',
  'backend/src/DinaricChords.Api/DinaricChords.Api.csproj',
  '--configuration', 'Release',
  '-p:OpenApiGenerateDocumentsOnBuild=true',
], {
  cwd: new URL('../../../', import.meta.url),
  env: {
    ...process.env,
    // Build-time OpenAPI discovery constructs the host without connecting to PostgreSQL.
    ConnectionStrings__DinaricChordsDb: 'Host=127.0.0.1;Database=openapi',
    Identity__Enabled: 'false',
  },
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
