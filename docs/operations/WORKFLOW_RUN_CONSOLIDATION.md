# Workflow Run Consolidation and Retention

## Policy

- Keep the **latest 500 completed runs per active GitHub Actions workflow**.
- Calculate retention independently for each workflow ID; runs from different workflows are never mixed into one global count.
- In-progress and queued runs are never deletion candidates.
- The consolidation inventory records run ID, workflow, timestamp, event, conclusion, branch, commit SHA, and run URL.
- The inventory JSON and Markdown summary must be uploaded successfully as a 90-day artifact **before** the cleanup job is allowed to start.
- The currently executing consolidation run is protected from deletion.
- Workflow files that are disabled are not included in the automated inventory.

## Execution

The `Workflow Run Consolidation` workflow runs weekly and can also be started manually.

- Manual run with `dry_run=true` (default): creates and archives the report, but deletes nothing.
- Manual run with `dry_run=false`: archives the report first, then deletes completed runs beyond the latest 500 for every workflow, including disabled workflows.
- Scheduled run: archives the report first, then performs cleanup.

If inventory generation or artifact upload fails, the cleanup job does not run. The cleanup job validates the report schema, repository identity, and retention value before issuing any deletion request. Individual deletion failures are surfaced in the job result and logs.

## Review and recovery considerations

Download the `workflow-run-consolidation-<run-id>` artifact before investigating a cleanup. Deleting a GitHub Actions run is irreversible through this workflow and also removes the run's associated logs and artifacts. The archived JSON report is therefore the audit record of what was eligible and what was targeted.

The retention policy is intentionally conservative: it does not delete active runs and retains 500 completed runs **for every workflow**, rather than 500 runs for the repository as a whole.

## Required repository permissions

The workflow declares only the permissions it needs:

- `actions: write` to list and delete workflow runs.
- `contents: read` for repository-scoped workflow access.

No hosting, deployment, production server, or application runtime changes are part of this maintenance task.
