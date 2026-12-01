# Releases

See the [project handover](../../HANDOVER.md) for the last recorded production state and
[Release and deployment](../CURRENT_STATE/RELEASE_AND_DEPLOYMENT.md) for the repository and hosting
configuration. Pull requests validate changes. The [deployment policy](P193_MAIN_AND_PRODUCTION_POLICY.md)
describes the separate, manual production workflow.

## Prepare a release

- [Production release checklist](PRODUCTION_RELEASE_CHECKLIST.md) covers CI evidence, operator
  approval and live verification.
- [Production release sequence](P192_PRODUCTION_RELEASE_SEQUENCE.md) records the order used to
  prepare the integrated candidate. Apply the current checklist when acting on that record.
- [Production backend rehearsal](P195_BACKEND_RELEASE_REHEARSAL.md) records the local migration,
  backup and restore work before the backend rollout.

## Find release evidence

| Record | What it covers |
| --- | --- |
| [P197 backend rollout](P197_PRODUCTION_BACKEND_ROLLOUT.md) | Production backend changes, verification and open checks at rollout |
| [P197B deletion proof](P197B_PRODUCTION_DELETION_PROOF.md) | The synthetic production account deletion and restore drill |
| [P194 development merge](P194_MAIN_MERGE.md) | Integration into main, CI evidence and release status at the time |
| [P192 merge review](P192_MERGE_READINESS.md) | The gates and blockers identified before the deployment policy changed |
| [P189 account deletion](P189_ACCOUNT_DELETION.md) | The cross-platform implementation and restore safety model |
| [P188 release candidate](P188_RELEASE_CANDIDATE.md) and [integration matrix](P188_INTEGRATION_MATRIX.md) | Which changes went into the candidate and how they were tested |
