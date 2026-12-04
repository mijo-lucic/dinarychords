# ADR-005 Modular monolith

**Status** Proposed

Catalog and Arrangements already have separate domain and query contracts. One API hosts both modules. One EF Core context and migration history manage the `catalog` and `arrangements` PostgreSQL schemas, including the foreign key between an arrangement and its song.

Keep a single API deployment and shared migration stream. Organize endpoints and mappings by module. Infrastructure may perform cross-schema reads behind explicit application contracts. Each module owns the rules and writes for its data. This makes published arrangement reads and future atomic publication changes possible within one database transaction boundary.

Per-module contexts would strengthen persistence isolation and require a migration-history handoff and coordinated transactions for publication. Separate deployments would also require a mechanism to coordinate public visibility across services. Reconsider these options when a module needs distinct database permissions or independent deployment.

Verify adoption with architecture tests for the business assemblies, contract tests for existing clients, and PostgreSQL tests for the checked-in migration and model. [Implementation plan](../architecture/dotnet-backend-implementation-plan.md)
