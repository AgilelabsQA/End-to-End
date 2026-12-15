# Test Plan: New Form Tstruct

**Target:** https://agileqa.agilecloud.biz/qaaxpert11.4base/aspx/signin.aspx
**Existing automation:** `tests/tstruct/new-form.spec.ts` covers this scenario. `tests/tstruct/allfields.spec.ts` covers AxPut All Fields.
**Existing Page Objects:** `LoginPage`; `TstructPage` (currently hard-coded to AxPut All Fields)
**Date:** 2026-12-04
**Live evidence verified:** 2026-12-15

## Overview

Plan a non-persistent readiness check for opening New Form in add mode. Reuse the existing login fixture and configured project/account mechanism, then verify the observed form and grid controls. Do not populate business values or activate Submit, Save, or any other action that could persist data.

## Preconditions

- Use the authorized QA environment at the target URL above; do not use production.
- Use the existing configured QA account through the fixture/configuration; credentials are not included in this plan.
- Reuse `loginPage` from `src/fixtures/test-fixtures.ts` for authentication; do not reimplement or modify login behavior.
- The configured project defaults to `posttestbed`; authenticated standalone discovery confirmed login with this project and access to the New Form link.
- End the check on the New Form screen without entering values, clicking Submit, or invoking any other persistence action.

## Coverage Matrix

| Scenario | Feature / field group | Positive / negative / boundary | Priority | Automation status |
|---|---|---|---|---|
| 1.1 | Open New Form in add mode and verify its fields, grid, and navigation context | Positive readiness without data submission | P1 | Implemented, awaiting execution |

## Scenarios

### Scenario 1.1 — Open New Form and verify add-mode readiness
- **Priority:** P1
- **Tags:** @smoke, @regression
- **Preconditions:** Authorized QA environment; login through the existing `loginPage` fixture using configured `posttestbed` and environment account settings; no changes to shared fixtures, Page Objects, or configuration.
- **Test data:** None. Do not create JSON test data or enter business values.
- **Steps:**
  1. Authenticate using the existing fixture and configured project/account — expected: the authenticated landing page is reached.
  2. Click **New Form** in the left menu. The `middle1` iframe loads the entity list at `Entity.aspx` with a visible **add** button.
  3. Click the list's **add** button once. The same iframe loads the blank form at `tstruct.aspx` and exposes the level-one **New Form** heading.
  4. Verify the **Employee Name**, **Employee Age**, and **Department** textboxes are visible in the form. Leave each field untouched.
  5. Verify the `dc2` container and its grid table are visible. Within the table, verify the **intellisense** textbox is visible. Leave the grid untouched.
  6. Verify the **Submit**, **New**, **Remove**, **List**, and **Load Form** links are visible. End on the form with all action links and business fields untouched.
- **Assertions:**
  - The existing fixture completes authentication and the exact **New Form** left-menu link is available.
  - The `middle1` iframe shows the `Entity.aspx` list before the explicit **add** click and the `tstruct.aspx` form with the level-one **New Form** heading afterward.
  - **Employee Name**, **Employee Age**, and **Department** textboxes are visible. The `dc2` container and its grid table are visible, with the **intellisense** textbox inside that table.
  - The observed action links are present, including **Submit**; the scenario does not click Submit or any other action link.
  - No business values are entered and no persistence result is expected.
- **Side effects:** None; no business data entry and no record creation, update, or save.
- **Evidence:** Standalone Playwright MCP discovery on the QA instance used the configured `posttestbed` account. The menu click opened the list with the visible Add button and without the Employee Name textbox. The Add click changed the iframe's source from `Entity.aspx` to `../aspx/tstruct.aspx` (query strings omitted). The frame then loaded `tstruct.aspx` and rendered the form heading and fields. The source attribute changed before the new document finished loading, so use the visible heading to confirm form readiness.
- **Edge cases:** The existing login Page Object handles previous-session prompts. Required markers and enabled states are outside this readiness check. Leave Submit untouched to avoid triggering validation.

#### Locator evidence for scenario 1.1

| Control | Observed DOM and scope | Accessibility role and exact name |
|---|---|---|
| Left-menu entry | One visible `a` within `.aside-menu`, with title and visible label `New Form` | `link`, `format_list_bulleted New Form` |
| List Add | One visible `button#add-entity` in `iframe[name="middle1"]`, with title `New` and the `openNewTstruct()` handler | `button`, `add` |
| Form heading | One visible `h1` in the same iframe after Add | `heading`, `New Form`, level 1 |
| Employee Name | One visible `input#ename000F1[type="text"]` in the form | `textbox`, `Employee Name` |
| Employee Age | One visible `input#eage000F1[type="text"]` in the form | `textbox`, `Employee Age` |
| Department | One visible `input#dep000F1[type="text"]` in the form | `textbox`, `Department` |
| Grid container | One visible `div#divDc2` in the form with no explicit role or accessible label | The nested grid table supplies the table semantics |
| Grid table | One visible `table#gridHd2` within `div#divDc2` | `table` with no accessible name |
| Grid input | One visible `input#intell001F2[type="text"]` within `table#gridHd2` | `textbox`, `intellisense` |
| Form action links | Each link matched exactly once and was visible in the form iframe | `link`, `save Submit`, `add_circle_outline New`, `remove Remove`, `format_list_bulleted List`, and `task_alt Load Form` |

Assert the visibility of `div#divDc2` and its `table#gridHd2`, then scope the exact `intellisense` textbox assertion within the table. The separate `dc2` link labels the section and does not establish grid visibility.

## Not covered / blocked

- Validation rules, required markers, and enabled states are outside this readiness scenario.
- Empty-form validation behavior: intentionally not tested because it would require a submit/validation action and is outside this non-persistent readiness scope.
- Record creation, persistence, updates, and field value population: explicitly out of scope.

## Open questions

None block scenario 1.1.

## Existing automation reuse

- Reuse `test`/`expect` and the `loginPage` fixture from `src/fixtures/test-fixtures.ts`.
- Reuse the existing login workflow and session-prompt handling in `src/pages/LoginPage.ts`; do not modify login, fixtures, or configuration.
- `tests/tstruct/allfields.spec.ts` is existing AxPut All Fields coverage and does not cover New Form. `TstructPage` navigation, heading, and add-mode locators are specific to AxPut All Fields; do not assume they apply to New Form or propose shared Page Object changes.
- Scenario 1.1 is implemented in `tests/tstruct/new-form.spec.ts`. This scenario needs no JSON data.
