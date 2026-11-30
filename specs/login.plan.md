# Login Test Plan

## Application Overview

Test the QA Axpert sign-in flow using its observed searchable project selector, staged username/password screens, and actual validation messages. The authenticated destination could not be observed because the supplied positive credentials returned a generic processing error.

## Test Scenarios

### 1. Login

**Seed:** `tests/seed.spec.ts`

#### 1.1. successful login @smoke

**File:** `tests/login/login.spec.ts`

**Steps:**
  1. Navigate to the login page; select posttestbed; enter configured username and continue.
    - expect: The Password field is visible.
  2. Enter configured password and submit.
    - expect: The authenticated page is shown; the URL is no longer signin.aspx and the Username field is hidden.

#### 1.2. invalid username @regression

**File:** `tests/login/login.spec.ts`

**Steps:**
  1. Select posttestbed, enter an intentionally invalid username, then continue.
    - expect: The exact message Invalid User Name. is visible.

#### 1.3. invalid password @regression

**File:** `tests/login/login.spec.ts`

**Steps:**
  1. Select posttestbed, enter configured username and continue; enter an invalid password and submit.
    - expect: The exact message Invalid username or password is visible.

#### 1.4. mandatory fields @regression

**File:** `tests/login/login.spec.ts`

**Steps:**
  1. Clear the selected project and continue.
    - expect: The exact message Please select a valid project name. is visible.
  2. Select posttestbed and continue without a username.
    - expect: The exact message Please enter your username. is visible.
  3. Enter configured username and continue; submit password step without entering a password.
    - expect: The exact message Please enter your password. is visible.
