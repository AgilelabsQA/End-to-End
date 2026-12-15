# Test Plan: Login Coverage Gaps

**Target:** https://agileqa.agilecloud.biz/qaaxpert11.4base/aspx/signin.aspx
**Seed:** tests/seed.spec.ts
**Date:** 2026-11-30

## Overview

The scenarios below cover authentication gaps not represented by the current login tests, including input boundaries, recovery, security, session lifecycle, accessibility, browser coverage, and API authorization. They map to common OWASP ASVS authentication, session-management, and access-control practices; expected policy-dependent values must come from an approved product or security contract, not be inferred from the current UI.

## Preconditions

- Run only against the approved QA environment, never production.
- Use isolated browser contexts and dedicated, disposable QA accounts. Do not use a personal or shared administrator account for lockout tests.
- Keep credentials in the existing environment configuration and out of test names, logs, screenshots, and reports.
- Obtain the approved username/password length and character rules, normalization behavior, throttling or lockout threshold, session timeout, cookie policy, and API contract before asserting policy-specific values.
- Use a non-deliverable address under `.invalid` for recovery-flow tests; do not send mail to real users.
- Tests that confirm or decline previous-session prompts must use dedicated accounts because confirming can terminate another active session.

## Scenarios

### Scenario 2.1 — Project search with no matching project
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** A fresh login page with the project selector available.
- **Steps:**
  1. Clear the selected project, search for a synthetic name that is not an available project, and inspect the results — expected: no matching project is offered.
  2. Attempt to continue without selecting a result — expected: the form remains unauthenticated and reports the observed missing/invalid-project validation.
- **Assertions:**
  - No project option matching the synthetic query can be selected.
  - The application does not proceed to the username/password authentication step or authenticated page.
- **Edge cases considered:** Empty search; query differing only by case; clearing the query after a no-match result.

### Scenario 2.2 — Whitespace-only credentials
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** A fresh login page with a valid project selected.
- **Steps:**
  1. Enter only whitespace in Username and continue — expected: username is rejected as blank.
  2. Enter the configured username, continue, enter only whitespace in Password, and submit — expected: password is rejected as blank.
- **Assertions:**
  - Whitespace-only values do not advance authentication or reach the authenticated page.
  - The same required-field validation used for an empty value is presented.
- **Edge cases considered:** Spaces, tabs, leading/trailing whitespace around otherwise valid input; do not assume trimming behavior without the application contract.

### Scenario 2.3 — Credential length and character boundaries
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Approved minimum/maximum lengths and allowed character sets are available; use dedicated QA identities.
- **Steps:**
  1. Submit usernames and passwords at the documented minimum and maximum lengths — expected: values within the documented bounds are handled according to the authentication contract.
  2. Submit values one character below the minimum and one above the maximum — expected: invalid values are rejected without truncation or unintended authentication.
  3. Exercise documented Unicode and punctuation cases — expected: accepted characters are preserved and rejected characters receive validation.
- **Assertions:**
  - Input acceptance/rejection matches the published bounds and character policy.
  - No value is silently truncated into a different credential.
- **Edge cases considered:** Very long pasted values, non-ASCII characters, combining characters, and maximum-length values with leading/trailing spaces.

### Scenario 2.4 — Username case and normalization policy
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** The product owner has specified whether usernames are case-sensitive and whether surrounding whitespace is normalized.
- **Steps:**
  1. Authenticate with the configured username using the documented case/whitespace variants — expected: each variant follows the declared normalization policy.
- **Assertions:**
  - Case and whitespace handling is consistent across the username step and final authentication response.
  - Normalization does not change or disclose the supplied password.
- **Edge cases considered:** Mixed case; leading/trailing spaces; visually similar Unicode characters.

### Scenario 3.1 — Authentication errors do not disclose account validity
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** A known QA username and a synthetic unknown username are available.
- **Steps:**
  1. Submit the unknown username and record the user-visible response and authentication state — expected: generic rejection.
  2. Submit the known username with an incorrect password and record the same observations — expected: externally indistinguishable rejection.
