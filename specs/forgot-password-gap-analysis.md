# Test Plan: Forgot Password and Password Reset

**Target:** https://agileqa.agilecloud.biz/qaaxpert11.4base/aspx/signin.aspx  
**Seed:** tests/seed.spec.ts  
**Date:** 2026-11-30

## Overview

This plan covers password recovery, reset-password, OTP verification, password policy enforcement, security, and session behavior. The recovery entry point and recovery form were observed, but the complete reset and OTP journey could not be completed safely with the available shared administrator account: the live recovery response stated “Cannot change admin password.” Configuration Studio password policies, reset-email delivery, and OTP behavior also remain unverified. Accordingly, all rules that require configuration or a disposable account are explicit preconditions and must not be inferred.

### Observed Application Behavior

- The login flow exposes “Forgot password?” after the username step and opens `ForgotPassword.aspx`.
- The recovery page visibly contains “User Name,” “Email,” and a “Send Password” button.
- The recovery form contains required username and email inputs, but the email inputs have no accessible names; field-level email tests require accessible labels or approved stable test IDs.
- Submitting the recovery form for the shared administrator account returned “Cannot change admin password.” No reset email was requested or retrieved.
- The authenticated landing page previously exposed Configuration Studio, but Password Policy Settings were not reached in this inspection. Policy values below are therefore unverified.
- Outlook access, a dedicated resettable QA user, and an isolated mailbox were not available for this plan run.

### Password Policy Settings

**Navigation to verify:** Configuration Studio > Application Properties > Password Policy Settings.

| Policy | Observed value |
|---|---|
| Minimum password length | Not verified |
| Maximum password length | Not verified |
| Alphanumeric requirement | Not verified |
| Required capital characters | Not verified |
| Required lowercase characters | Not verified |
| Required numeric characters | Not verified |
| Required special characters | Not verified |
| Previous password restrictions | Not verified |
| Password expiry settings | Not verified |
| Account lockout settings | Not verified |
| OTP settings | Not verified |

Read and record the saved/enabled state of each setting before executing policy scenarios. Do not change or save configuration as part of this plan.

## Preconditions

- Run only against the approved QA environment, never production.
- Obtain a dedicated, disposable, non-administrator account authorized for password reset, OTP, lockout, and session tests. Do not use a shared administrator account.
- Obtain an isolated test mailbox for that account and authorized Outlook access, or an approved test-mail service/API. Do not retrieve another user's mail.
- Confirm that the test mailbox cannot deliver reset messages to real users.
- Read the active password, password-history, expiry, lockout, and OTP policies from Configuration Studio before deciding boundary values or expected outcomes.
- Ensure the account can be restored or recreated after the full reset flow; record its initial credential state securely outside test reports.
- Keep reset passwords, new passwords, OTPs, cookies, and email contents out of logs, traces, screenshots, test names, and reports.
- For invalid-OTP, expired-OTP, reuse, and repeated-request cases, obtain supported test hooks or disposable accounts so tests cannot disrupt a real user's access.
- Do not save new application password-policy settings during test execution.

## Scenarios

### Scenario 1.1 — Open the recovery form from sign-in
- **Priority:** P1
- **Tags:** @smoke, @regression
- **Preconditions:** Fresh unauthenticated browser context; valid project selected; username step completed.
- **Steps:**
  1. Select “Forgot password?” — expected: navigation to the recovery page.
  2. Inspect the recovery form — expected: username/email inputs and “Send Password” action are available.
- **Expected Results:** Recovery is reachable without an authenticated session and provides a way to return to sign-in.
- **Assertions:**
  - URL resolves to the observed `ForgotPassword.aspx` route.
  - “Send Password” and recovery field labels are visible.
- **Edge cases considered:**
  - Open recovery after a failed username attempt.
  - Use browser Back to return to the password step.
  - Verify recovery does not retain a previously entered password.

### Scenario 1.2 — Required recovery fields
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Dedicated resettable QA account; recovery inputs have unique accessible locators; no reset submission is made to a shared administrator account.
- **Steps:**
  1. Submit with username and email empty — expected: required-field validation.
  2. Submit with only username empty — expected: username validation.
  3. Submit with only email empty — expected: email validation.
- **Expected Results:** Required fields are identified without sending a reset email.
- **Assertions:**
  - Each missing value has an actionable validation message.
  - The form remains unauthenticated and no reset message is generated.
- **Edge cases considered:**
  - Whitespace-only values.
  - Leading/trailing whitespace.
  - Verify focus moves to or is announced with the first invalid field.

