import { test, expect } from '../../src/fixtures/test-fixtures';
import { testData } from '../../config/test-data';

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
});