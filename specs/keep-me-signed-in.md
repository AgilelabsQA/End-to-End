# Test Plan: Keep Me Signed In

**Target:** `BASE_URL` (default: `https://agileqa.agilecloud.biz/qaaxpert11.4base/aspx/signin.aspx`)
**Seed:** tests/seed.spec.ts
**Date:** 2026-12-04

## Overview

Verify account-level Keep me signed in configuration in Axpert Configuration Studio and the resulting username selection, session persistence, logout, and alternate-user login flows. The login-screen checkbox is treated as a separate control from the User Configuration setting. The supplied screenshot confirms the User Configuration setting and its label; the remaining UI behavior is based on the supplied requirements.

## Preconditions

- The target is a QA/staging environment, not production, and is reachable through `BASE_URL`.
- A Configuration Studio administrator account can access **User Management → User Listing**.
- Environment variables provide credentials for distinct test users: the primary account, an account configured with Keep me signed in disabled, and a second eligible account.
- Test accounts are approved for configuration changes and repeated login/logout operations; their initial settings and credentials can be restored.
- Each scenario establishes its own account configuration and starts from a signed-out state unless stated otherwise.
- The project is `posttestbed`; user credentials are supplied through the test environment and are not written into the plan.
- Scenarios that depend on unspecified behavior require the corresponding product decision before execution.

## Automation environment

- Configure `KMSI_ADMIN_USERNAME` and `KMSI_ADMIN_PASSWORD` for a Configuration Studio administrator; `TEST_USERNAME` and `TEST_PASSWORD` are the existing admin fallback.
- Configure `KMSI_PRIMARY_USERNAME` and `KMSI_PRIMARY_PASSWORD` for the main test account.
- Configure `KMSI_DISABLED_USERNAME` / `KMSI_DISABLED_PASSWORD` and `KMSI_SECONDARY_USERNAME` / `KMSI_SECONDARY_PASSWORD`; when absent, both use the existing `RESET_TEST_USERNAME` account and its account-specific reset password.
- Scenario 3.1 requires three distinct users, so it uses the admin account as the second eligible user and the reset-test account as the disabled user. Other scenarios use the reset-test account as the secondary user.
- Set `KMSI_2_3_EXPECTED=remembered` (approved product contract).
- Set `KMSI_3_3_EXPECTED=normal-login` (approved product contract).
- Set `KMSI_5_1_EXPECTED=hide-immediately` (approved product contract).
- Set `KMSI_5_2_EXPECTED=immediate` (approved product contract).
- The automation fails with a clear precondition error if an account or product-contract value is missing; it does not skip those scenarios or choose an unspecified expected result.

## Scenarios

### Scenario 1.1 — Enable and persist the account setting
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary test user exists and is safe to modify. The tester is signed in to Configuration Studio with user-management access.
- **Steps:**
  1. Open **User Management → User Listing** and search for the primary test user; if absent from the current results, use the search/next-page records control until found — expected: the exact user record is located.
  2. Select the user and open the **User Configuration** tab — expected: the account-level **Keep me signed in** setting is available.
  3. Enable **Keep me signed in** and click **Submit** — expected: the configuration saves successfully.
  4. Reopen or refresh the selected user's configuration — expected: the account-level setting remains enabled.
- **Assertions:**
  - The persisted User Configuration value is enabled after reopening the record.
  - The setting changed is in User Configuration, not the similarly named login-screen checkbox.
- **Edge cases considered:**
  - The user appears on a later result page.
  - Saving reports a validation or permission error.

### Scenario 1.2 — Disable and persist the account setting
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary test user currently has the account-level setting enabled and can be safely modified.
- **Steps:**
  1. Locate the user in **User Management → User Listing**, using subsequent result pages if necessary — expected: the correct record is selected.
  2. Open **User Configuration**, disable **Keep me signed in**, and click **Submit** — expected: the change saves successfully.
  3. Reopen the user's configuration — expected: the account-level setting remains disabled.
- **Assertions:**
  - The persisted account-level value is disabled.
  - The login-screen option is not mistaken for the saved User Configuration value.
- **Edge cases considered:**
  - A stale user-list result shows the previous value until refreshed.
  - The user is not found after all available result pages are checked.