- **Assertions:**
  - Error copy and response shape do not reveal whether the username exists.
  - Neither attempt creates an authenticated session or exposes protected content.
- **Edge cases considered:** Compare message text, status/redirect behavior, and whether the password step is exposed; avoid brittle response-time thresholds.

### Scenario 3.2 — Bounded failed-attempt throttling or lockout
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** Approved throttling/lockout policy and threshold are documented; use a disposable account and a bounded number of attempts.
- **Steps:**
  1. Submit incorrect passwords up to the documented threshold — expected: the configured delay, throttling, or lockout behavior is applied.
  2. Attempt another login during the protected interval and after the documented recovery interval — expected: behavior matches the policy and a valid account is not silently left locked.
- **Assertions:**
  - The observed rate limit/lockout matches the approved threshold and recovery policy.
  - Responses do not disclose account existence or internal authentication details.
- **Edge cases considered:** Repeated attempts from the same browser context; reset/expiry of the counter; ensure this test cannot lock a shared or privileged account.

### Scenario 3.3 — Password secrecy and secure transport
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** A dedicated QA account; browser network and storage inspection available without recording secret values.
- **Steps:**
  1. Inspect the password control before and after entry — expected: it is a password input and the entered value is not rendered as readable page text.
  2. Submit credentials and inspect navigation, URL, browser storage, console, and captured test artifacts — expected: the password is not present in the URL, client-side persistent storage, console output, or report artifacts.
  3. Observe the authentication request — expected: credentials are sent only over HTTPS and are not included in the request URL.
- **Assertions:**
  - No plaintext password is exposed in rendered UI, URL, console, local/session storage, screenshots, or reports.
  - Authentication traffic uses HTTPS; do not print or persist request bodies or credential values during inspection.
- **Edge cases considered:** Failed login; page reload; browser back navigation; retry trace and failure screenshot generation.

### Scenario 3.4 — Password-recovery flow and account privacy
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** The observed “Forgot password?” entry point is available; use a non-deliverable `.invalid` address.
- **Steps:**
  1. Open the recovery flow and submit the non-deliverable address — expected: the flow provides its documented generic confirmation without sending external mail.
  2. Compare the response with the response for an unrecognized address, if the flow accepts both — expected: account existence is not disclosed.
- **Assertions:**
  - Recovery navigation and validation are usable without an authenticated session.
  - Responses do not confirm whether an account/email is registered.
- **Edge cases considered:** Empty input; malformed address; repeated recovery submission; return to sign-in without retaining sensitive data.

### Scenario 4.1 — Decline previous-session replacement
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** A dedicated QA account has an active session in browser context A; context B begins a fresh sign-in.
- **Steps:**
  1. Start sign-in in context B until the observed previous-session confirmation appears, then choose No — expected: the existing session is not replaced.
- **Assertions:**
  - Context B remains unauthenticated on the sign-in flow.
  - Context A remains authenticated and usable.
- **Edge cases considered:** Reload context B after declining; repeated prompt; avoid closing or invalidating context A.

### Scenario 4.2 — Confirm previous-session replacement
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** A dedicated QA account has an active session in context A; valid credentials are available in context B.
- **Steps:**
  1. Sign in through context B and choose Yes when the previous-session confirmation appears — expected: context B reaches the authenticated application.
  2. Reuse context A’s existing authenticated page/session — expected: the previous session is rejected or redirected according to the application’s session policy.
- **Assertions:**
  - The new session is authenticated and the prior session’s authorization is revoked if replacement is the stated behavior.
  - The confirmation is not accepted automatically without an explicit user/test action.
- **Edge cases considered:** Stale context A tab; refresh after replacement; sign-in attempt cancelled before confirmation.

### Scenario 4.3 — Logout revokes access across tabs and history
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** A dedicated QA account is authenticated in two tabs in the same context.
- **Steps:**
  1. Sign out using the application’s visible sign-out control in one tab — expected: that tab returns to the unauthenticated state.
  2. Refresh the second tab and navigate back to a previously authenticated route — expected: protected content is not restored from cache and the session is rejected.
