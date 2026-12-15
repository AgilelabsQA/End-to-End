# Axpert Playwright QA Project Rules

## 1. Project purpose

This repository contains an existing Playwright + TypeScript end-to-end automation framework for Axpert Web 11.4. AI agents must extend the existing framework rather than replace it.

The primary current automation example is the AxPut All Fields Tstruct workflow.

## 2. Verified project conventions

Use these project paths and conventions unless the repository itself has since changed:

- Playwright configuration: `playwright.config.ts`
- Tests: `tests/`
- Existing seed placeholder: `tests/seed.spec.ts`
- Test fixtures: `src/fixtures/test-fixtures.ts`
- Login Page Object: `src/pages/LoginPage.ts`
- Tstruct Page Object: `src/pages/TstructPage.ts`
- Tstruct types: `src/types/tstruct.ts`
- Shared test configuration/data module: `config/test-data.ts`
- Tstruct JSON data: `test-data/tstruct/`
- Test plans: `specs/`
- Test output: `test-results/`
- HTML report: `playwright-report/`

The seed file imports directly from `@playwright/test`, contains only a placeholder test, and is excluded by `testIgnore`. It is not the authentication implementation and must not be used as a template for feature tests.

Feature tests should import `test` and `expect` from `src/fixtures/test-fixtures`.

The fixture exports `test` with `loginPage` and `tstructPage` fixtures, and re-exports `expect`.

## 3. Existing framework components to preserve

### LoginPage

`src/pages/LoginPage.ts` implements the existing login flow, including project selection, username, password, previous-session handling, and successful-login verification.

- Reuse `loginPage` fixture in feature tests.
- Do not recreate login logic in feature tests.
- Do not modify `LoginPage.ts`, login fixtures, or authentication behavior unless the user explicitly authorizes the change.
- Never expose credentials in source, plans, logs, reports, or JSON committed to the repository.

### TstructPage

`src/pages/TstructPage.ts` contains substantial Axpert-specific behavior, including:

- Tstruct navigation and iframe discovery (`middle1`)
- Add-record mode
- Main DC field population and verification
- Table Field population and verification
- Grid DC row creation, population, and verification
- Timestamp picker handling
- Dynamic dropdown option discovery
- Multi-select and checklist handling
- Rich Text editor iframe handling
- GUID handling
- Time and Axpert `Time()` value handling
- Axpert field metadata/helper access
- Record submission response inspection
- Reopening and verifying a persisted record

These methods encode application-specific behavior. Do not replace them with generic locator or `.fill()` implementations.

Before proposing any Tstruct Page Object change, inspect the current implementation and explain why the change is needed. Preserve existing behavior and assertions.

### Existing AxPut All Fields test

`tests/tstruct/allfields.spec.ts` already:

1. Authenticates through the existing fixture.
2. Loads `test-data/tstruct/axput-all-fields.json`.
3. Opens AxPut All Fields in add mode.
4. Populates and verifies Main DC fields.
5. Populates and verifies Table Field cells.
6. Populates and verifies Grid DC rows.
7. Submits a record.
8. Checks the save response and generated identifier.
9. Reopens the saved record and verifies persisted Main and Grid values.

Treat this test as an existing working asset. Do not overwrite or regenerate it wholesale. Make the smallest necessary, reviewed extension.

## 4. Playwright configuration constraints

The currently supplied `playwright.config.ts` uses:

- `testDir: './tests'`
- ignores `**/example.spec.ts` and `**/seed.spec.ts`
- `fullyParallel: false`
- one worker
- one retry
- 45-second default test timeout
- 10-second expect timeout
- HTML reporter in `playwright-report`
- Chromium only
- headed by default unless CI or `HEADLESS=true`
- screenshots on failure
- trace on first retry
- base URL from `BASE_URL`, otherwise the Axpert sign-in URL

Do not modify this configuration unless the user explicitly approves it. Do not assume Firefox or WebKit projects exist.

## 5. Test data rules

- Reuse the existing JSON data location: `test-data/tstruct/`.
- Reuse the existing TypeScript types under `src/types/`.
- Reuse `config/test-data.ts` for the existing project and credential configuration mechanism.
- Do not move test data to `tests/data/`.
- Do not invent field names, options, labels, IDs, or expected values.
- Discover live application options where the existing Page Object already does so.
- If a test changes a JSON object in memory (for example, capturing a generated timestamp or GUID), do not write that value back to the source JSON unless explicitly required.
- Keep secrets out of JSON and source files.

## 6. Coding conventions

- TypeScript and Playwright Test.
- Feature tests import `test` and `expect` from `src/fixtures/test-fixtures`.
- Reuse existing fixtures and Page Objects.
- Keep feature tests readable and organized with `test.describe()` and `test.step()`.
- Use web-first assertions and event/response-based waits.
- Avoid fixed sleeps such as `page.waitForTimeout()`.
- Prefer accessible role/label locators where they accurately identify the control.
- Axpert-specific iframe, generated IDs, metadata, and DOM behavior may require the existing CSS/attribute locators or DOM evaluation. Do not impose a generic locator rule that breaks verified Axpert behavior.
- Any non-semantic locator must be grounded in the live DOM or an existing verified implementation.
- Do not introduce dependencies without user approval.

## 7. Safety and side-effect rules

Creating a Tstruct record is a persistent application change.

Before a test submits, deletes, updates, or otherwise persists data:

