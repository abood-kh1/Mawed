# Implementation roadmap

1. TASK-001 establishes the shell, health path, database connections, tests and contracts. See [results](tasks/TASK-001.md).
2. TASK-002 adds [persistence and concurrency primitives](DATABASE_DESIGN.md). See [database verification](tasks/TASK-002.md).
3. TASK-003 adds sign-up, sign-in, profile edits and admin account management with server-side authorization. See [checks and remaining work](tasks/TASK-003.md). [TASK-003R](tasks/TASK-003R.md) adds token invalidation, login limits, registration validation and admin queries. Preferences follow later.
4. [TASK-004](tasks/TASK-004.md) adds hall management. [TASK-005](tasks/TASK-005.md) adds Hall Services. Next build bulk Availability using the [ownership contract](API_CONTRACTS.md). Implement quotes, booking snapshots and atomic confirmation following [business rules](BUSINESS_RULES.md).
5. Connect dashboard, reports, notifications and approved external providers. Exercise search and pagination, mobile workflows and user settings.
6. Review the [traceability table](COURSE_REQUIREMENTS.md), test full workflows and prepare approved deployment, repository, instructor-template PDF and 5–7 minute demo.
