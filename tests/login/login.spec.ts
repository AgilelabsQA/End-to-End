import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, expect } from '../../src/fixtures/test-fixtures';
import { LoginPage, type PasswordPolicySettings } from '../../src/pages/LoginPage';
import { testData } from '../../config/test-data';

function requireResetEnv(name: 'RESET_TEST_USERNAME' | 'RESET_TEST_PASSWORD' | 'OUTLOOK_USERNAME' | 'OUTLOOK_PASSWORD'): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function accountPasswordEnvironmentName(username: string): string {
  const normalizedUsername = username.trim();
  const accountLabel = normalizedUsername.toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'ACCOUNT';
  const accountHash = createHash('sha256').update(normalizedUsername).digest('hex').slice(0, 10).toUpperCase();
  return `RESET_TEST_PASSWORD_${accountLabel}_${accountHash}`;
}

function requirePreviouslySavedAccountPassword(environmentName: string): string {
  const password = process.env[environmentName] ?? process.env.RESET_TEST_PASSWORD;
  if (!password) {
    throw new Error(
      `Missing ${environmentName} (and legacy RESET_TEST_PASSWORD); run the reset flow with a saved initial credential.`,
    );
  }
  return password;
}

async function saveAccountPassword(environmentName: string, password: string): Promise<void> {
  if (!/^RESET_TEST_PASSWORD_[A-Z0-9_]+$/.test(environmentName)) {
    throw new Error('Refusing to persist a password under an invalid environment-variable name.');
  }

  const envPath = resolve(process.cwd(), '.env');
  const contents = await readFile(envPath, 'utf8');
  const lines = contents.split(/\r?\n/);
  const matchingLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.startsWith(`${environmentName}=`));
  if (matchingLines.length > 1) {
    throw new Error(`Cannot safely persist ${environmentName}: duplicate assignments exist in .env.`);
  }

  const assignment = `${environmentName}=${JSON.stringify(password)}`;
  if (matchingLines.length === 1) {
    lines[matchingLines[0].index] = assignment;
  } else {
    lines.push(assignment);
  }

  const lineEnding = contents.includes('\r\n') ? '\r\n' : '\n';
  await writeFile(envPath, lines.join(lineEnding), 'utf8');
  const savedContents = await readFile(envPath, 'utf8');
  const savedAssignments = savedContents
    .split(/\r?\n/)
    .filter((line) => line.startsWith(`${environmentName}=`));
  if (savedAssignments.length !== 1 || savedAssignments[0] !== assignment) {
    throw new Error(`Could not verify the persisted value for ${environmentName}.`);
  }

  process.env[environmentName] = password;
}

async function saveScenarioEnvValue(name: string, value: string): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  const contents = await readFile(envPath, 'utf8');
  const assignmentPattern = new RegExp(`^${name}=.*$`, 'm');
  const assignment = `${name}=${JSON.stringify(value)}`;
  if (!assignmentPattern.test(contents)) {
    throw new Error(`${name} is missing from .env; the updated scenario credential was not saved.`);
  }

  await writeFile(envPath, contents.replace(assignmentPattern, assignment), 'utf8');
  const savedContents = await readFile(envPath, 'utf8');
  if (savedContents.match(assignmentPattern)?.[0] !== assignment) {
    throw new Error(`The updated ${name} value could not be verified in .env.`);
  }
  process.env[name] = value;
}

async function requireScenarioEnvAssignment(name: string): Promise<void> {
  const contents = await readFile(resolve(process.cwd(), '.env'), 'utf8');
  if (!new RegExp(`^${name}=`, 'm').test(contents)) {
    throw new Error(`Scenario precondition missing: add ${name} to .env so the changed credential can be persisted.`);
  }
}

function createPolicyCompliantPassword(policy: PasswordPolicySettings, variation?: number): string {
  const capitalCount = Math.max(policy.capitalCharacters, policy.alphanumericRequired ? 1 : 0);
  const numericCount = Math.max(policy.numericCharacters, policy.alphanumericRequired ? 1 : 0);
  const chooseCharacters = (alphabet: string, defaultCharacter: string, count: number): string => {
    if (variation === undefined) {
      return defaultCharacter.repeat(count);
    }
    return Array.from({ length: count }, (_, index) => alphabet[(variation + index) % alphabet.length]).join('');
  };
  const requiredCharacters =
    chooseCharacters('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'A', capitalCount)
    + chooseCharacters('abcdefghijklmnopqrstuvwxyz', 'a', policy.lowercaseCharacters)
    + chooseCharacters('0123456789', '1', numericCount)
    + chooseCharacters('!@#$%^&*_-', '!', policy.specialCharacters);

  const requiredLength = Math.max(policy.minimumLength, requiredCharacters.length);
  if (requiredLength > policy.maximumLength) {
    throw new Error('Password policy character requirements exceed the maximum password length.');
  }

  const suffixLength = policy.maximumLength - requiredCharacters.length;
  const uniqueSuffix = suffixLength > 0
    ? String(variation ?? Date.now()).padStart(suffixLength, '7').slice(-suffixLength)
    : '';
  return `${requiredCharacters}${uniqueSuffix}`.padEnd(requiredLength, 'x');
}

function createNewPolicyCompliantPassword(
  policy: PasswordPolicySettings,
  previousPassword: string,
): string {
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const candidate = createPolicyCompliantPassword(policy, Date.now() + attempt);
    if (candidate !== previousPassword) {
      return candidate;
    }
  }
  throw new Error('Could not generate a policy-compliant password different from the previously saved password.');
}

