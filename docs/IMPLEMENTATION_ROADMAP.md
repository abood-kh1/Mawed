# Implementation roadmap

1. TASK-001 establishes the shell, health path, database connections, tests and contracts. See [results](tasks/TASK-001.md).
2. TASK-002 requires explicit approval. Implement [entities, schemas, migrations and integrity](DATABASE_DESIGN.md), then verify constraints and concurrent operations.
3. Proposed sequence after approval — finalize authorization and DTOs, then implement authentication, users, profiles and preferences.
4. Add halls, services and bulk availability. Implement quotes, booking snapshots and atomic confirmation following [business rules](BUSINESS_RULES.md).
5. Connect dashboard, reports, notifications and approved external providers. Exercise search and pagination, mobile workflows and user settings.
6. Review the [traceability table](COURSE_REQUIREMENTS.md), test full workflows and prepare approved deployment, repository, instructor-template PDF and 5–7 minute demo.