- **Assertions:**
  - The server-side session is no longer authorized in either tab after logout.
  - Back/forward navigation does not reveal protected content after logout.
- **Edge cases considered:** Direct navigation to a protected URL; reload; a second tab left open during logout.

### Scenario 4.4 — Idle session expiry
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** The approved idle-session timeout and post-expiry behavior are documented; use a dedicated QA account.
- **Steps:**
  1. Authenticate and leave the session idle for the configured interval — expected: the session expires according to policy.
  2. Attempt a protected action or reload after expiry — expected: the app requires authentication and does not expose protected content.
- **Assertions:**
  - Session expiry occurs at the documented boundary, with the expected re-authentication behavior.
  - Expired session credentials are not accepted by subsequent protected requests.
- **Edge cases considered:** Activity immediately before expiry; expiry in one tab while another is open; expiry during a pending request.

### Scenario 4.5 — Session identifier rotation and cookie attributes
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** A dedicated QA account and an approved cookie/session policy; record only cookie metadata, never token values.
- **Steps:**
  1. Record session-cookie metadata before authentication and after successful authentication — expected: the authenticated session identifier is newly issued or rotated.
  2. Inspect authenticated session-cookie attributes — expected: attributes match the approved Secure, HttpOnly, and SameSite policy.
- **Assertions:**
  - Authentication does not preserve a pre-authentication session identifier where rotation is required.
  - Session-cookie values are not written to logs, reports, or test output.
- **Edge cases considered:** Failed login must not create an authenticated session; cookie behavior across HTTPS and browser reload.

### Scenario 5.1 — Keyboard and assistive-technology login access
- **Priority:** P1
- **Tags:** @regression
- **Preconditions:** Fresh login page; keyboard-only navigation available.
- **Steps:**
  1. Navigate the project selector, username, Next, password, and Sign In controls using only the keyboard — expected: every control is reachable and operable in logical order.
  2. Trigger required-field and credential errors — expected: focus and error announcements make the failure actionable without relying on color alone.
- **Assertions:**
  - Controls expose meaningful accessible names, visible focus, and appropriate input semantics.
  - Validation messages are programmatically associated or announced, and focus is not trapped or lost.
- **Edge cases considered:** Escape from the project list; Enter/Space activation; error dismissal and focus restoration; zoomed layout.

### Scenario 6.1 — Login smoke coverage in Firefox and WebKit
- **Priority:** P2
- **Tags:** @regression
- **Preconditions:** Firefox and WebKit browser projects are configured and their Playwright browsers are installed.
- **Steps:**
  1. Run the existing successful-login and rejection flows in Firefox and WebKit — expected: each browser follows the same documented authentication and validation behavior.
- **Assertions:**
  - The authenticated route, project selection, error feedback, and session prompt behave consistently across browser engines.
- **Edge cases considered:** Custom combobox keyboard behavior; navigation timing; cookie/session handling differences.

### Scenario 7.1 — Protected API authorization lifecycle
- **Priority:** P1
- **Tags:** @critical
- **Preconditions:** Identify the protected API endpoint from approved application network traffic or API documentation; do not guess endpoint paths or use production services.
- **Steps:**
  1. Request the protected resource without an authenticated session — expected: the documented unauthenticated response (for example, 401/403) and no protected data.
  2. Request it with a valid authenticated session — expected: only authorized data is returned.
  3. Log out or expire the session, then repeat the request — expected: access is denied and no protected data is returned.
- **Assertions:**
  - Authorization is enforced server-side for unauthenticated, authenticated, and revoked/expired sessions.
  - Responses do not expose credentials, session tokens, or protected data when access is denied.
- **Edge cases considered:** Missing, invalid, expired, and revoked session credentials; do not log token values or response secrets.

## Not covered (and why)

- Exact credential length/character limits, lockout thresholds, session timeout, cookie requirements, and API routes are not defined in repository documentation; obtain approved product/security criteria before fixing expected values.
- No MFA requirement or MFA flow is documented or observed, so MFA scenarios are not invented here.