### Scenario 1.3 — Valid recovery request and generic account response
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Dedicated resettable account and isolated non-deliverable test mailbox; approved expected response copy and mail-delivery observation path.
- **Steps:**
  1. Submit the registered username and associated test email — expected: generic request acknowledgement.
  2. Check only the authorized test mailbox — expected: one reset message, if email delivery is part of the configured flow.
  3. Repeat with an unknown username/email pair — expected: externally indistinguishable acknowledgement.
- **Expected Results:** Recovery does not disclose whether an account exists; any message is delivered only to the isolated mailbox.
- **Assertions:**
  - Registered and unregistered account responses do not reveal account existence.
  - The reset link or temporary credential is issued only according to the observed product flow.
  - No reset secret appears in the browser URL, console, or test report.
- **Edge cases considered:**
  - Registered username with mismatched email.
  - Unknown username with a syntactically valid `.invalid` address.
  - Delayed or duplicate email delivery.

### Scenario 1.4 — Invalid and malformed recovery email
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** Dedicated test account; recovery email control has an accessible locator; approved validation behavior is available.
- **Steps:**
  1. Submit malformed email strings — expected: client or server validation rejects them.
  2. Submit a validly formatted but unregistered `.invalid` address — expected: generic response with no real delivery.
- **Expected Results:** Invalid input is rejected or handled generically without revealing account registration.
- **Assertions:**
  - Email syntax feedback is actionable.
  - No message is sent to a deliverable address.
- **Edge cases considered:**
  - Missing `@`, missing domain, multiple `@` characters.
  - Plus-addressing, uppercase domain, internationalized characters, and maximum supported length.

### Scenario 1.5 — Repeated recovery requests
- **Priority:** P2
- **Tags:** @regression, @critical
- **Preconditions:** Approved request-throttling policy and dedicated account/mailbox.
- **Steps:**
  1. Submit a bounded number of recovery requests within the documented interval — expected: policy-defined acknowledgement, throttling, or challenge.
  2. Check the test mailbox — expected: message volume follows the policy and no unintended repeated resets occur.
- **Expected Results:** Repeated requests do not create an unbounded email flood or invalidate credentials unexpectedly.
- **Assertions:**
  - Throttling matches the approved threshold.
  - Requests do not reveal account existence.
- **Edge cases considered:**
  - Requests from a second browser context.
  - Requests immediately before and after the throttle window.

### Scenario 1.6 — Recovery email is delayed or not received
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Dedicated resettable account, isolated mailbox, documented email-delivery service-level window, and approved resend behavior.
- **Steps:**
  1. Submit one valid recovery request — expected: generic acknowledgement.
  2. Check the isolated mailbox within the documented delivery window — expected: one valid reset message is received.
  3. If no email arrives by the documented deadline, follow the product's recovery guidance and retry only as allowed by resend policy — expected: no account access is granted without a valid reset credential.
- **Expected Results:** Email delivery failure is actionable and does not create an account-enumeration or security bypass.
- **Assertions:**
  - Delivery succeeds within the documented service-level window or an appropriate failure/retry path is presented.
  - A missing email never authenticates the user or changes the account.
- **Edge cases considered:**
  - Delayed delivery, spam/quarantine folder, bounce, and transient mail-service outage.
  - A delayed first message arriving after a retry.

### Scenario 2.1 — Complete recovery, password reset, and OTP flow
- **Priority:** P0
- **Tags:** @smoke, @critical
- **Preconditions:** Dedicated resettable QA account; isolated Outlook test mailbox; approved reset and OTP expiry rules; ability to restore the initial account state. The observed recovery page requires both User Name and Email and exposes “Send Password”; no recovery-page “Next” control was observed.
- **Steps:**
  1. Click “Forgot password?” from the unauthenticated sign-in flow — expected: `ForgotPassword.aspx` opens.
  2. Enter the dedicated account's username — expected: the username is accepted as input.
  3. Enter the email address associated with the dedicated account — expected: the email is accepted as input.
  4. Click “Send Password” — expected: the configured recovery request is submitted.
  5. Check the recovery response and the isolated mailbox — expected: a generic response is displayed and the reset email is generated only for the test account.
  6. Retrieve the current reset credential from the authorized Outlook test mailbox — expected: the message belongs to the test account and is within its configured validity period.
  7. Return to the sign-in page — expected: project and username controls are available.
  8. Select the configured project and enter the dedicated account's username — expected: the password step is reached.
  9. Click “Next” — expected: the password input is shown.
  10. Enter the reset credential and submit “Sign In” — expected: the Reset Password page appears.
  11. Enter the reset credential in Existing Password — expected: the current reset credential is accepted.
  12. Enter a new password meeting every active policy — expected: the new password is accepted for validation.
  13. Enter the same value in Confirm Password — expected: confirmation matches.
  14. Validate the candidate against the policy values read from Configuration Studio — expected: all enabled length and character-class rules are met.
  15. Click “Next” — expected: the password-change request proceeds.
  16. Check the isolated mailbox for an OTP if OTP is enabled — expected: one current verification message is generated.
  17. Retrieve the current OTP from Outlook — expected: the message is for the dedicated account and the code is within its validity period.
  18. Enter the OTP and click “Save” or “Submit” — expected: verification succeeds and the password change completes.
  19. Verify navigation to the Login page — expected: the account is no longer on the reset/OTP form.
  20. Sign in with the newly changed password — expected: the authenticated landing page appears.