### Scenario 2.1 — Persist an eligible login across refresh
- **Priority:** P0
- **Tags:** @smoke, @critical
- **Preconditions:** The primary user has **Keep me signed in** enabled in User Configuration. The user has no conflicting active session, and the login-screen option can be selected.
- **Steps:**
  1. Open the login URL, select `posttestbed`, enter the primary username, and click **Next** — expected: the password step is displayed for that username.
  2. Enter the environment-provided password, select the login-screen **Keep me signed in** option, and click **Sign In** — expected: the authenticated Home page is displayed.
  3. Refresh the application URL — expected: the authenticated page is replaced by the **Select Username to Continue** dialog.
  4. Select the primary username — expected: the Home page is displayed without a password prompt.
- **Assertions:**
  - The dialog contains the eligible primary username.
  - Selecting it authenticates the same account without displaying or requiring a password field.
- **Edge cases considered:**
  - The selection dialog appears after a full refresh rather than only a soft navigation.
  - The username is visible exactly once.

### Scenario 2.2 — Account setting disabled despite login-screen option selected
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user has **Keep me signed in** disabled in User Configuration. The login-screen option is available and can be selected.
- **Steps:**
  1. Sign in as the primary user with the login-screen **Keep me signed in** option selected — expected: normal authentication succeeds.
  2. Refresh the application URL — expected: the disabled account is not offered as an eligible saved username; the normal sign-in flow is available.
  3. Sign in again through the normal password flow — expected: the user can authenticate using the configured credentials.
- **Assertions:**
  - The disabled user is absent from the eligible username selection dialog.
  - The disabled user can still authenticate through the normal login flow.
- **Edge cases considered:**
  - The login-screen option must not override a disabled account-level setting.
  - A previously stored username may remain in client state but must not be offered as eligible.

### Scenario 2.3 — Account setting enabled but login-screen option not selected
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user's account-level setting is enabled. Product behavior for leaving the login-screen option unchecked has been clarified and documented before execution.
- **Steps:**
  1. Sign in as the primary user while leaving the login-screen **Keep me signed in** option unchecked — expected: normal authentication succeeds.
  2. Refresh the application URL — expected: the result matches the approved product contract for this combination of settings.
- **Assertions:**
  - The post-refresh state (selection dialog versus normal login) matches the documented contract; do not infer this behavior from the account-level setting alone.
- **Edge cases considered:**
  - Existing remembered state from a previous run is cleared before login.
  - The login-screen checkbox remains distinct from the account-level configuration.

### Scenario 2.4 — Repeat refresh and saved-user selection
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user is eligible and has completed a successful login with the login-screen option selected.
- **Steps:**
  1. Refresh the application URL, select the primary username, and verify Home — expected: passwordless authentication succeeds.
  2. Repeat the refresh and selection flow — expected: the same eligible username remains available and authenticates successfully again.
- **Assertions:**
  - Each refresh presents an eligible username selection and each selection reaches Home without requesting a password.
  - Repetition does not create duplicate entries for the same username.
- **Edge cases considered:**
  - The remembered-user entry remains usable after one passwordless sign-in.
  - Repeated refreshes do not leave the application in a blank or partial-login state.

### Scenario 3.1 — List multiple eligible users and exclude a disabled user
- **Priority:** P0
- **Tags:** @regression, @critical
- **Preconditions:** Two distinct users have the account-level setting enabled and have opted in on the login screen. A third signed-in test user has the account-level setting disabled.
- **Steps:**
  1. Sign in with each eligible user and complete the required opt-in — expected: each login reaches Home.
  2. Sign in with the disabled user through the normal flow, then refresh — expected: the **Select Username to Continue** dialog contains the two eligible usernames.
  3. Inspect the listed usernames — expected: the disabled username is not listed.
- **Assertions:**
  - Both eligible usernames are present and individually distinguishable.
  - The disabled account is absent.
- **Edge cases considered:**
  - No assertion is made about username ordering because it is unspecified.
  - Usernames with similar names remain distinguishable by their displayed identity.

### Scenario 3.2 — Select different saved usernames
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** At least two distinct users are eligible and displayed in the selection dialog. Each account has a reliable observable identity on the Home page.
- **Steps:**
  1. Start a fresh selection flow and choose the first eligible username — expected: the first account is authenticated without a password prompt.
  2. Sign out or return to a fresh selection flow and choose the other eligible username — expected: the other account is authenticated without a password prompt.
- **Assertions:**
  - The authenticated identity matches the username selected in each independent flow.
  - Selecting one entry does not authenticate the other user's account.
- **Edge cases considered:**
  - Selection is tested independently for each account rather than relying on scenario order.
  - The password field remains absent for eligible saved-user selection.

