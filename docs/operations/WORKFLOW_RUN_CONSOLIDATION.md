# Workflow Run Consolidation and Retention

## Policy

- Keep the **latest 500 completed runs per GitHub Actions workflow, including disabled workflows**.
- Calculate retention independently for each workflow ID; runs from different workflows are never mixed into one global count.
- In-progress and queued runs are never deletion candidates.
- The consolidation inventory records run ID, workflow, timestamp, event, conclusion, branch, commit SHA, and run URL.
- The inventory JSON and Markdown summary must be uploaded successfully as a 90-day artifact **before** the cleanup job is allowed to start.
- The currently executing consolidation run is protected from deletion.
- Active and disabled workflows are inventoried independently. Disabled workflows' historical runs remain subject to the same 500-completed-run retention rule; disabled workflows do not emit new completion events.
- Every completed workflow run automatically triggers a repository-wide retention check. Queued, pending, and in-progress runs do not trigger the check and are never counted as completed history.
- When any workflow completes and its completed-run history exceeds 500, the inventory retains the latest 500 completed runs for that workflow and marks older completed runs as deletion candidates.
- The consolidation workflow excludes its own completion event by workflow ID to prevent recursive triggering.
- GitHub requires the `workflow_run.workflows` trigger to enumerate workflow names explicitly. Keep that list in `.github/workflows/workflow-run-consolidation.yml` synchronized whenever a workflow is added or renamed.
- Automatic completion-triggered cleanup archives the report first, then deletes eligible completed runs. Push/schedule runs are report-only; manual deletion requires `dry_run=false`.

## Execution

The `Workflow Run Consolidation` workflow is triggered by completion of each workflow explicitly listed under `workflow_run.workflows`, runs weekly as a safety audit, and can also be started manually. GitHub requires a `workflow_run`-triggered workflow definition to exist on the repository's default branch; therefore event-driven automation becomes active after this PR is merged into `main`.

- Manual run with `dry_run=true` (default): creates and archives the report, but deletes nothing.
- Manual run with `dry_run=false`: archives the report first, then deletes completed runs beyond the latest 500 for all inventoried workflows, including disabled workflows.
- Automatically triggered run (`workflow_run: completed`): inventories active and disabled workflows, archives the report, then deletes only completed runs older than the latest 500 for each workflow. The triggering workflow run is included in completed history where applicable; the consolidation workflow's own completion is ignored. Only the explicitly listed workflows emit these triggers, so update that list whenever a workflow is added or renamed.
- Scheduled run: archives the report and produces a dry-run candidate report; it never deletes runs.

If inventory generation or artifact upload fails, the cleanup job does not run. The cleanup job validates the report schema, repository identity, and retention value before issuing any deletion request. Individual deletion failures are surfaced in the job result and logs.

## Review and recovery considerations

Download the `workflow-run-consolidation-<run-id>` artifact before investigating a cleanup. Deleting a GitHub Actions run is irreversible through this workflow and also removes the run's associated logs and artifacts. The archived JSON report is therefore the audit record of what was eligible and what was targeted.

The retention policy keeps scheduled runs report-only; completion-triggered cleanup is automatic after successful report archival. Manual deletion remains explicit. All deletion paths exclude queued/in-progress runs and protect the current consolidation run, retaining 500 completed runs **for every inventoried workflow**, rather than 500 runs for the repository as a whole.

## Required repository permissions

The workflow declares only the permissions it needs:

- `actions: write` to list and delete workflow runs.
- `contents: read` for repository-scoped workflow access.

No hosting, deployment, production server, or application runtime changes are part of this maintenance task.
