# Playwright QA Framework

Playwright Test + TypeScript framework for login automation against the Axpert QA application. Tests use a Page Object Model, isolated browser contexts, Chromium, and Playwright's HTML reporter.

## Setup

1. Install Node.js 20 or later.
2. Install project dependencies with `npm install`.
3. Install Chromium with `npx playwright install chromium`.
4. Copy `.env.example` to `.env` and set `BASE_URL`, `TEST_PROJECT`, `TEST_USERNAME`, and `TEST_PASSWORD`.

The `.env` file is ignored by Git. Keep credentials in environment variables or your local `.env`; do not put them in test data, titles, or documentation. CI runs headless when `CI` is set and should receive credentials through repository secrets.

## Run

```powershell
npm run test:login
npm run test:login:headed
npm run test:tstruct
npm run test:tstruct:headed
npm run report
npm run typecheck
```

Local test runs are headed by default. Set `HEADLESS=true` to run locally without a visible browser. Screenshots are saved on failure, and traces are recorded on the first retry. Reports and test artifacts are written to `playwright-report/` and `test-results/`; both directories are Git-ignored.

## Login coverage

- Successful login to the authenticated application page.
- Invalid username and invalid password rejection.
- Required project, username, and password checks.

Validation text is asserted against messages observed in the application:

- `Invalid User Name.`
- `Invalid username or password`
- `Please select a valid project name.`
- `Please enter your username.`
- `Please enter your password.`

The project selector is a custom accessible combobox, not a native `<select>`. The authenticated landing page is `mainnew.aspx` and exposes the `Admin Setup` navigation item.

If the application detects an existing session for the account, the positive
and invalid-password flows confirm the observed prompt to sign out that prior
session. This may invalidate another active session for the same account.

## Structure

- `config/test-data.ts` — environment-backed login data and non-sensitive invalid-input data.
- `src/pages/` — page objects and observed UI locators.
- `src/fixtures/` — reusable Playwright fixtures.
- `src/utils/` — environment validation helpers.
- `tests/login/` — login scenarios.
- `.github/agents/` — existing Planner, Generator, and Healer agent instructions.