function requireScenarioEnv(name: string, purpose: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Scenario precondition missing: ${name} is required ${purpose}.`);
  }
  return value;
}

function requireScenarioInteger(name: string, purpose: string, minimum = 0): number {
  const rawValue = requireScenarioEnv(name, purpose);
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < minimum) {
    throw new Error(`Scenario precondition invalid: ${name} must be an integer >= ${minimum}.`);
  }
  return value;
}

function requireScenarioBoolean(name: string, purpose: string): boolean {
  const value = requireScenarioEnv(name, purpose).toLowerCase();
  if (value !== 'true' && value !== 'false') {
    throw new Error(`Scenario precondition invalid: ${name} must be either "true" or "false".`);
  }
  return value === 'true';
}

function requirePolicySettingValue(name: string, purpose: string): string {
  const rawValue = process.env[name];
  if (rawValue === undefined) {
    throw new Error(`Scenario precondition missing: ${name} is required ${purpose}.`);
  }
  const value = rawValue.trim();
  return value === '<blank>' ? '' : value;
}

type PasswordClass = 'capital' | 'lowercase' | 'numeric' | 'special' | 'alphanumeric';

function createPolicyPasswordAtLength(
  policy: PasswordPolicySettings,
  length: number,
  missingClass?: PasswordClass,
): string {
  const capitalCount = missingClass === 'capital' ? 0 : policy.capitalCharacters;
  const lowercaseCount = missingClass === 'lowercase' ? 0 : policy.lowercaseCharacters;
  const numericCount = missingClass === 'numeric' || missingClass === 'alphanumeric'
    ? 0
    : policy.numericCharacters;
  const specialCount = missingClass === 'special' ? 0 : policy.specialCharacters;
  let requiredCharacters =
    'A'.repeat(capitalCount)
    + 'a'.repeat(lowercaseCount)
    + '1'.repeat(numericCount)
    + '!'.repeat(specialCount);

  if (
    policy.alphanumericRequired
    && missingClass !== 'alphanumeric'
    && missingClass !== 'numeric'
  ) {
    if (!/[A-Za-z]/.test(requiredCharacters)) {
      requiredCharacters += missingClass === 'lowercase' ? 'A' : 'a';
    }
    if (!/[0-9]/.test(requiredCharacters)) {
      requiredCharacters += '1';
    }
  } else if (policy.alphanumericRequired && missingClass === 'numeric' && !/[A-Za-z]/.test(requiredCharacters)) {
    requiredCharacters += 'a';
  }

  if (requiredCharacters.length > length) {
    throw new Error(
      `The active character requirements need ${requiredCharacters.length} characters, `
      + `which cannot fit in the requested ${length}-character candidate.`,
    );
  }

  const missingClassFillers: Partial<Record<PasswordClass, string>> = {
    capital: 'a',
    lowercase: 'A',
    numeric: 'a',
    special: 'a',
    alphanumeric: 'a',
  };
  const filler = missingClass
    ? missingClassFillers[missingClass] ?? 'x'
    : policy.lowercaseCharacters > 0
      ? 'x'
      : policy.capitalCharacters > 0
        ? 'B'
        : policy.numericCharacters > 0
          ? '2'
          : policy.specialCharacters > 0
            ? '@'
            : 'x';
  return requiredCharacters + filler.repeat(length - requiredCharacters.length);
}

function meetsPasswordPolicy(password: string, policy: PasswordPolicySettings): boolean {
  return password.length >= policy.minimumLength
    && password.length <= policy.maximumLength
    && (password.match(/[A-Z]/g)?.length ?? 0) >= policy.capitalCharacters
    && (password.match(/[a-z]/g)?.length ?? 0) >= policy.lowercaseCharacters
    && (password.match(/[0-9]/g)?.length ?? 0) >= policy.numericCharacters
    && (password.match(/[^A-Za-z0-9]/g)?.length ?? 0) >= policy.specialCharacters
    && (!policy.alphanumericRequired || (/[A-Za-z]/.test(password) && /[0-9]/.test(password)));
}

async function readActivePasswordPolicy(loginPage: LoginPage): Promise<PasswordPolicySettings> {
  await test.step('Read active password policy without changing settings', async () => {
    await loginPage.navigateToLogin();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername(testData.username);
    await loginPage.clickNext();
    await loginPage.enterPassword(testData.password);
    await loginPage.clickSignin();
    await loginPage.confirmPreviousSessionSignoutIfPrompted();
    await loginPage.verifySuccessfulLogin();
    await loginPage.verifyConfigurationStudioAccess();
  });
  return loginPage.readPasswordPolicySettings();
}

async function openPasswordChangeForm(
  loginPage: LoginPage,
  username = requireResetEnv('RESET_TEST_USERNAME'),
  recoveryEmail = requireResetEnv('OUTLOOK_USERNAME'),
): Promise<string> {
  return test.step('Request the reset credential and open the password form', async () => {
    await loginPage.navigateToLogin();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername(username);
    await loginPage.clickNext();
    await loginPage.openPasswordRecoveryFromSignIn();
    await loginPage.enterRecoveryCredentials(username, recoveryEmail);
    await loginPage.sendPasswordReset();

    const resetCredential = await loginPage.retrieveOutlookText(
      'Reset Password',
      /(?:password|credential|reset).{0,40}(?:is|has been changed)\s*[:=]?\s*([A-Za-z0-9!@#$%^&*_-]{4,64})/i,
    );

    await loginPage.navigateToLogin();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername(username);
    await loginPage.clickNext();
    await loginPage.enterPassword(resetCredential);
    await loginPage.clickSignin();
    await loginPage.confirmPreviousSessionSignoutIfPrompted();
    await expect(loginPage.existingResetPasswordInput).toBeVisible({ timeout: 30_000 });
    return resetCredential;
  });
}

async function openOtpChallenge(
  loginPage: LoginPage,
  policy: PasswordPolicySettings,
  username = requireResetEnv('RESET_TEST_USERNAME'),
  recoveryEmail = requireResetEnv('OUTLOOK_USERNAME'),
): Promise<{ resetCredential: string; newPassword: string }> {
  if (!policy.otpEnabled) {
    throw new Error('Scenario precondition missing: active password policy must have OTP enabled.');
  }

  const resetCredential = await openPasswordChangeForm(loginPage, username, recoveryEmail);
  const newPassword = createPolicyCompliantPassword(policy);
  await loginPage.enterResetPasswords(resetCredential, newPassword);
  await loginPage.submitResetPassword();
  await expect(loginPage.otpInput).toBeVisible({ timeout: 30_000 });
  return { resetCredential, newPassword };
}

async function signInWith(
  loginPage: LoginPage,
  username: string,
  password: string,
): Promise<void> {
  await loginPage.navigateToLogin();
  await loginPage.selectProject(testData.projectName);
  await loginPage.enterUsername(username);
  await loginPage.clickNext();
  await loginPage.enterPassword(password);
  await loginPage.clickSignin();
  await loginPage.confirmPreviousSessionSignoutIfPrompted();
}

// Login tests enter credentials; keep Playwright artifacts from retaining page or request state.
test.use({ screenshot: 'off', trace: 'off' });

test.describe('Login', () => {
  test('successful login @smoke @critical', async ({ page, loginPage }) => {
    await test.step('Open login and choose project', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
    });

    await test.step('Continue with the valid username', async () => {
      await loginPage.enterUsername(testData.username);
      await loginPage.clickNext();
      await expect(loginPage.passwordInput).toBeVisible();
    });

    await test.step('Sign in and verify the authenticated application', async () => {
      await loginPage.enterPassword(testData.password);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await loginPage.verifySuccessfulLogin();

      await expect(page).toHaveURL(/\/mainnew\.aspx$/);
      await expect(loginPage.authenticatedLandingMarker).toBeVisible();
    });
  });

  const defineForgotPasswordScenarioTests = (): void => {
    test.describe('Forgot password plan scenarios', () => {
    test('Scenario 2.2 [backend] rejects invalid, expired, and reused reset credentials @critical @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before testing reset credentials')) {
        throw new Error('Scenario precondition invalid: RESET_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      const username = requireResetEnv('RESET_TEST_USERNAME');
      const rejectionMessage = requireScenarioEnv(
        'RESET_CREDENTIAL_REJECTION_MESSAGE',
        'to assert the documented generic reset-credential rejection',
      );
      const cases = [
        {
          credential: requireScenarioEnv('RESET_TEST_INVALID_CREDENTIAL', 'for the synthetic invalid reset credential'),
          description: 'invalid',
        },
        {
          credential: requireScenarioEnv('RESET_TEST_EXPIRED_CREDENTIAL', 'for the expired reset credential fixture'),
          description: 'expired',
        },
        {
          credential: requireScenarioEnv('RESET_TEST_USED_CREDENTIAL', 'for the consumed reset credential fixture'),
          description: 'already-used',
        },
      ];

      for (const resetCase of cases) {
        await test.step(`Reject the ${resetCase.description} reset credential`, async () => {
          await signInWith(loginPage, username, resetCase.credential);
          const error = loginPage.validationMessage(rejectionMessage);
          await expect(error).toBeVisible();
          await expect(loginPage.existingResetPasswordInput).toBeHidden();
          await expect(loginPage.authenticatedLandingMarker).toBeHidden();
          const visibleError = await error.innerText();
          expect(visibleError.includes(resetCase.credential)).toBe(false);
        });
      }
    });

    test('Scenario 2.3 [functional] validates existing, new, and confirmation password fields @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before submitting password-change forms')) {
        throw new Error('Scenario precondition invalid: RESET_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      const policy = await readActivePasswordPolicy(loginPage);
      const resetCredential = await openPasswordChangeForm(loginPage);
      const compliantPassword = createPolicyCompliantPassword(policy);
      const mismatchPassword = `${compliantPassword[0] === 'A' ? 'B' : 'A'}${compliantPassword.slice(1)}`;

      await test.step('Reject all empty password fields', async () => {
        await loginPage.submitResetPassword();
        await expect(
          loginPage.validationMessage(requireScenarioEnv(
            'RESET_FORM_REQUIRED_MESSAGE',
            'to assert required-field feedback on the password form',
          )),
        ).toBeVisible();
        await loginPage.dismissValidationMessage();
      });

      await test.step('Reject a missing existing password', async () => {
        await loginPage.newPasswordInput.fill(compliantPassword);
        await loginPage.confirmPasswordInput.fill(compliantPassword);
        await loginPage.submitResetPassword();
        await expect(
          loginPage.validationMessage(requireScenarioEnv(
            'RESET_FORM_EXISTING_PASSWORD_MESSAGE',
            'to assert existing-password validation',
          )),
        ).toBeVisible();
        await loginPage.dismissValidationMessage();
      });

      await test.step('Reject an incorrect existing password', async () => {
        await loginPage.enterResetPasswords(
          requireScenarioEnv('RESET_TEST_INVALID_CREDENTIAL', 'for the incorrect existing-password case'),
          compliantPassword,
        );
        await loginPage.submitResetPassword();
        await expect(
          loginPage.validationMessage(requireScenarioEnv(
            'RESET_FORM_EXISTING_PASSWORD_MESSAGE',
            'to assert existing-password validation',
          )),
        ).toBeVisible();
        await loginPage.dismissValidationMessage();
      });

      await test.step('Reject mismatched new and confirmation passwords', async () => {
        await loginPage.existingResetPasswordInput.fill(resetCredential);
        await loginPage.newPasswordInput.fill(compliantPassword);
        await loginPage.confirmPasswordInput.fill(mismatchPassword);
        await loginPage.submitResetPassword();
        await expect(
          loginPage.validationMessage(requireScenarioEnv(
            'RESET_FORM_CONFIRMATION_MISMATCH_MESSAGE',
            'to assert password-confirmation mismatch feedback',
          )),
        ).toBeVisible();
        await loginPage.dismissValidationMessage();
      });

      await test.step('Accept matching policy-compliant values and continue', async () => {
        await loginPage.enterResetPasswords(resetCredential, compliantPassword);
        await loginPage.submitResetPassword();
        if (policy.otpEnabled) {
          await expect(loginPage.otpInput).toBeVisible({ timeout: 30_000 });
        } else {
          await loginPage.verifySuccessfulLogin();
        }
      });
    });

    test('Scenario 3.1 [backend] accepts only the current valid OTP @critical @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before changing the reset-account password')) {
        throw new Error('Scenario precondition invalid: RESET_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      requireScenarioInteger(
        'OTP_TEST_MAX_ATTEMPTS',
        'to ensure the three negative cases do not exceed the documented attempt limit',
        4,
      );
      const policy = await readActivePasswordPolicy(loginPage);
      const { newPassword } = await openOtpChallenge(loginPage, policy);
      const invalidOtp = requireScenarioEnv('OTP_TEST_INVALID_VALUE', 'for the invalid OTP fixture');
      const expiredOtp = requireScenarioEnv('OTP_TEST_EXPIRED_VALUE', 'for the expired OTP fixture');
      const usedOtp = requireScenarioEnv('OTP_TEST_USED_VALUE', 'for the consumed OTP fixture');

      const negativeCases = [
        {
          code: invalidOtp,
          message: requireScenarioEnv('OTP_INVALID_ERROR_MESSAGE', 'to assert invalid-OTP rejection'),
        },
        {
          code: expiredOtp,
          message: requireScenarioEnv('OTP_EXPIRED_ERROR_MESSAGE', 'to assert expired-OTP rejection'),
        },
        {
          code: usedOtp,
          message: requireScenarioEnv('OTP_USED_ERROR_MESSAGE', 'to assert reused-OTP rejection'),
        },
      ];

      for (const otpCase of negativeCases) {
        await test.step('Reject a non-current OTP without echoing its value', async () => {
          await loginPage.enterOtp(otpCase.code);
          await loginPage.submitOtp();
          const error = loginPage.validationMessage(otpCase.message);
          await expect(error).toBeVisible();
          await expect(loginPage.otpInput).toBeVisible();
          const visibleError = await error.innerText();
          expect(visibleError.includes(otpCase.code)).toBe(false);
        });
      }

      await test.step('Submit the current OTP and complete the password change', async () => {
        const validOtp = await loginPage.retrieveOutlookText(
          'OTP',
          /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
        );
        if ([invalidOtp, expiredOtp, usedOtp].includes(validOtp)) {
          throw new Error('Scenario precondition invalid: OTP fixtures must be distinct from the current mailbox OTP.');
        }
        await loginPage.enterOtp(validOtp);
        await loginPage.submitOtp();
        await loginPage.verifySuccessfulLogin();
        const username = requireResetEnv('RESET_TEST_USERNAME');
        await saveAccountPassword(accountPasswordEnvironmentName(username), newPassword);
      });
    });

    test('Scenario 3.2 [backend] enforces OTP attempts, resend cooldown, and old-code policy @critical @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean(
        'OTP_TEST_ACCOUNT_DISPOSABLE',
        'before exercising OTP retries on an account',
      ) || !requireScenarioBoolean(
        'OTP_TEST_RESTORATION_CONFIRMED',
        'before exercising OTP retries on the disposable account',
      )) {
        throw new Error(
          'Scenario precondition invalid: a disposable OTP account and confirmed restoration procedure are required.',
        );
      }
      const attemptLimit = requireScenarioInteger(
        'OTP_TEST_ATTEMPT_LIMIT',
        'to exercise the configured OTP retry boundary',
        1,
      );
      const resendCount = requireScenarioInteger(
        'OTP_RESEND_TEST_REQUEST_COUNT',
        'to exercise multiple OTP resend requests',
        2,
      );
      const cooldownSeconds = requireScenarioInteger(
        'OTP_RESEND_COOLDOWN_SECONDS',
        'to bound automatic waiting for the configured resend cooldown',
      );
      const recoveryDurationSeconds = requireScenarioInteger(
        'OTP_TEST_LOCKOUT_DURATION_SECONDS',
        'to restore access after the configured OTP retry lockout',
      );
      if (requireScenarioEnv(
        'OTP_TEST_RECOVERY_MODE',
        'to define the documented OTP retry recovery path',
      ) !== 'time-based') {
        throw new Error(
          'Scenario precondition unsupported: automated OTP restoration currently requires '
          + 'OTP_TEST_RECOVERY_MODE=time-based.',
        );
      }
      if (!requireScenarioBoolean(
        'OTP_TEST_RESET_AFTER_LOCKOUT_SUPPORTED',
        'before starting a fresh challenge after OTP lockout recovery',
      )) {
        throw new Error('Scenario precondition invalid: OTP_TEST_RESET_AFTER_LOCKOUT_SUPPORTED must be true.');
      }
      const otpUsername = requireScenarioEnv('OTP_TEST_USERNAME', 'for the isolated OTP test account');
      const otpEmail = requireScenarioEnv('OTP_TEST_EMAIL', 'for the isolated OTP test mailbox');
      if (!requireScenarioBoolean(
        'OTP_TEST_MULTIPLE_CHALLENGES_SUPPORTED',
        'before creating separate resend and retry challenges',
      )) {
        throw new Error('Scenario precondition invalid: OTP_TEST_MULTIPLE_CHALLENGES_SUPPORTED must be true.');
      }
      const policy = await readActivePasswordPolicy(loginPage);
      const attemptPolicyLabel = requireScenarioEnv(
        'OTP_ATTEMPT_LIMIT_POLICY_LABEL',
        'to read the configured OTP attempt-limit setting',
      );
      const attemptPolicyValue = await loginPage.readPasswordPolicyField(attemptPolicyLabel);
      const expectedAttemptPolicyValue = requireScenarioEnv(
        'OTP_ATTEMPT_LIMIT_SETTING_VALUE',
        'to verify the rendered OTP attempt-limit setting',
      );
      if (
        attemptPolicyValue.trim() !== expectedAttemptPolicyValue.trim()
        || Number(expectedAttemptPolicyValue) !== attemptLimit
      ) {
        throw new Error('Scenario precondition mismatch: OTP attempt limit differs from the active policy setting.');
      }
      const resendPolicyLabel = requireScenarioEnv(
        'OTP_RESEND_COOLDOWN_POLICY_LABEL',
        'to read the configured OTP resend/cooldown setting',
      );
      const resendPolicyValue = await loginPage.readPasswordPolicyField(resendPolicyLabel);
      const expectedResendPolicyValue = requireScenarioEnv(
        'OTP_RESEND_COOLDOWN_SETTING_VALUE',
        'to verify the rendered OTP resend/cooldown setting',
      );
      if (resendPolicyValue.trim() !== expectedResendPolicyValue.trim()) {
        throw new Error('Scenario precondition mismatch: OTP resend/cooldown differs from the active policy setting.');
      }
      if (Number(expectedResendPolicyValue) !== cooldownSeconds) {
        throw new Error('Scenario precondition mismatch: resend cooldown seconds differ from the active policy setting.');
      }
      test.setTimeout((recoveryDurationSeconds + resendCount * cooldownSeconds + 180) * 1_000);
      await openOtpChallenge(loginPage, policy, otpUsername, otpEmail);
      const firstOtp = await loginPage.retrieveOutlookText(
        'OTP',
        /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
      );

      await test.step('Request a new OTP and apply the documented older-code rule', async () => {
        const resendControl = loginPage.validationMessage(requireScenarioEnv(
          'OTP_RESEND_CONTROL_TEXT',
          'to identify the rendered resend control',
        ));
        let latestOtp = firstOtp;
        for (let request = 0; request < resendCount; request += 1) {
          await expect(resendControl).toBeVisible({ timeout: (cooldownSeconds + 30) * 1_000 });
          await resendControl.click({ timeout: (cooldownSeconds + 30) * 1_000 });
          await expect(
            loginPage.validationMessage(requireScenarioEnv(
              'OTP_RESEND_COOLDOWN_MESSAGE',
              'to assert the configured resend/cooldown response',
            )),
          ).toBeVisible();
          latestOtp = await loginPage.retrieveOutlookText(
            'OTP',
            /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
          );
        }
        const olderCodeRemainsValid = requireScenarioBoolean(
          'OTP_OLD_CODE_REMAINS_VALID',
          'to define the product contract for an OTP replaced by resend',
        );
        await loginPage.enterOtp(firstOtp);
        await loginPage.submitOtp();
        if (olderCodeRemainsValid) {
          await loginPage.verifySuccessfulLogin();
        } else {
          await expect(
            loginPage.validationMessage(requireScenarioEnv(
              'OTP_REPLACED_CODE_ERROR_MESSAGE',
              'to assert invalidation of the earlier OTP',
            )),
          ).toBeVisible();
          await loginPage.enterOtp(latestOtp);
          await loginPage.submitOtp();
          await loginPage.verifySuccessfulLogin();
        }
      });

      await test.step('Exercise the configured retry threshold in a fresh OTP challenge', async () => {
        await openOtpChallenge(loginPage, policy, otpUsername, otpEmail);
        const invalidOtp = requireScenarioEnv('OTP_TEST_INVALID_VALUE', 'for repeated invalid OTP attempts');
        const invalidMessage = requireScenarioEnv('OTP_INVALID_ERROR_MESSAGE', 'for rejected OTP attempts');
        const limitMessage = requireScenarioEnv('OTP_ATTEMPT_LIMIT_MESSAGE', 'for the configured OTP attempt limit');

        for (let attempt = 1; attempt <= attemptLimit; attempt += 1) {
          await loginPage.enterOtp(invalidOtp);
          await loginPage.submitOtp();
          await expect(
            loginPage.validationMessage(attempt === attemptLimit ? limitMessage : invalidMessage),
          ).toBeVisible();
        }

        const unlockAt = Date.now() + recoveryDurationSeconds * 1_000;
        await expect.poll(() => Date.now() >= unlockAt, {
          timeout: (recoveryDurationSeconds + 30) * 1_000,
          intervals: [1_000, 5_000, 10_000],
        }).toBe(true);
        await openOtpChallenge(loginPage, policy, otpUsername, otpEmail);
        const recoveryOtp = await loginPage.retrieveOutlookText(
          'OTP',
          /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
        );
        await loginPage.enterOtp(recoveryOtp);
        await loginPage.submitOtp();
        await loginPage.verifySuccessfulLogin();
      });
    });

    test('Scenario 4.1 [functional] enforces configured minimum and maximum password lengths @regression', async ({
      loginPage,
    }) => {
      if (
        !requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before testing password-length boundaries')
        || !requireScenarioBoolean(
          'PASSWORD_BOUNDARY_MULTIPLE_RESETS_SUPPORTED',
          'before creating independent reset forms for the length boundaries',
        )
      ) {
        throw new Error(
          'Scenario precondition invalid: a disposable reset account and support for multiple reset requests are required.',
        );
      }
      const policy = await readActivePasswordPolicy(loginPage);
      if (policy.minimumLength < 1) {
        throw new Error('Scenario precondition invalid: a positive minimum is needed to test one character below it.');
      }

      const submitBoundary = async (length: number, expectedMessage?: string): Promise<void> => {
        const resetCredential = await openPasswordChangeForm(loginPage);
        const candidate = createPolicyPasswordAtLength(policy, length);
        await loginPage.existingResetPasswordInput.fill(resetCredential);
        await loginPage.newPasswordInput.fill(candidate);
        await loginPage.confirmPasswordInput.fill(candidate);
        const enteredLength = (await loginPage.newPasswordInput.inputValue()).length;
        if (enteredLength !== length) {
          throw new Error(
            `Password length was transformed by the UI: expected ${length} characters, received ${enteredLength}.`,
          );
        }
        await loginPage.submitResetPassword();
        if (expectedMessage) {
          await expect(loginPage.validationMessage(expectedMessage)).toBeVisible();
        } else if (policy.otpEnabled) {
          await expect(loginPage.otpInput).toBeVisible({ timeout: 30_000 });
        } else {
          await loginPage.verifySuccessfulLogin();
        }
      };

      await test.step('Reject one character below the configured minimum', async () => {
        await submitBoundary(
          policy.minimumLength - 1,
          requireScenarioEnv('PASSWORD_MIN_LENGTH_ERROR_MESSAGE', 'to assert minimum-length rejection'),
        );
      });
      await test.step('Accept a password exactly at the configured minimum', async () => {
        await submitBoundary(policy.minimumLength);
      });
      await test.step('Accept a password exactly at the configured maximum', async () => {
        await submitBoundary(policy.maximumLength);
      });
      await test.step('Reject one character above the configured maximum without truncation', async () => {
        await submitBoundary(
          policy.maximumLength + 1,
          requireScenarioEnv('PASSWORD_MAX_LENGTH_ERROR_MESSAGE', 'to assert maximum-length rejection'),
        );
      });
    });

    test('Scenario 4.2 [functional] enforces each active password character-class requirement @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before testing password class requirements')) {
        throw new Error('Scenario precondition invalid: RESET_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      const policy = await readActivePasswordPolicy(loginPage);
      const resetCredential = await openPasswordChangeForm(loginPage);
      const classCases: Array<{ name: PasswordClass; active: boolean; env: string }> = [
        { name: 'capital', active: policy.capitalCharacters > 0, env: 'PASSWORD_MISSING_CAPITAL_ERROR_MESSAGE' },
        { name: 'lowercase', active: policy.lowercaseCharacters > 0, env: 'PASSWORD_MISSING_LOWERCASE_ERROR_MESSAGE' },
        { name: 'numeric', active: policy.numericCharacters > 0, env: 'PASSWORD_MISSING_NUMERIC_ERROR_MESSAGE' },
        { name: 'special', active: policy.specialCharacters > 0, env: 'PASSWORD_MISSING_SPECIAL_ERROR_MESSAGE' },
        { name: 'alphanumeric', active: policy.alphanumericRequired, env: 'PASSWORD_MISSING_ALPHANUMERIC_ERROR_MESSAGE' },
      ];

      for (const classCase of classCases.filter((item) => item.active)) {
        await test.step(`Reject a candidate missing the ${classCase.name} requirement`, async () => {
          const candidate = createPolicyPasswordAtLength(
            policy,
            policy.maximumLength,
            classCase.name,
          );
          await loginPage.enterResetPasswords(resetCredential, candidate);
          await loginPage.submitResetPassword();
          await expect(
            loginPage.validationMessage(requireScenarioEnv(
              classCase.env,
              `to assert the ${classCase.name} policy rejection`,
            )),
          ).toBeVisible();
          await loginPage.dismissValidationMessage();
        });
      }

      await test.step('Accept a candidate satisfying the active character-class settings', async () => {
        const compliantPassword = createPolicyCompliantPassword(policy);
        await loginPage.enterResetPasswords(resetCredential, compliantPassword);
        await loginPage.submitResetPassword();
        if (policy.otpEnabled) {
          await expect(loginPage.otpInput).toBeVisible({ timeout: 30_000 });
        } else {
          await loginPage.verifySuccessfulLogin();
        }
      });
    });

    test('Scenario 4.3 [backend] enforces the configured password-history rules @critical @regression', async ({
      loginPage,
    }) => {
      if (
        !requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before testing password history')
        || !requireScenarioBoolean(
          'PASSWORD_HISTORY_MULTIPLE_RESETS_SUPPORTED',
          'before using separate reset forms for each history fixture',
        )
      ) {
        throw new Error(
          'Scenario precondition invalid: a disposable account and support for multiple reset requests are required.',
        );
      }
      const historyDepth = requireScenarioInteger(
        'PASSWORD_HISTORY_DEPTH',
        'to identify the configured password-history depth',
      );
      const historyLabel = requireScenarioEnv(
        'PASSWORD_HISTORY_POLICY_LABEL',
        'to read the configured password-history setting',
      );
      const expectedHistorySetting = requireScenarioEnv(
        'PASSWORD_HISTORY_POLICY_SETTING_VALUE',
        'to verify the rendered password-history setting',
      );
      const policy = await readActivePasswordPolicy(loginPage);
      const historySetting = await loginPage.readPasswordPolicyField(historyLabel);
      if (
        historySetting.trim() !== expectedHistorySetting.trim()
        || Number(expectedHistorySetting) !== historyDepth
      ) {
        throw new Error('Scenario precondition mismatch: password-history depth differs from active policy settings.');
      }
      const cases = [
        {
          value: requireScenarioEnv('PASSWORD_HISTORY_CURRENT_VALUE', 'for the current-password history fixture'),
          rejected: requireScenarioBoolean(
            'PASSWORD_HISTORY_CURRENT_REUSE_REJECTED',
            'to define whether current-password reuse is prohibited',
          ),
        },
        {
          value: requireScenarioEnv('PASSWORD_HISTORY_WITHIN_VALUE', 'for a password within history depth'),
          rejected: requireScenarioBoolean(
            'PASSWORD_HISTORY_WITHIN_REUSE_REJECTED',
            'to define the within-history reuse result',
          ),
        },
        {
          value: requireScenarioEnv('PASSWORD_HISTORY_OUTSIDE_VALUE', 'for a password outside history depth'),
          rejected: requireScenarioBoolean(
            'PASSWORD_HISTORY_OUTSIDE_REUSE_REJECTED',
            'to define the outside-history reuse result',
          ),
        },
      ];
      const historyError = requireScenarioEnv(
        'PASSWORD_HISTORY_ERROR_MESSAGE',
        'to assert prohibited password reuse',
      );

      for (const historyCase of cases) {
        if (!meetsPasswordPolicy(historyCase.value, policy)) {
          throw new Error(
            'Scenario precondition invalid: password-history fixtures must satisfy the current active password policy.',
          );
        }
        const resetCredential = await openPasswordChangeForm(loginPage);
        await loginPage.enterResetPasswords(resetCredential, historyCase.value);
        await loginPage.submitResetPassword();
        if (historyCase.rejected) {
          await expect(loginPage.validationMessage(historyError)).toBeVisible();
        } else if (policy.otpEnabled) {
          await expect(loginPage.otpInput).toBeVisible({ timeout: 30_000 });
        } else {
          await loginPage.verifySuccessfulLogin();
        }
      }
    });

    test('Scenario 4.4 [backend] applies configured password-expiry states and change flow @regression', async ({
      browser,
      page,
      loginPage,
    }) => {
      if (!requireScenarioBoolean(
        'PASSWORD_EXPIRY_ACCOUNTS_DISPOSABLE',
        'before testing pre-expiry and expired account fixtures',
      )) {
        throw new Error('Scenario precondition invalid: PASSWORD_EXPIRY_ACCOUNTS_DISPOSABLE must be true.');
      }
      const policy = await readActivePasswordPolicy(loginPage);
      const beforeUsername = requireScenarioEnv('PASSWORD_EXPIRY_BEFORE_USERNAME', 'for the pre-expiry account fixture');
      const beforePassword = requireScenarioEnv('PASSWORD_EXPIRY_BEFORE_PASSWORD', 'for the pre-expiry credential');
      const beforeState = requireScenarioEnv(
        'PASSWORD_EXPIRY_BEFORE_EXPECTED_STATE',
        'to define behavior before the configured expiry boundary',
      );
      const afterUsername = requireScenarioEnv('PASSWORD_EXPIRY_AFTER_USERNAME', 'for the expired account fixture');
      const afterPassword = requireScenarioEnv('PASSWORD_EXPIRY_AFTER_PASSWORD', 'for the expired credential');
      const afterState = requireScenarioEnv(
        'PASSWORD_EXPIRY_AFTER_EXPECTED_STATE',
        'to define behavior at or after the configured expiry boundary',
      );
      const expirySetting = await loginPage.readPasswordPolicyField(requireScenarioEnv(
        'PASSWORD_EXPIRY_POLICY_LABEL',
        'to read the configured password-expiry setting',
      ));
      const expectedExpirySetting = requirePolicySettingValue(
        'PASSWORD_EXPIRY_POLICY_SETTING_VALUE',
        'to verify the rendered password-expiry setting (<blank> represents an intentionally blank setting)',
      );
      if (expirySetting.trim() !== expectedExpirySetting) {
        throw new Error('Scenario precondition mismatch: password-expiry value differs from active policy settings.');
      }
      const warningSetting = await loginPage.readPasswordPolicyField(requireScenarioEnv(
        'PASSWORD_EXPIRY_WARNING_POLICY_LABEL',
        'to read the configured password-expiry warning setting',
      ));
      const expectedWarningSetting = requirePolicySettingValue(
        'PASSWORD_EXPIRY_WARNING_POLICY_SETTING_VALUE',
        'to verify the rendered expiry-warning setting (<blank> represents an intentionally blank setting)',
      );
      if (warningSetting.trim() !== expectedWarningSetting) {
        throw new Error('Scenario precondition mismatch: expiry-warning value differs from active policy settings.');
      }
      if (afterState === 'forced-change') {
        await requireScenarioEnvAssignment('PASSWORD_EXPIRY_AFTER_PASSWORD');
      }
      const baseURL = new URL(page.url()).origin;
      const beforeContext = await browser.newContext({ baseURL });
      const afterContext = await browser.newContext({ baseURL });
      const beforeLogin = new LoginPage(await beforeContext.newPage());
      const afterLogin = new LoginPage(await afterContext.newPage());

      const assertExpiryState = async (
        stateLoginPage: LoginPage,
        username: string,
        password: string,
        expectedState: string,
      ): Promise<void> => {
        await signInWith(stateLoginPage, username, password);
        if (expectedState === 'authenticated') {
          await stateLoginPage.verifySuccessfulLogin();
        } else if (expectedState === 'warning') {
          await stateLoginPage.verifySuccessfulLogin();
          await expect(
            stateLoginPage.validationMessage(requireScenarioEnv(
              'PASSWORD_EXPIRY_WARNING_MESSAGE',
              'to assert the configured expiry warning',
            )),
          ).toBeVisible();
        } else if (expectedState === 'forced-change') {
          await expect(stateLoginPage.existingResetPasswordInput).toBeVisible();
        } else if (expectedState === 'rejected') {
          await expect(
            stateLoginPage.validationMessage(requireScenarioEnv(
              'PASSWORD_EXPIRY_REJECTION_MESSAGE',
              'to assert documented rejection of an expired password',
            )),
          ).toBeVisible();
        } else {
          throw new Error(
            `Scenario precondition invalid: expiry state "${expectedState}" must be authenticated, warning, forced-change, or rejected.`,
          );
        }
      };

      try {
        await test.step('Verify the pre-expiry account state', async () => {
          await assertExpiryState(beforeLogin, beforeUsername, beforePassword, beforeState);
        });
        await test.step('Verify the expired account state and complete a forced change when required', async () => {
          await assertExpiryState(afterLogin, afterUsername, afterPassword, afterState);
          if (afterState === 'forced-change') {
            const newPassword = requireScenarioEnv(
              'PASSWORD_EXPIRY_NEW_PASSWORD',
              'to complete the configured expired-password change flow',
            );
            await afterLogin.enterResetPasswords(afterPassword, newPassword);
            await afterLogin.submitResetPassword();
            if (policy.otpEnabled) {
              await expect(afterLogin.otpInput).toBeVisible({ timeout: 30_000 });
              const otp = await afterLogin.retrieveOutlookText(
                'OTP',
                /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
              );
              await afterLogin.enterOtp(otp);
              await afterLogin.submitOtp();
            }
            await saveScenarioEnvValue('PASSWORD_EXPIRY_AFTER_PASSWORD', newPassword);
            await afterLogin.verifySuccessfulLogin();
          }
        });
      } finally {
        await beforeContext.close();
        await afterContext.close();
      }
    });

    test('Scenario 4.5 [functional] reads and preserves all active Password Policy Settings @critical @regression', async ({
      page,
      loginPage,
    }) => {
      const additionalLabels = [
        'PASSWORD_HISTORY_POLICY_LABEL',
        'PASSWORD_HISTORY_DEPTH_POLICY_LABEL',
        'PASSWORD_EXPIRY_POLICY_LABEL',
        'PASSWORD_EXPIRY_WARNING_POLICY_LABEL',
        'ACCOUNT_LOCKOUT_POLICY_LABEL',
        'ACCOUNT_LOCKOUT_THRESHOLD_POLICY_LABEL',
        'ACCOUNT_LOCKOUT_DURATION_POLICY_LABEL',
        'OTP_EXPIRY_POLICY_LABEL',
        'OTP_LENGTH_POLICY_LABEL',
        'OTP_ATTEMPT_LIMIT_POLICY_LABEL',
        'OTP_RESEND_COOLDOWN_POLICY_LABEL',
        'OTP_LOCKOUT_THRESHOLD_POLICY_LABEL',
      ].map((name) => ({
        name,
        label: requireScenarioEnv(name, 'to identify the rendered Password Policy Settings control'),
      }));

      const baseSettings = await readActivePasswordPolicy(loginPage);
      const readAdditionalSettings = async (): Promise<Record<string, string>> => {
        const values: Record<string, string> = {};
        for (const setting of additionalLabels) {
          values[setting.name] = await loginPage.readPasswordPolicyField(setting.label);
        }
        return values;
      };
      const additionalSettings = await readAdditionalSettings();
      await page.reload();
      const reopenedBaseSettings = await loginPage.readPasswordPolicySettings();
      const reopenedAdditionalSettings = await readAdditionalSettings();

      expect(baseSettings.minimumLength).toBeLessThanOrEqual(baseSettings.maximumLength);
      expect(reopenedBaseSettings).toEqual(baseSettings);
      expect(reopenedAdditionalSettings).toEqual(additionalSettings);
    });

    test('Scenario 4.6 [backend] enforces lockout threshold and restores the disposable account @critical @regression', async ({
      loginPage,
    }) => {
      if (!requireScenarioBoolean(
        'LOCKOUT_TEST_ACCOUNT_DISPOSABLE',
        'before generating failed-login attempts',
      ) || !requireScenarioBoolean(
        'LOCKOUT_RESTORATION_CONFIRMED',
        'before exercising account lockout',
      )) {
        throw new Error('Scenario precondition invalid: a disposable account and a confirmed restoration procedure are required.');
      }
      const recoveryMode = requireScenarioEnv(
        'LOCKOUT_RECOVERY_MODE',
        'to define the documented account-unlock procedure',
      );
      if (recoveryMode !== 'time-based') {
        throw new Error(
          'Scenario precondition unsupported: automated lockout restoration currently requires LOCKOUT_RECOVERY_MODE=time-based; '
          + 'a manual-unlock backend hook must be specified before exercising the account.',
        );
      }
      const threshold = requireScenarioInteger('LOCKOUT_THRESHOLD', 'to exercise the configured lockout boundary', 1);
      const durationSeconds = requireScenarioInteger(
        'LOCKOUT_DURATION_SECONDS',
        'to wait for the configured time-based unlock',
        1,
      );
      await readActivePasswordPolicy(loginPage);
      const thresholdSetting = await loginPage.readPasswordPolicyField(requireScenarioEnv(
        'LOCKOUT_THRESHOLD_POLICY_LABEL',
        'to read the configured lockout threshold',
      ));
      const expectedThresholdSetting = requireScenarioEnv(
        'LOCKOUT_THRESHOLD_SETTING_VALUE',
        'to verify the rendered lockout threshold',
      );
      const durationSetting = await loginPage.readPasswordPolicyField(requireScenarioEnv(
        'LOCKOUT_DURATION_POLICY_LABEL',
        'to read the configured lockout duration',
      ));
      const expectedDurationSetting = requireScenarioEnv(
        'LOCKOUT_DURATION_SETTING_VALUE',
        'to verify the rendered lockout duration',
      );
      const durationSettingSeconds = requireScenarioInteger(
        'LOCKOUT_DURATION_SETTING_SECONDS',
        'to map the rendered lockout duration to seconds',
      );
      if (
        thresholdSetting.trim() !== expectedThresholdSetting.trim()
        || durationSetting.trim() !== expectedDurationSetting.trim()
        || Number(expectedThresholdSetting) !== threshold
        || durationSettingSeconds !== durationSeconds
      ) {
        throw new Error('Scenario precondition mismatch: lockout values differ from Password Policy Settings.');
      }
      const username = requireScenarioEnv('LOCKOUT_TEST_USERNAME', 'for the disposable lockout account');
      const validPassword = requireScenarioEnv('LOCKOUT_TEST_PASSWORD', 'to verify lockout recovery');
      const invalidPassword = requireScenarioEnv('LOCKOUT_INVALID_PASSWORD', 'for failed-login attempts');
      const invalidMessage = requireScenarioEnv('LOCKOUT_INVALID_ATTEMPT_MESSAGE', 'for pre-threshold failures');
      const lockedMessage = requireScenarioEnv('LOCKOUT_ACTIVE_MESSAGE', 'for attempts during active lockout');

      test.setTimeout((durationSeconds + 90) * 1_000);
      const boundary = requireScenarioEnv(
        'LOCKOUT_THRESHOLD_BOUNDARY',
        'to define whether lockout starts at or after the configured failure count',
      );
      if (boundary !== 'at' && boundary !== 'after') {
        throw new Error('Scenario precondition invalid: LOCKOUT_THRESHOLD_BOUNDARY must be "at" or "after".');
      }

      const failuresBeforeLock = boundary === 'at' ? threshold - 1 : threshold;
      for (let attempt = 0; attempt < failuresBeforeLock; attempt += 1) {
        await signInWith(loginPage, username, invalidPassword);
        await expect(loginPage.validationMessage(invalidMessage)).toBeVisible();
      }
      await signInWith(loginPage, username, invalidPassword);
      await expect(loginPage.validationMessage(lockedMessage)).toBeVisible();

      await signInWith(loginPage, username, validPassword);
      await expect(loginPage.validationMessage(lockedMessage)).toBeVisible();

      await expect.poll(async () => {
        await signInWith(loginPage, username, validPassword);
        return await loginPage.authenticatedLandingMarker.isVisible();
      }, {
        timeout: (durationSeconds + 60) * 1_000,
        intervals: [1_000, 5_000, 10_000],
      }).toBe(true);
      await loginPage.verifySuccessfulLogin();
    });

    test('Scenario 5.1 [functional/CI-hook] keeps recovery secrets out of URLs, storage, and console output @critical @regression', async ({
      page,
      loginPage,
    }) => {
      if (!requireScenarioBoolean('RESET_TEST_ACCOUNT_DISPOSABLE', 'before auditing recovery secrets')) {
        throw new Error('Scenario precondition invalid: RESET_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      if (!requireScenarioBoolean(
        'SECURITY_ARTIFACT_REDACTION_CONFIRMED',
        'to confirm the CI scanner audits failure screenshots and traces',
      )) {
        throw new Error('Scenario precondition invalid: reporter artifact redaction must be confirmed by CI.');
      }
      const consoleOutput: string[] = [];
      page.on('console', (message) => consoleOutput.push(message.text()));
      await loginPage.navigateToLogin();
      const beforeUrl = page.url();
      const resetCredential = await openPasswordChangeForm(loginPage);
      const currentPassword = process.env.RESET_TEST_PASSWORD ?? '';
      const browserState = await page.evaluate(() => ({
        url: window.location.href,
        historyState: JSON.stringify(window.history.state ?? ''),
        localStorage: Object.entries(window.localStorage),
        sessionStorage: Object.entries(window.sessionStorage),
      }));
      const inspectedUrl = new URL(browserState.url);
      const outlookUrl = new URL(process.env.OUTLOOK_URL ?? 'https://outlook.office.com/mail/');
      const sensitiveValues = [resetCredential, currentPassword].filter(Boolean);
      const stateText = [
        browserState.historyState,
        JSON.stringify(browserState.localStorage),
        JSON.stringify(browserState.sessionStorage),
        ...consoleOutput,
      ].join('\n');
      const storageEntries = [...browserState.localStorage, ...browserState.sessionStorage];

      expect(new URL(beforeUrl).protocol).toBe('https:');
      expect(inspectedUrl.protocol).toBe('https:');
      expect(outlookUrl.protocol).toBe('https:');
      expect(
        [...inspectedUrl.searchParams.keys()].some((key) => /password|otp|token|secret/i.test(key)),
      ).toBe(false);
      expect(
        sensitiveValues.some((value) => inspectedUrl.href.includes(value) || stateText.includes(value)),
      ).toBe(false);
      expect(
        storageEntries.some(([key, value]) => /password|otp|reset|token|secret/i.test(key) && value.length > 0),
      ).toBe(false);
      expect(/password=|otp=|token=|secret=/i.test(inspectedUrl.search)).toBe(false);
      test.info().annotations.push({
        type: 'artifact-audit',
        description: 'Reporter screenshot and trace redaction requires the approved CI artifact scanner.',
      });
    });

    test('Scenario 5.2 [backend] returns indistinguishable recovery acknowledgements @critical @regression', async ({
      page,
      loginPage,
    }) => {
      if (!requireScenarioBoolean(
        'RECOVERY_TEST_ACCOUNT_DISPOSABLE',
        'before requesting recovery for the known account',
      )) {
        throw new Error('Scenario precondition invalid: RECOVERY_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      const knownUsername = requireScenarioEnv('RESET_TEST_USERNAME', 'for the known recovery account');
      const knownEmail = requireScenarioEnv('OUTLOOK_USERNAME', 'for the known recovery mailbox');
      const unknownUsername = requireScenarioEnv('RECOVERY_UNKNOWN_USERNAME', 'for the synthetic unknown account');
      const unknownEmail = requireScenarioEnv('RECOVERY_UNKNOWN_EMAIL', 'for the synthetic unknown account');
      const expectedAcknowledgement = requireScenarioEnv(
        'RECOVERY_GENERIC_ACKNOWLEDGEMENT',
        'to assert the generic recovery response',
      );

      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(knownUsername);
      await loginPage.clickNext();
      await loginPage.openPasswordRecoveryFromSignIn();
      if (
        !(await loginPage.recoveryUsernameInput.isEditable())
        || !(await loginPage.recoveryEmailInput.isEditable())
      ) {
        throw new Error(
          'Scenario precondition unavailable: the rendered recovery username/email fields are read-only; '
          + 'an approved unknown-account UI or backend test hook is required.',
        );
      }

      const requestRecovery = async (
        username: string,
        email: string,
      ): Promise<{ text: string; url: string }> => {
        await loginPage.recoveryUsernameInput.fill(username);
        await loginPage.recoveryEmailInput.fill(email);
        await loginPage.sendPasswordReset();
        const response = loginPage.validationMessage(expectedAcknowledgement);
        await expect(response).toBeVisible();
        return { text: await response.innerText(), url: page.url() };
      };
      const knownResponse = await requestRecovery(knownUsername, knownEmail);
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(knownUsername);
      await loginPage.clickNext();
      await loginPage.openPasswordRecoveryFromSignIn();
      const unknownResponse = await requestRecovery(unknownUsername, unknownEmail);
      expect(unknownResponse).toEqual(knownResponse);
    });

    test('Scenario 6.1 [functional] supports keyboard operation and accessible recovery names @regression', async ({
      loginPage,
    }) => {
      await test.step('Navigate from sign-in to recovery using keyboard input', async () => {
        await loginPage.navigateToLogin();
        await loginPage.projectDropdown.focus();
        await loginPage.projectDropdown.press('ArrowDown');
        await loginPage.projectDropdown.press('Enter');
        await loginPage.usernameInput.focus();
        await loginPage.usernameInput.pressSequentially(testData.username);
        await loginPage.usernameInput.press('Tab');
        await expect(loginPage.nextButton).toBeFocused();
        await loginPage.nextButton.press('Enter');
        await expect(loginPage.passwordInput).toBeVisible();
        await loginPage.passwordInput.pressSequentially(testData.password);
        await loginPage.passwordInput.press('Tab');
        await loginPage.forgotPasswordEntry.press('Enter');
        await expect(loginPage.recoveryUsernameInput).toBeVisible();
      });

      await test.step('Verify meaningful accessible names and logical keyboard order', async () => {
        await expect(loginPage.recoveryUsernameInput).toHaveAccessibleName('Username');
        await expect(loginPage.recoveryEmailInput).toHaveAccessibleName('Email');
        await expect(loginPage.sendPasswordButton).toHaveAccessibleName('Send Password');
        await loginPage.recoveryUsernameInput.focus();
        await loginPage.recoveryUsernameInput.press('Tab');
        await expect(loginPage.recoveryEmailInput).toBeFocused();
        await loginPage.recoveryEmailInput.press('Tab');
        await expect(loginPage.sendPasswordButton).toBeFocused();
      });
    });

    test('Scenario 7.1 [backend] applies documented session revocation and old/new credential behavior @critical @regression', async ({
      browser,
      page,
      loginPage,
    }) => {
      if (!requireScenarioBoolean(
        'SESSION_TEST_ACCOUNT_DISPOSABLE',
        'before changing the password in an authenticated session',
      )) {
        throw new Error('Scenario precondition invalid: SESSION_TEST_ACCOUNT_DISPOSABLE must be true.');
      }
      const username = requireScenarioEnv('SESSION_TEST_USERNAME', 'for the isolated session test account');
      const oldPassword = requireScenarioEnv('SESSION_TEST_PASSWORD', 'for the initial authenticated sessions');
      const email = requireScenarioEnv('SESSION_TEST_EMAIL', 'for the session account reset mailbox');
      const revocationExpected = requireScenarioBoolean(
        'SESSION_REVOCATION_EXPECTED',
        'to define the documented session-revocation behavior',
      );
      const oldPasswordAccepted = requireScenarioBoolean(
        'SESSION_OLD_PASSWORD_ACCEPTED',
        'to define old-credential behavior after password change',
      );
      const newPasswordAccepted = requireScenarioBoolean(
        'SESSION_NEW_PASSWORD_ACCEPTED',
        'to define new-credential behavior after password change',
      );
      await requireScenarioEnvAssignment('SESSION_TEST_PASSWORD');
      await loginPage.navigateToLogin();
      const baseURL = new URL(page.url()).origin;
      const contextB = await browser.newContext({ baseURL });
      const oldCredentialContext = await browser.newContext({ baseURL });
      const newCredentialContext = await browser.newContext({ baseURL });

      try {
        const pageA = page;
        const pageB = await contextB.newPage();
        const oldCredentialPage = await oldCredentialContext.newPage();
        const newCredentialPage = await newCredentialContext.newPage();
        const loginA = loginPage;
        const loginB = new LoginPage(pageB);
        const oldCredentialLogin = new LoginPage(oldCredentialPage);
        const newCredentialLogin = new LoginPage(newCredentialPage);
        const policy = await readActivePasswordPolicy(loginB);

        await test.step('Authenticate context A and change the password through context B', async () => {
          await signInWith(loginA, username, oldPassword);
          await loginA.verifySuccessfulLogin();
          const { newPassword } = await openOtpChallenge(loginB, policy, username, email);
          const otp = await loginB.retrieveOutlookText(
            'OTP',
            /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
          );
          await loginB.enterOtp(otp);
          await loginB.submitOtp();
          await saveScenarioEnvValue('SESSION_TEST_PASSWORD', newPassword);
          await loginB.verifySuccessfulLogin();

          await pageA.reload();
          if (revocationExpected) {
            await expect(loginA.authenticatedLandingMarker).toBeHidden();
            await expect(loginA.usernameInput).toBeVisible();
          } else {
            await expect(loginA.authenticatedLandingMarker).toBeVisible();
          }

          await signInWith(oldCredentialLogin, username, oldPassword);
          if (oldPasswordAccepted) {
            await oldCredentialLogin.verifySuccessfulLogin();
          } else {
            await expect(
              oldCredentialLogin.validationMessage(requireScenarioEnv(
                'SESSION_REJECTED_CREDENTIAL_MESSAGE',
                'to assert rejection of a credential disallowed by the session contract',
              )),
            ).toBeVisible();
          }

          await signInWith(newCredentialLogin, username, newPassword);
          if (newPasswordAccepted) {
            await newCredentialLogin.verifySuccessfulLogin();
          } else {
            await expect(
              newCredentialLogin.validationMessage(requireScenarioEnv(
                'SESSION_REJECTED_CREDENTIAL_MESSAGE',
                'to assert rejection of a credential disallowed by the session contract',
              )),
            ).toBeVisible();
          }
        });
      } finally {
        await contextB.close();
        await oldCredentialContext.close();
        await newCredentialContext.close();
      }
    });
    });
  };
  test('invalid username is rejected @regression', async ({ loginPage }) => {
    await loginPage.navigateToLogin();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername(testData.invalidUsername);
    await loginPage.clickNext();

    await expect(loginPage.validationMessage('Invalid User Name.')).toBeVisible();
    await expect(loginPage.passwordInput).toBeHidden();
  });

  test('invalid password is rejected @regression', async ({ loginPage }) => {
    await loginPage.navigateToLogin();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername(testData.username);
    await loginPage.clickNext();
    await expect(loginPage.passwordInput).toBeVisible();

    await loginPage.enterPassword(testData.invalidPassword);
    await loginPage.clickSignin();
    await loginPage.confirmPreviousSessionSignoutIfPrompted();

    await expect(loginPage.validationMessage('Invalid username or password')).toBeVisible();
  });

  test('mandatory project, username, and password validation @regression', async ({
    loginPage,
  }) => {
    await loginPage.navigateToLogin();
    await loginPage.clearProjectSelection();
    await loginPage.enterUsername(testData.username);
    await loginPage.clickNext();
    await expect(
      loginPage.validationMessage('Please select a valid project name.'),
    ).toBeVisible();

    await loginPage.dismissValidationMessage();
    await loginPage.selectProject(testData.projectName);
    await loginPage.enterUsername('');
    await loginPage.clickNext();
    await expect(loginPage.validationMessage('Please enter your username.')).toBeVisible();

    await loginPage.dismissValidationMessage();
    await loginPage.enterUsername(testData.username);
    await loginPage.clickNext();
    await expect(loginPage.passwordInput).toBeVisible();
    await loginPage.clickSignin();
    await expect(loginPage.validationMessage('Please enter your password.')).toBeVisible();
  });

  test('project search rejects an unavailable project @regression', async ({ loginPage }) => {
    await test.step('Search for a project that is not available', async () => {
      await loginPage.navigateToLogin();
      await loginPage.clearProjectSelection();
      await loginPage.searchForProject(testData.unmatchedProjectSearch);
      await expect(loginPage.noResultsMessage).toBeVisible();
      await expect(loginPage.matchingProjectOptions).toHaveCount(0);
    });

    await test.step('Verify the form cannot continue without a selected project', async () => {
      await loginPage.closeProjectSearch();
      await loginPage.enterUsername(testData.invalidUsername);
      await loginPage.clickNext();
      await expect(
        loginPage.validationMessage('Please select a valid project name.'),
      ).toBeVisible();
      await expect(loginPage.passwordInput).toBeHidden();
    });
  });

  test('whitespace-only username is rejected @regression', async ({ loginPage }) => {
    await test.step('Submit whitespace as the username', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(testData.whitespaceUsername);
      await loginPage.clickNext();
    });

    await expect(
      loginPage.validationMessage('Special characters are not allowed in username.'),
    ).toBeVisible();
    await expect(loginPage.passwordInput).toBeHidden();
  });

  test('keyboard navigation reaches a masked password field @regression', async ({
    loginPage,
  }) => {
    await test.step('Navigate from project selection through username using the keyboard', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.projectDropdown.focus();
      await loginPage.projectDropdown.press('Tab');
      await expect(loginPage.usernameInput).toBeFocused();
      await loginPage.usernameInput.fill(testData.username);
      await loginPage.usernameInput.press('Tab');
      await expect(loginPage.nextButton).toBeFocused();
    });

    await test.step('Continue with Enter and verify password input semantics', async () => {
      await loginPage.nextButton.press('Enter');
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');
    });
  });

  test('forgot-password entry opens the recovery form @regression', async ({
    page,
    loginPage,
  }) => {
    await test.step('Open password recovery from the sign-in flow', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(testData.username);
      await loginPage.clickNext();
      await loginPage.openPasswordRecoveryFromSignIn();
    });

    await expect(page).toHaveURL(/\/ForgotPassword\.aspx(?:[?#].*)?$/);
    await expect(loginPage.sendPasswordButton).toBeVisible();
  });

  test('complete reset, OTP, and updated-password login @smoke @critical', async ({
    page,
    loginPage,
  }) => {
    test.setTimeout(300_000);

    const resetUsername = requireResetEnv('RESET_TEST_USERNAME');
    const accountPasswordEnvName = accountPasswordEnvironmentName(resetUsername);
    const previouslySavedPassword = requirePreviouslySavedAccountPassword(accountPasswordEnvName);
    requireResetEnv('OUTLOOK_USERNAME');
    requireResetEnv('OUTLOOK_PASSWORD');

    await test.step('Read active password policy without changing it', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(testData.username);
      await loginPage.clickNext();
      await loginPage.enterPassword(testData.password);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await loginPage.verifySuccessfulLogin();
      await loginPage.verifyConfigurationStudioAccess();
    });

    const policy = await loginPage.readPasswordPolicySettings();
    const boundedPassword = createNewPolicyCompliantPassword(policy, previouslySavedPassword);

    await test.step('Request and retrieve the reset password', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(resetUsername);
      await loginPage.clickNext();
      await loginPage.openPasswordRecoveryFromSignIn();
      await loginPage.enterRecoveryCredentials(resetUsername, process.env.OUTLOOK_USERNAME ?? '');
      await loginPage.sendPasswordReset();
      await expect(loginPage.sendPasswordButton).toBeVisible();
    });

    const resetCredential = await loginPage.retrieveOutlookText(
      'Reset Password',
      /(?:password|credential|reset).{0,40}(?:is|has been changed)\s*[:=]?\s*([A-Za-z0-9!@#$%^&*_-]{4,64})/i,
    );

    await test.step('Sign in with the reset password and change it', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(resetUsername);
      await loginPage.clickNext();
      await loginPage.enterPassword(resetCredential);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await expect(loginPage.existingResetPasswordInput).toBeVisible({ timeout: 30000 });
      await loginPage.enterResetPasswords(resetCredential, boundedPassword);
      await loginPage.submitResetPassword();
    });

    await test.step('Confirm the password reset reached its configured completion step', async () => {
      if (policy.otpEnabled) {
        await expect(loginPage.otpInput).toBeVisible({ timeout: 30000 });
      } else {
        await loginPage.verifySuccessfulLogin();
      }
    });

    if (policy.otpEnabled) {
      await test.step('Retrieve and submit the OTP', async () => {
        const otp = await loginPage.retrieveOutlookText(
          'OTP',
          /(?:OTP|one[- ]time|verification|code)[^0-9]{0,30}(\d{4,8})|(?<!\d)(\d{6})(?!\d)/i,
        );
        await loginPage.enterOtp(otp);
        await loginPage.submitOtp();
        await loginPage.verifyPasswordResetCompleted();
      });
    }

    await test.step('Persist the updated password under this account-specific environment variable', async () => {
      await saveAccountPassword(accountPasswordEnvName, boundedPassword);
    });

    const updatedPassword = process.env[accountPasswordEnvName];
    if (!updatedPassword) {
      throw new Error(`The updated password was not available from ${accountPasswordEnvName} after persistence.`);
    }

    await test.step('Login with the updated password and verify success', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(resetUsername);
      await loginPage.clickNext();
      await loginPage.enterPassword(updatedPassword);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await loginPage.verifySuccessfulLogin();
      await expect(page).toHaveURL(/\/mainnew\.aspx(?:[?#].*)?$/);
      await expect(loginPage.authenticatedLandingMarker).toBeVisible();
    });

    expect(previouslySavedPassword !== updatedPassword).toBe(true);
  });

  defineForgotPasswordScenarioTests();

  type KmsiAccount = {
    username: string;
    password: string;
  };

  type KmsiSetting = {
    account: KmsiAccount;
    enabled: boolean;
  };

  const kmsiProjectName = 'posttestbed';

  function requireKmsiAccount(
    name: 'ADMIN' | 'PRIMARY' | 'DISABLED' | 'SECONDARY',
  ): KmsiAccount {
    const usernameEnvironmentName = `KMSI_${name}_USERNAME`;
    const passwordEnvironmentName = `KMSI_${name}_PASSWORD`;
    const configuredUsername = process.env[usernameEnvironmentName];
    const configuredPassword = process.env[passwordEnvironmentName];
    if (configuredUsername || configuredPassword) {
      if (!configuredUsername?.trim() || !configuredPassword) {
        throw new Error(
          `KMSI scenario precondition incomplete: set both ${usernameEnvironmentName} and ${passwordEnvironmentName}.`,
        );
      }
      return { username: configuredUsername.trim(), password: configuredPassword };
    }

    if (name === 'ADMIN') {
      const username = process.env.TEST_USERNAME;
      const password = process.env.TEST_PASSWORD;
      if (username?.trim() && password) {
        return { username: username.trim(), password };
      }
    }

    if (name === 'DISABLED' || name === 'SECONDARY') {
      const username = process.env.RESET_TEST_USERNAME;
      const password = username
        ? process.env[accountPasswordEnvironmentName(username)] ?? process.env.RESET_TEST_PASSWORD
        : undefined;
      if (username?.trim() && password) {
        return { username: username.trim(), password };
      }
    }

    throw new Error(
      `KMSI scenario precondition missing: configure ${usernameEnvironmentName} and ${passwordEnvironmentName} `
      + 'or the documented existing-account fallback.',
    );
  }

  function requireDistinctKmsiAccounts(...accounts: KmsiAccount[]): void {
    if (new Set(accounts.map((account) => account.username)).size !== accounts.length) {
      throw new Error('This KMSI scenario requires distinct test usernames.');
    }
  }

  function requireKmsiContract<T extends string>(name: string, values: readonly T[]): T {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(
        `KMSI product contract missing: set ${name} to one of: ${values.join(', ')}. No behavior is assumed.`,
      );
    }
    const contract = values.find((candidate) => candidate === value);
    if (!contract) {
      throw new Error(`KMSI product contract invalid: ${name} must be one of: ${values.join(', ')}.`);
    }
    return contract;
  }

  async function loginAsKmsiUser(
    loginPage: LoginPage,
    account: KmsiAccount,
    rememberUser?: boolean,
  ): Promise<void> {
    console.log('[KMSI] Starting sign-in flow.');
    await loginPage.navigateToLogin();
    console.log('[KMSI] Login page is ready.');
    await loginPage.selectProject(kmsiProjectName);
    console.log(`[KMSI] Selected project "${kmsiProjectName}".`);
    await loginPage.enterUsername(account.username);
    await loginPage.clickNext();
    console.log('[KMSI] Username step completed.');
    if (rememberUser !== undefined) {
      await loginPage.setLoginKeepMeSignedIn(rememberUser);
    }
    await loginPage.enterPassword(account.password);
    await loginPage.clickSignin();
    await loginPage.confirmPreviousSessionSignoutIfPrompted();
    await loginPage.verifySuccessfulLogin();
    console.log('[KMSI] Sign-in completed successfully.');
  }

  async function expectSavedUsername(loginPage: LoginPage, username: string): Promise<void> {
    if (await loginPage.sessionExpiredHeading.isVisible()) {
      throw new Error(
        'KMSI flow failed after refresh or sign-out: the application displayed "Your session has expired" '
        + 'instead of the saved-username dialog.',
      );
    }
    if (await loginPage.signedOutHeading.isVisible()) {
      throw new Error(
        'KMSI flow failed after manual sign-out: the application displayed its signed-out confirmation page '
        + 'instead of the saved-username dialog.',
      );
    }
    await expect(loginPage.savedUserDialog).toBeVisible();
    await expect(loginPage.savedUserDialog.getByRole('button', { name: username, exact: true })).toHaveCount(1);
  }

  async function selectSavedUsernameAndVerify(
    loginPage: LoginPage,
    username: string,
  ): Promise<void> {
    await expectSavedUsername(loginPage, username);
    await loginPage.selectSavedUsername(username);
    await loginPage.verifySuccessfulLogin();
    await expect(loginPage.passwordInput).toBeHidden();
    await expect(loginPage.authenticatedUsernameMarker(username)).toBeVisible();
  }

  async function configureKmsiUsers(
    page: import('@playwright/test').Page,
    browser: import('@playwright/test').Browser,
    loginPage: LoginPage,
    settings: readonly KmsiSetting[],
    flow: (adminLoginPage: LoginPage) => Promise<void>,
  ): Promise<void> {
    const adminAccount = requireKmsiAccount('ADMIN');
    await page.goto('', { waitUntil: 'domcontentloaded' });
    const adminContext = await browser.newContext({ baseURL: page.url() });
    const adminLoginPage = new LoginPage(await adminContext.newPage());
    const originalSettings = new Map<string, boolean>();
    let adminContextClosedForFlow = false;

    try {
      console.log('[KMSI] Signing in with the Configuration Studio account.');
      await loginAsKmsiUser(adminLoginPage, adminAccount);

      for (const { account, enabled } of settings) {
        console.log(`[KMSI] Configuring account "${account.username}" to enabled=${enabled}.`);
        await adminLoginPage.openUserConfigurationForUser(account.username);
        if (!originalSettings.has(account.username)) {
          originalSettings.set(account.username, await adminLoginPage.readConfiguredKeepMeSignedIn());
        }
        await adminLoginPage.setConfiguredKeepMeSignedIn(enabled);
        await adminLoginPage.submitUserConfiguration();
        await adminLoginPage.openUserConfigurationForUser(account.username);
        const persistedValue = await adminLoginPage.readConfiguredKeepMeSignedIn();
        if (persistedValue !== enabled) {
          throw new Error(
            `KMSI setup failed: Configuration Studio did not persist enabled=${enabled} for "${account.username}".`,
          );
        }
      }

      if (settings.some(({ account }) => account.username === adminAccount.username)) {
        await adminContext.close();
        adminContextClosedForFlow = true;
      }
      await flow(adminLoginPage);
    } finally {
      let restorationContext: import('@playwright/test').BrowserContext | undefined;
      try {
        let restorationLoginPage = adminLoginPage;
        if (adminContextClosedForFlow && originalSettings.size > 0) {
          restorationContext = await browser.newContext({ baseURL: page.url() });
          restorationLoginPage = new LoginPage(await restorationContext.newPage());
          await loginAsKmsiUser(restorationLoginPage, adminAccount);
        }
        for (const [username, enabled] of [...originalSettings.entries()].reverse()) {
          await restorationLoginPage.updateConfiguredKeepMeSignedIn(username, enabled);
        }
      } finally {
        if (restorationContext) {
          await restorationContext.close();
        } else if (!adminContextClosedForFlow) {
          await adminContext.close();
        }
      }
    }
  }

  test.describe('Keep me signed in', () => {
    test.setTimeout(300_000);

    test('Scenario 1.1 persists the enabled account setting @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async (admin) => {
        await admin.openUserConfigurationForUser(primary.username);
        expect(await admin.readConfiguredKeepMeSignedIn()).toBe(true);
      });
    });

    test('Scenario 1.2 persists the disabled account setting @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: false }], async (admin) => {
        await admin.openUserConfigurationForUser(primary.username);
        expect(await admin.readConfiguredKeepMeSignedIn()).toBe(false);
      });
    });

    test('Scenario 2.1 remembers an opted-in eligible user after refresh @smoke @critical', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await test.step('Sign in with the login-screen opt-in selected', async () => {
          await loginAsKmsiUser(loginPage, primary, true);
        });
        await test.step('Refresh and restore the saved user without a password', async () => {
          await loginPage.refreshApplication();
          await selectSavedUsernameAndVerify(loginPage, primary.username);
        });
      });
    });

    test('Scenario 2.2 does not remember an account disabled in User Configuration @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: false }], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.refreshApplication();
        await expect(loginPage.savedUserDialog).toBeHidden();
        await expect(loginPage.usernameInput).toBeVisible();
        await loginAsKmsiUser(loginPage, primary, false);
      });
    });

    test('Scenario 2.3 follows the approved contract when login opt-in is unchecked @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const expected = requireKmsiContract('KMSI_2_3_EXPECTED', ['remembered', 'normal-login'] as const);
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await loginAsKmsiUser(loginPage, primary, false);
        await loginPage.refreshApplication();
        if (expected === 'remembered') {
          await selectSavedUsernameAndVerify(loginPage, primary.username);
        } else {
          await expect(loginPage.savedUserDialog).toBeHidden();
          await expect(loginPage.usernameInput).toBeVisible();
        }
      });
    });

    test('Scenario 2.4 keeps the saved username available across repeated refreshes @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        for (let refresh = 0; refresh < 2; refresh += 1) {
          await loginPage.refreshApplication();
          await selectSavedUsernameAndVerify(loginPage, primary.username);
        }
      });
    });

    test('Scenario 3.1 lists eligible usernames and excludes a disabled user @critical @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      const secondary = requireKmsiAccount('ADMIN');
      const disabled = requireKmsiAccount('DISABLED');
      requireDistinctKmsiAccounts(primary, secondary, disabled);
      await configureKmsiUsers(page, browser, loginPage, [
        { account: primary, enabled: true },
        { account: secondary, enabled: true },
        { account: disabled, enabled: false },
      ], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.signOutFromProfileMenu();
        await expectSavedUsername(loginPage, primary.username);
        await loginPage.chooseLoginWithAnotherUser();
        await loginAsKmsiUser(loginPage, secondary, true);
        await loginPage.signOutFromProfileMenu();
        await expectSavedUsername(loginPage, secondary.username);
        await loginPage.chooseLoginWithAnotherUser();
        await loginAsKmsiUser(loginPage, disabled, true);
        await loginPage.refreshApplication();
        await expectSavedUsername(loginPage, primary.username);
        await expect(loginPage.savedUserDialog.getByRole('button', { name: secondary.username, exact: true }))
          .toHaveCount(1);
        await expect(loginPage.savedUserDialog.getByRole('button', { name: disabled.username, exact: true }))
          .toHaveCount(0);
      });
    });

    test('Scenario 3.2 authenticates each selected saved username @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      const secondary = requireKmsiAccount('SECONDARY');
      requireDistinctKmsiAccounts(primary, secondary);
      await configureKmsiUsers(page, browser, loginPage, [
        { account: primary, enabled: true },
        { account: secondary, enabled: true },
      ], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.signOutFromProfileMenu();
        await loginPage.chooseLoginWithAnotherUser();
        await loginAsKmsiUser(loginPage, secondary, true);
        await loginPage.refreshApplication();
        await expectSavedUsername(loginPage, primary.username);
        await expect(loginPage.savedUserDialog.getByRole('button', { name: secondary.username, exact: true }))
          .toHaveCount(1);
        await selectSavedUsernameAndVerify(loginPage, secondary.username);
        await loginPage.signOutFromProfileMenu();
        await selectSavedUsernameAndVerify(loginPage, primary.username);
      });
    });

    test('Scenario 3.3 follows the approved zero-eligible-user contract @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const expected = requireKmsiContract('KMSI_3_3_EXPECTED', ['normal-login', 'empty-dialog'] as const);
      const primary = requireKmsiAccount('PRIMARY');
      const disabled = requireKmsiAccount('DISABLED');
      await configureKmsiUsers(page, browser, loginPage, [
        { account: primary, enabled: false },
        { account: disabled, enabled: false },
      ], async () => {
        await loginAsKmsiUser(loginPage, primary, false);
        await loginPage.refreshApplication();
        if (expected === 'normal-login') {
          await expect(loginPage.savedUserDialog).toBeHidden();
          await expect(loginPage.usernameInput).toBeVisible();
        } else {
          await expect(loginPage.savedUserDialog).toBeVisible();
          await expect(loginPage.savedUserDialog.getByRole('button', { name: primary.username, exact: true }))
            .toHaveCount(0);
          await expect(loginPage.savedUserDialog.getByRole('button', { name: disabled.username, exact: true }))
            .toHaveCount(0);
        }
      });
    });

    test('Scenario 4.1 returns to the saved user after manual sign-out @smoke @critical', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.signOutFromProfileMenu();
        await selectSavedUsernameAndVerify(loginPage, primary.username);
      });
    });

    test('Scenario 4.2 signs in another user from the refreshed selection dialog @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      const secondary = requireKmsiAccount('SECONDARY');
      requireDistinctKmsiAccounts(primary, secondary);
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.refreshApplication();
        await expectSavedUsername(loginPage, primary.username);
        await loginPage.chooseLoginWithAnotherUser();
        await loginAsKmsiUser(loginPage, secondary, false);
        await expect(loginPage.authenticatedUsernameMarker(secondary.username)).toBeVisible();
      });
    });

    test('Scenario 4.3 signs in another user after manual sign-out @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const primary = requireKmsiAccount('PRIMARY');
      const secondary = requireKmsiAccount('SECONDARY');
      requireDistinctKmsiAccounts(primary, secondary);
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async () => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.signOutFromProfileMenu();
        await expectSavedUsername(loginPage, primary.username);
        await loginPage.chooseLoginWithAnotherUser();
        await loginAsKmsiUser(loginPage, secondary, false);
        await expect(loginPage.authenticatedUsernameMarker(secondary.username)).toBeVisible();
      });
    });

    test('Scenario 5.1 applies the approved policy when an enabled account is disabled @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const expected = requireKmsiContract(
        'KMSI_5_1_EXPECTED',
        ['hide-immediately', 'hide-after-authentication'] as const,
      );
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: true }], async (admin) => {
        await loginAsKmsiUser(loginPage, primary, true);
        await loginPage.refreshApplication();
        await expectSavedUsername(loginPage, primary.username);
        await admin.updateConfiguredKeepMeSignedIn(primary.username, false);
        await loginPage.refreshApplication();
        if (expected === 'hide-immediately') {
          await expect(loginPage.savedUserDialog).toBeHidden();
          await expect(loginPage.usernameInput).toBeVisible();
          await expect(loginPage.savedUserDialog.getByRole('button', { name: primary.username, exact: true }))
            .toHaveCount(0);
        } else {
          await selectSavedUsernameAndVerify(loginPage, primary.username);
          await loginPage.refreshApplication();
          await expect(loginPage.savedUserDialog).toBeHidden();
          await expect(loginPage.usernameInput).toBeVisible();
          await expect(loginPage.savedUserDialog.getByRole('button', { name: primary.username, exact: true }))
            .toHaveCount(0);
        }
      });
    });

    test('Scenario 5.2 applies the approved policy when a disabled account is enabled @regression', async ({
      page,
      browser,
      loginPage,
    }) => {
      const expected = requireKmsiContract(
        'KMSI_5_2_EXPECTED',
        ['immediate', 'after-next-login'] as const,
      );
      const primary = requireKmsiAccount('PRIMARY');
      await configureKmsiUsers(page, browser, loginPage, [{ account: primary, enabled: false }], async (admin) => {
        await loginAsKmsiUser(loginPage, primary, true);
        await admin.updateConfiguredKeepMeSignedIn(primary.username, true);
        await loginPage.refreshApplication();
        if (expected === 'immediate') {
          await selectSavedUsernameAndVerify(loginPage, primary.username);
        } else {
          await expect(loginPage.savedUserDialog).toBeHidden();
          await expect(loginPage.usernameInput).toBeVisible();
          await loginAsKmsiUser(loginPage, primary, true);
          await loginPage.refreshApplication();
          await selectSavedUsernameAndVerify(loginPage, primary.username);
        }
      });
    });
  });
});