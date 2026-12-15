# Test Plan: AxPut All Fields Tstruct

**Target:** https://agileqa.agilecloud.biz/qaaxpert11.4base/aspx/signin.aspx
**Existing automation:** tests/tstruct/allfields.spec.ts
**Existing Page Objects:** `LoginPage` and `TstructPage`
**Test data:** `test-data/tstruct/axput-all-fields.json`
**Date:** 2026-12-01

## Overview

Reuse the existing login implementation, open `AxPut All Fields`, populate and verify Main DC, Grid DC, and Table Field values, submit one complete record, then reopen it by its generated ID and verify persistence.

## Preconditions

- The existing environment variables provide a valid project, username, and password.
- Project `posttestbed` is available.
- The account can open the `AxPut All Fields` Tstruct.
- Live DOM exploration has been completed before adding field-specific JSON values.

## Scenarios

### 1.1 — Create one complete AxPut All Fields record
- **Priority:** P0
- **Tags:** @critical @regression
- **Preconditions:** Successful authentication and an accessible add-record action.
- **Side effects:** Creates one persistent Tstruct record; submit exactly once.
- **Steps:**
  1. Reuse existing login fixture behavior and verify authenticated landing.
  2. Navigate to `Entity.aspx?tstid=axput&openerIV=axput&isIV=false`.
  3. Open add-record mode.
  4. Load the existing JSON test data and populate Main DC fields, including the separately checked Short Text field.
  5. Populate the configured Table Field cells.
  6. Populate the configured Grid DC rows and fields.
  7. Verify Main DC, Table Field, and Grid DC values before submission.
  8. Submit the complete record once and inspect the save response.
  9. Verify the successful save response and capture the generated record ID.
  10. Reopen the saved record using its generated ID and verify persisted Main DC, Table Field, and Grid DC values.
- **Assertions:**
  - AxPut All Fields add mode is ready.
  - Main DC, Table Field, and Grid DC values match the configured test data before submission.
  - The save response confirms success and includes a generated record ID.
  - The reopened record has the expected generated ID and persisted Main DC, Table Field, and Grid DC values.
- **Edge cases considered:**
  - Existing session prompt.
  - Dynamic grid row addition.
  - Text, number, date, checkbox, radio, and select controls.
  - An ambiguous save response must be investigated before any further submission; do not resubmit automatically.

## Not covered

- Login scenarios, invalid credentials, and login validation are not changed.
- Field validation and boundary testing are out of scope.
