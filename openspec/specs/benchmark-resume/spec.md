# benchmark-resume Specification

## Purpose

让 CLI 用户继续已有评测并选择要重试的案例。每次重试结束后，用户应能从运行文件、中间汇总和最终报告读到一致的结果。此前失败尝试的残留文件不能充当本次输出。

## Requirements

### Requirement: Resume a known benchmark

The CLI SHALL require a benchmark ID or the keyword `latest` when resuming.

#### Scenario: Missing benchmark ID

- **WHEN** a caller specifies `--resume` without `--benchmark-id`
- **THEN** the CLI exits with code 1 and identifies the missing option

#### Scenario: Resume completed runs

- **GIVEN** the latest saved benchmark has completed runs, including invalid results
- **WHEN** the caller resumes it with `--benchmark-id latest`
- **THEN** plain resume skips completed runs and reports the saved results

### Requirement: Retry failed cases

The runner SHALL select only cases with at least one completed run and no valid completed run for `--resume --only-failed`. A case filter further restricts that selection.

#### Scenario: A failed case recovers

- **GIVEN** one valid case and one failed case, each with one completed run
- **WHEN** the failed-only retry succeeds
- **THEN** only the failed case runs again
- **AND** both summaries contain one current entry per case and run ID
- **AND** the final evaluation reports two valid runs and a valid run rate of 100 percent

#### Scenario: Prior files cannot complete a new attempt

- **GIVEN** an invalid attempt wrote a tests artifact
- **WHEN** a retry omits that artifact
- **THEN** the new attempt fails the artifact check
- **AND** the previous attempt remains recoverable separately