### Scenario 3.3 — No eligible saved usernames
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** All test accounts have Keep me signed in disabled or have not opted in. Product behavior for the zero-eligible-user state has been clarified.
- **Steps:**
  1. Refresh the application URL after clearing any prior eligible saved-user state — expected: the UI follows the approved zero-eligible-user contract.
- **Assertions:**
  - The result matches the documented empty-state contract (for example, normal login or an explicit empty selection state); do not assume which UI is intended.
- **Edge cases considered:**
  - No stale or disabled username is offered.

### Scenario 4.1 — Manual sign-out and passwordless return
- **Priority:** P0
- **Tags:** @smoke, @critical
- **Preconditions:** The primary user is eligible, opted in on the login screen, and authenticated on Home.
- **Steps:**
  1. Open the profile menu in the top-right corner and select **Sign Out** — expected: the authenticated Home page is left.
  2. Verify the **Select Username to Continue** dialog appears — expected: the previously eligible primary username is listed.
  3. Select the primary username — expected: the Home page is displayed without a password prompt.
- **Assertions:**
  - Sign-out returns the user to the saved-username selection flow.
  - Selecting the same eligible username restores the correct account without requesting its password.
- **Edge cases considered:**
  - The dialog appears after manual sign-out as well as after refresh.
  - The profile menu is closed and the account is signed out before selection.

### Scenario 4.2 — Login with another user after refresh
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** A primary user is eligible and saved. A second user's distinct credentials are available for normal authentication.
- **Steps:**
  1. Sign in as the primary user with Keep me signed in selected, then refresh — expected: the username selection dialog appears.
  2. Select **Login with another user** — expected: the normal login page is displayed.
  3. Select `posttestbed`, enter the second username and password, and complete sign-in — expected: Home is displayed for the second account.
- **Assertions:**
  - The normal login page allows entry of different credentials.
  - The authenticated identity is the second user, not the previously saved primary user.
- **Edge cases considered:**
  - The second username is not already selected from the saved-user dialog.
  - No primary-user password is requested or reused for the second account.

### Scenario 4.3 — Login with another user after manual sign-out
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user is eligible, saved, and authenticated. A second user's distinct credentials are available.
- **Steps:**
  1. Sign out from the profile menu — expected: the username selection dialog appears.
  2. Select **Login with another user** — expected: the normal login page is displayed.
  3. Enter the second user's credentials and complete sign-in — expected: Home is displayed for the second account.
- **Assertions:**
  - The alternate-user route works after manual sign-out, not only after refresh.
  - The resulting Home page belongs to the second user.
- **Edge cases considered:**
  - The saved primary entry remains separate from the newly authenticated account.

### Scenario 5.1 — Change account setting from enabled to disabled
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user has a saved eligible entry. Product behavior for an existing saved entry after the account setting is disabled has been clarified.
- **Steps:**
  1. In Configuration Studio, disable the setting for the primary user and submit the change — expected: the setting is saved as disabled.
  2. Start a fresh refresh/sign-out selection flow — expected: behavior matches the documented policy for previously saved entries after configuration changes.
- **Assertions:**
  - The account-level setting is disabled in Configuration Studio.
  - The user's availability in the selection dialog matches the approved policy; do not assume whether existing client state is removed immediately or on the next authentication.
- **Edge cases considered:**
  - Previously stored browser state does not silently bypass the documented disabled-account policy.

### Scenario 5.2 — Change account setting from disabled to enabled
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** The primary user is disabled for Keep me signed in. Product behavior specifying when the change takes effect has been clarified.
- **Steps:**
  1. Enable the account-level setting in Configuration Studio and submit — expected: the setting is saved as enabled.
  2. Complete a normal login and select the login-screen opt-in if required by the approved contract — expected: normal authentication succeeds.
  3. Refresh or sign out — expected: the user's selection availability matches the documented activation policy.
- **Assertions:**
  - The account-level setting persists as enabled.
  - The username appears passwordlessly only when the documented eligibility and opt-in conditions are met.
- **Edge cases considered:**
  - Enabling the account setting does not imply immediate eligibility if a new login or opt-in is required.

## Not covered (and why)

- The supplied screenshot confirms the User Configuration setting, but the live User Listing search/pagination and saved-username dialog locators still require verification.
- The interaction contract between the Configuration Studio setting and the login-screen checkbox is unspecified for the unchecked case.
- The zero-eligible-user UI and the cleanup policy for entries after an account is disabled are unspecified.
- Username ordering, expiry/retention duration, cross-device persistence, and behavior after clearing browser storage are not described and should not be asserted until specified.
