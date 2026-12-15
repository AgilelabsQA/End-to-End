# AxSignin API Test Plan

**Target** `POST https://agileqa.agilecloud.biz/ARM_SIte/AxAuth/api/v1/Signin`  
**Date** 2026-12-15  
**Test file** `tests/api/auth/ax-signin.spec.ts`

## Scope

Verify that valid credentials authenticate against AxSignin and make the verified Token and ARMSession ID available to later API tests through an in-memory fixture. Negative authentication, refresh, logout, and downstream APIs are outside Phase 1.

## Preconditions

- Use the specified HTTPS QA endpoint and the approved API account for `kauveryorcl`.
- Supply `AX_SIGNIN_USERNAME` and `AX_SIGNIN_PASSWORD` through the existing environment loading mechanism. Use the exact password representation supplied for this API. The optional `AX_SIGNIN_SESSION_ID` overrides the supplied default.
- Use one worker and disable retries for this scenario, including retries on the request itself. Avoid concurrent sign-ins with the same account.
- Confirm that the approved account can tolerate `ClearPreviousSession: true`. The sign-in can replace an existing session.

## Coverage

| Scenario | Priority | Type | Automation status |
|---|---|---|---|
| 1.1 / API_AUTH_001 | P0 | Positive authentication | Passed on 2026-12-15 with one worker and zero retries. |

## Scenario 1.1 — Authenticate and expose the API session

1. Load QA configuration and validate required environment variables before opening the request context. Create a dedicated Playwright `APIRequestContext` with request tracing disabled and a bounded timeout.
2. Send one JSON POST with the supplied request keys and casing. Use `appname` `kauveryorcl`, configured `UserName` and `password`, `Language` `English`, `Seed` `12345`, and the configured `SessionId` with `34525352` as the supplied default. Set `Globalvars`, `ClearPreviousSession`, and payload `trace` to `true`. Reject redirects so the request credentials stay at the approved endpoint.
3. Assert HTTP `200`, parse the response as JSON, and require `result` to be an object with `result.success === true`.
4. Require `result.token` and `result.ARMSessionId` to be non-empty strings. Expose them through the reusable authenticated fixture after all validations pass.
5. Assert that the fixture provides both validated values without logging or attaching them. Keep them in memory for the fixture lifetime and dispose of the dedicated request context. Worker-scoped reuse can serve later tests in the same worker without another sign-in.

## Response evidence

The request contract comes from the task brief. The initial discovery request returned HTTP `200` with JSON. The partial structure below shows the observed names, types, and success value. String contents are placeholders.

```json
{
  "result": {
    "success": true,
    "message": "<redacted string>",
    "token": "<redacted string>",
    "ARMSessionId": "<redacted string>"
  }
}
```

The first discovery run stopped intentionally after collecting safe response metadata. The final verification run passed in 2.4 seconds. It verified HTTP 200, the exact success predicate, extraction of both nonblank strings, and fixture delivery. Keep response bodies, credentials, headers, tokens, session IDs, and error text containing response data out of logs, reports, and traces.

## Session side effects and failures

AxSignin may issue or replace a session and invalidate a previous session for the same account. No Tstruct records are involved. After an ambiguous transport failure or response, inspect the available evidence and establish session impact before considering another sign-in. Missing API credentials block execution.

## Framework reuse

Import `test` and `expect` from `src/fixtures/api-fixtures.ts` and request `axAuthSession` in authenticated API tests. Its read-only `token` and `armSessionId` are available within the same worker. They expire from local memory when that worker exits. Server-side expiry is unverified. With API credentials configured, a full suite run also includes this sign-in and can replace an existing session.