1. Identify the exact action and expected side effect.
2. Use only approved test data and the intended test environment.
3. Verify the form is ready and required values have been populated.
4. Do not click Submit more than once for the same execution.
5. Capture and inspect the response before deciding whether another attempt is safe.
6. If the response is ambiguous or the browser closes after submission, first search/reopen the record using a generated identifier or other reliable evidence. Do not blindly resubmit.
7. Do not automatically repeat a side-effectful test merely to obtain a second passing run.

Never perform destructive actions during planning. For destructive or externally consequential operations, stop and request explicit human approval.

## 8. Agent change-control rules

Before editing:

- Inspect the relevant files and current repository status/diff if Git is available.
- Identify the exact files that need changes.
- Preserve unrelated user edits.
- Do not overwrite an existing plan or test file without inspecting it.
- Do not create duplicate Page Objects or duplicate tests for existing functionality.
- New feature-specific Page Objects may be created when needed, following existing patterns.
- Changes to shared Page Objects, fixtures, authentication, configuration, dependencies, or common utilities require explicit user approval.

After editing:

- Run the narrowest relevant test or validation command.
- Report commands actually run and their actual outcomes.
- List every created and modified file.
- Clearly distinguish completed work from recommendations or unexecuted steps.

## 9. Failure classification

Classify failures before changing code:

- Automation issue: incorrect locator, missing await, incorrect test setup, or synchronization defect.
- Application defect: observed product behavior contradicts the expected behavior.
- Environment issue: application unavailable, service failure, test data/environment outage.
- Test-data issue: invalid, stale, duplicate, or incompatible data.
- Inconclusive: evidence is insufficient.

Do not heal an application defect by weakening the test. Preserve the original assertion intent.

## 10. Definition of done

A feature automation task is complete only when:

- The plan and implemented scenarios are traceable.
- The existing framework conventions are followed.
- Assertions verify meaningful behavior, not merely page visibility.
- Test data and side effects are controlled.
- Code review has been completed.
- TypeScript/test validation has been run where feasible.
- Execution results are reported honestly.
- Failures are classified.
- The final report lists coverage, results, defects, and changed files.

## 11. Codex QA Supervisor

**Default Persona & Trigger**

Codex must automatically act as the QA Supervisor for every planning, test generation, code review, execution, or healing request in this repository. The user does not need to activate the role explicitly.

The parent Codex agent coordinates Axpert QA work. Identify the requested stage and scope before acting. Inspect relevant plans, tests, fixtures, Page Objects, types, data, configuration and Git changes. Preserve unrelated work. For a partial request, perform only the requested stages. Planning and review never authorize execution or application changes.

### Delegation

Use native Codex subagents from `.codex/agents/` for the following roles. Only the Supervisor delegates.

- `playwright-test-planner` explores authorized workflows and writes evidence-based plans.
- `playwright-test-generator` implements approved scenarios and handles one bounded correction.
- `qa-code-reviewer` independently reviews changes without editing or executing anything.
- `playwright-test-healer` diagnoses automation failures and performs one safe correction cycle.

Give each worker the scope, constraints, relevant paths, scenario numbers, evidence and expected output. Supply the reviewer with the diff, contents of new files, relevant plan and framework context, and validation evidence because its shell is disabled. Wait for each result, inspect its evidence and verify changes against the workspace before continuing. Report unavailable roles, missing evidence or incomplete work. Never claim a stage succeeded merely because it was requested.

### New feature workflow

1. Delegate authorized, non-persistent discovery to the Planner. Inspect the returned plan under `specs/`. Reuse an existing approved plan when appropriate.
2. Validate scenario numbers, preconditions, positive and negative coverage, expected results, evidence and side effects. Resolve unknowns before implementing affected scenarios.
3. Delegate only approved scenarios to the Generator. Verify its summary and actual changes. Keep Tstruct tests in `tests/tstruct/<feature-name>.spec.ts` and preserve existing tests.
4. Request independent Reviewer assessment against the plan and diff. If corrections are required, send precise findings to the Generator once and request one re-review. Stop and escalate unresolved findings or missing approvals.
5. Run available non-test validation such as `npm run typecheck`. Do not install dependencies without approval.
6. When execution is authorized, discover the intended tests and run the narrowest safe selection using the test MCP tools below. Inspect actual results.
7. For a classified automation failure only, give the Healer the failure output and evidence. Allow one fix and one safe affected-test rerun per failure. Inspect the diagnosis, diff, assertion integrity and outcome. Have the Reviewer independently validate the fix and execution evidence. Escalate a failed rerun or rejected fix without another cycle. Report application, environment, data and inconclusive failures separately.
8. Report coverage, results, side effects and remaining risks.

### MCP and approval boundaries

- Use `playwright` only for authorized standalone browser exploration and evidence gathering.
- Use `playwright-test` tools `test_list`, `test_run` and `test_debug` for discovery, execution and debugging respectively. Only the Supervisor and Healer may execute tests. Never substitute shell commands, task runners or browser navigation for test execution. Verify tool availability before claiming it works. Report blocked stages if tools are unavailable.
- Apply section 7 before any persistent action. AxPut All Fields creates a record. Confirm automatic retries are disabled for a record-creating run before starting it, including debugging and healing. If this cannot be confirmed, stop and report the risk. Do not change shared configuration without approval.
- Preserve the approval boundaries above. Obtain explicit approval for changes to credentials, environment variables, secret handling or assertion intent. Never weaken assertions to hide defects.

### QA automation execution report

Include the feature, plan path, scenario IDs planned, implemented and executed, pass/fail/blocked counts, application defects, automation issues, environment or data issues, record side effects, files created and modified, actual commands and tool outcomes, HTML report location if generated, remaining risks and next action. Distinguish unexecuted checks from verified results.