- **Expected Results:** The entire recovery-to-password-change journey succeeds once, and the new credential works.
- **Assertions:**
  - Reset page is shown only after a valid reset credential.
  - OTP is required only when enabled by the observed configuration.
  - Successful save returns to login and the new password authenticates.
  - The old password is rejected only if that is the configured product behavior.
- **Edge cases considered:**
  - Reset email delayed or absent.
  - Reset credential expires between retrieval and use.
  - Browser Back or refresh during reset and OTP steps.
  - OTP delivery delayed until after its expiry.
  - The recovery page's observed User Name/Email/“Send Password” form differs from the user-described “Send Password” then username/“Next” sequence; confirm the intended product flow before generation.

### Scenario 2.2 — Invalid, expired, and reused reset credentials
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Dedicated disposable account; approved reset-secret lifetime and one-time-use rules.
- **Steps:**
  1. Attempt a synthetic invalid reset credential — expected: reset is denied.
  2. Attempt an expired reset credential — expected: reset is denied with recovery guidance.
  3. Reuse an already-consumed reset credential — expected: second use is denied.
- **Expected Results:** Invalid, expired, and consumed reset credentials cannot change the account password.
- **Assertions:**
  - No rejected credential reaches the authenticated application or changes the account.
  - User-facing errors do not disclose reset-token details.
- **Edge cases considered:**
  - Expiration boundary immediately before and after the configured lifetime.
  - Reuse in another browser context.

### Scenario 2.3 — Existing, new, and confirmation password fields
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Dedicated account is on Reset Password page with a valid current reset credential.
- **Steps:**
  1. Submit with all password fields empty — expected: required-field validation.
  2. Submit with Existing Password missing or incorrect — expected: existing credential validation.
  3. Enter different New Password and Confirm Password values — expected: mismatch validation.
  4. Enter matching compliant values — expected: form proceeds to the next configured step.
- **Expected Results:** Password change requires all fields and matching confirmation.
- **Assertions:**
  - Each invalid form state is rejected without changing the account.
  - Confirmation mismatch is clearly identified.
- **Edge cases considered:**
  - Whitespace-only values.
  - Confirmation differs by case or one trailing character.
  - Password manager autofill or paste into confirmation.

### Scenario 3.1 — Valid, invalid, expired, and reused OTP
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** OTP enabled in active policy; dedicated account/mailbox; documented OTP lifetime, attempt limits, and one-time-use rules.
- **Steps:**
  1. Submit an incorrect OTP — expected: verification fails and password remains unchanged.
  2. Submit an expired OTP — expected: verification fails and offers a safe way to request a new code.
  3. Submit an already-used OTP — expected: verification fails.
  4. Submit a current valid OTP — expected: verification succeeds.
- **Expected Results:** Only the current, valid, unused OTP is accepted.
- **Assertions:**
  - Invalid/expired/reused codes do not complete the password change.
  - OTP values are never echoed or logged.
  - Valid OTP completes the flow once.
- **Edge cases considered:**
  - OTP expiry boundary.
  - Leading zeroes.
  - Case sensitivity if OTP is alphanumeric.
  - Concurrent OTPs issued in two contexts.

### Scenario 3.2 — OTP attempt limit and resend behavior
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** OTP retry, lockout, resend, and cooldown policies are documented; dedicated account is available.
- **Steps:**
  1. Submit incorrect OTPs up to the configured threshold — expected: policy-defined delay, retry block, or new-code requirement.
  2. Request multiple OTPs within the documented interval — expected: cooldown and current-code behavior match policy.
  3. Use an older OTP after requesting a newer one — expected: acceptance/rejection follows the documented invalidation rule.
