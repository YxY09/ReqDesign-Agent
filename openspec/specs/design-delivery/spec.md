# design-delivery Specification

## Purpose

判断一次设计交付能否被脚本或下游 Agent 当作成功结果。保留失败现场，防止把写盘成功当作审查通过。

## Requirements

### Requirement: Report an accepted delivery

The design CLI SHALL return success only for a completed run with a final saved snapshot and a passed final review, unless evaluation was explicitly disabled. A rejected quality status SHALL always block success.

#### Scenario: A reader borrows the last book

- **GIVEN** a borrowing requirement, a planned analysis, design, diagram and test, and a successful final review
- **WHEN** the CLI finishes
- **THEN** it exits with code 0 and reports completed, passed and final_saved
- **AND** the accepted function is present in the analysis, design and test trace

#### Scenario: The source is missing

- **WHEN** the design input does not exist
- **THEN** the CLI exits with code 1, reports a failed run and has no saved design artifacts

### Requirement: Structural violations override a positive evaluation

The final gate SHALL reject undefined function references in diagrams, empty test steps or expectations, and identifiers shared by distinct requirements.

#### Scenario: A diagram references F999 when only F001 exists

- **GIVEN** a positive evaluator verdict
- **WHEN** a diagram references unknown function F999
- **THEN** the CLI exits with code 1 and records a partial run with rejected quality and partial_saved output
- **AND** the review report identifies F999 and the summary records rejection

#### Scenario: A test has no steps or expected result

- **GIVEN** a test with empty steps and expected result and a positive evaluator verdict
- **WHEN** the snapshot is checked
- **THEN** the review and run summaries report rejection and the CLI exits with code 1

#### Scenario: Two functions claim the same ID

- **WHEN** distinct functions share a canonical ID or a display ID
- **THEN** the ID uniqueness check fails and identifies the duplicate