- **Expected Results:** OTP verification is rate-limited and resend behavior is deterministic.
- **Assertions:**
  - Attempt limits and cooldowns match active configuration.
  - Rejected attempts do not disclose whether an account exists.
- **Edge cases considered:**
  - Retry counter reset after success or expiry.
  - Resend from a second browser context.

### Scenario 4.1 — Minimum and maximum password length
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Active minimum and maximum lengths have been read from Password Policy Settings; dedicated reset account is on the password form.
- **Steps:**
  1. Submit a password one character below the minimum — expected: minimum-length validation.
  2. Submit a password exactly at minimum — expected: length rule accepts it if all other rules pass.
  3. Submit a password exactly at maximum — expected: length rule accepts it if all other rules pass.
  4. Submit a password one character above maximum — expected: maximum-length validation without silent truncation.
- **Expected Results:** Length acceptance matches the active configured boundaries.
- **Assertions:**
  - Boundary values behave as configured.
  - Values are neither silently truncated nor transformed.
- **Edge cases considered:**
  - Unicode code points and combining marks.
  - Pasted values longer than the UI field limit.
  - Leading/trailing spaces if policy defines their treatment.

### Scenario 4.2 — Required character classes
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Active alphanumeric, uppercase, lowercase, numeric, and special-character requirements have been read; dedicated account is on the password form.
- **Steps:**
  1. Submit a candidate missing each active required class, one at a time — expected: policy validation rejects each candidate.
  2. Submit a candidate satisfying every active class — expected: character-class validation passes.
- **Expected Results:** Validation matches each enabled class requirement.
- **Assertions:**
  - Error feedback identifies the unmet policy without echoing the password.
  - A compliant candidate passes the class checks.
- **Edge cases considered:**
  - Non-ASCII uppercase/lowercase.
  - Punctuation and whitespace as possible special characters.
  - A class requirement disabled in configuration.

### Scenario 4.3 — Previous-password restriction
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Password-history depth and comparison rules are documented; account has known disposable password history.
- **Steps:**
  1. Attempt to reuse the current password — expected: rejection if prohibited.
  2. Attempt to reuse a password within the configured history depth — expected: rejection.
  3. Attempt a password outside the configured history depth — expected: behavior matches policy.
- **Expected Results:** Password history enforcement matches active settings.
- **Assertions:**
  - Prohibited reuse does not change the password.
  - Errors do not disclose stored password history.
- **Edge cases considered:**
  - Case variants and whitespace variants according to documented normalization rules.

### Scenario 4.4 — Password expiration and change flow
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** Expiry interval, warning interval, and expired-password behavior are documented; dedicated account can be safely aged or provisioned.
- **Steps:**
  1. Authenticate with a password before the expiry boundary — expected: normal login or configured warning.
  2. Authenticate at/after expiry — expected: forced reset or documented rejection.
  3. Complete password change — expected: new expiry state follows policy.
- **Expected Results:** Expiration and warning behavior follows configured dates and intervals.
- **Assertions:**
  - Expired credentials cannot access protected content before required reset.
  - Password change updates expiry state as documented.
- **Edge cases considered:**
  - Time-zone/daylight-saving boundary.
  - Expiry while another tab remains authenticated.

### Scenario 4.5 — Read active Password Policy Settings
- **Priority:** P0
- **Tags:** @critical, @regression
- **Preconditions:** Authorized read-only access to Configuration Studio; a dedicated account is not required for viewing settings; do not save or change configuration.
- **Steps:**
  1. Navigate to Configuration Studio > Application Properties > Password Policy Settings — expected: the policy settings page is displayed.
  2. Record each active/saved setting: minimum and maximum length, alphanumeric requirement, capital/lowercase/numeric/special-character requirements, previous-password restrictions, password expiry, account lockout, and OTP settings — expected: every setting and its enabled state can be read.
  3. Reopen or refresh the page without saving — expected: the values remain unchanged.
- **Expected Results:** The active policy is captured as test data for the dependent boundary and reset scenarios; no production or QA policy is modified.
- **Assertions:**
  - Every requested setting is present and its active state/value is recorded.
  - No unsaved changes are introduced.
- **Edge cases considered:**
  - Disabled or blank settings.
  - Settings that depend on another toggle.
  - Read-only user permissions and unsaved-change warnings.

### Scenario 4.6 — Password-related account lockout policy
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Lockout threshold, duration, counter-reset behavior, and unlock path have been read from Password Policy Settings; dedicated disposable account and restoration procedure are available.
- **Steps:**
  1. Submit incorrect credentials up to, but not beyond, the documented threshold — expected: rejection without premature lockout.
  2. Submit the next invalid attempt only if the policy defines a threshold boundary test — expected: lockout or throttling activates at the configured point.
  3. Attempt a valid login during the lockout interval — expected: access follows the documented lockout policy.
  4. After the configured recovery/unlock condition, attempt a valid login — expected: account access is restored.
- **Expected Results:** Failed-attempt handling and recovery match the active policy without locking shared or privileged accounts.
- **Assertions:**
  - Lockout begins and expires at the documented boundary.
  - Responses do not disclose account existence or internal authentication details.
- **Edge cases considered:**
  - Attempts from another browser context.
  - Counter reset after a successful login or elapsed interval.
  - OTP failures versus password failures if tracked separately.

### Scenario 5.1 — Recovery and reset security
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Approved QA environment, isolated account/mailbox, and network/storage inspection that redacts all secrets.
- **Steps:**
  1. Inspect recovery and reset URLs before and after submission — expected: no password, OTP, or reset token appears in URL or browser history.
  2. Inspect transport and browser storage metadata — expected: secrets are sent only over HTTPS, are not persisted in local storage, and are not written to console or reports.
  3. Inspect failure screenshots/traces under a controlled synthetic failure — expected: no secret values are exposed.
- **Expected Results:** Recovery secrets remain confidential throughout the flow.
- **Assertions:**
  - No reset password, new password, OTP, or token is present in URL, console, storage, or report artifacts.
  - Sensitive transport uses HTTPS and secrets are not sent in query strings.
- **Edge cases considered:**
  - Browser Back/forward.
  - Page refresh during reset or OTP.
  - Failed and retried tests.

### Scenario 5.2 — Recovery responses resist account enumeration
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Known disposable account and synthetic unknown account; approved response expectations.
- **Steps:**
  1. Request recovery for the known account — expected: generic acknowledgement.
  2. Request recovery for the unknown account — expected: externally indistinguishable acknowledgement.
- **Expected Results:** UI copy and observable response do not reveal whether the account exists.
- **Assertions:**
  - Response text and navigation do not disclose account registration.
  - Avoid brittle fixed response-time thresholds; compare only for gross, repeatable leaks under approved test conditions.
- **Edge cases considered:**
  - Mismatched username/email pair.
  - Rate-limited response.

### Scenario 6.1 — Keyboard and assistive-technology recovery
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Recovery form is available and field controls expose accessible names.
- **Steps:**
  1. Navigate from sign-in to recovery using keyboard only — expected: entry point is focusable and operable.
  2. Tab through username, email, and Send Password — expected: logical focus order and visible focus.
  3. Trigger required and format errors — expected: errors are announced and associated with their fields.
- **Expected Results:** Recovery and reset forms can be operated with keyboard and assistive technology.
- **Assertions:**
  - Every input and action has a meaningful accessible name.
  - Validation is programmatically associated or announced, and focus remains usable.
- **Edge cases considered:**
  - Escape and browser Back.
  - Zoom and reflow.
  - Recovery email inputs currently lack accessible names; resolve this before locator-based field assertions.

### Scenario 7.1 — Session behavior after password reset
- **Priority:** P1
- **Tags:** @critical, @regression
- **Preconditions:** Dedicated QA account; documented session-revocation policy; at least two isolated authenticated browser contexts.
- **Steps:**
  1. Authenticate in context A and change the password through context B — expected: password update succeeds.
  2. Attempt a protected action in context A — expected: session handling matches the documented policy.
  3. Attempt login with the old and new passwords — expected: old/new credential behavior matches the product contract.
- **Expected Results:** Password changes enforce the configured session and credential lifecycle.
- **Assertions:**
  - Revoked sessions cannot access protected resources if revocation is required.
  - New password is accepted and old password is rejected if the policy specifies immediate rotation.
- **Edge cases considered:**
  - Multiple tabs.
  - Password reset while a session is idle.
  - Browser Back after session revocation.

## Not covered (and why)

- Active password, history, expiry, lockout, and OTP values could not be read from Configuration Studio during this inspection; policy assertions and numeric boundaries must remain unfilled until an authorized read-only review is completed.
- The full reset-email/OTP journey was not submitted because the only available account is a shared administrator account and the observed recovery response explicitly disallowed changing its password.
- Outlook retrieval was not attempted because no isolated mailbox or authorized mailbox access was available.
- The recovery email fields have no accessible names, preventing reliable user-facing field locators; add accessible labels or approved stable test IDs before field-level automation.
- Do not execute lockout, prior-password, multiple-OTP, or session-revocation scenarios until a disposable account and recovery procedure are approved.
