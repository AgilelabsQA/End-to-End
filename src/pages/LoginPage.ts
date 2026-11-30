import { expect, type Locator, type Page } from '@playwright/test';

export class LoginPage {
  readonly projectDropdown: Locator;
  readonly usernameInput: Locator;
  readonly nextButton: Locator;
  readonly passwordInput: Locator;
  readonly signinButton: Locator;
  readonly authenticatedLandingMarker: Locator;
  private readonly clearProjectButton: Locator;
  private readonly closeNotificationButton: Locator;
  private readonly existingSessionDialog: Locator;

  constructor(private readonly page: Page) {
    this.projectDropdown = page.getByRole('combobox');
    this.usernameInput = page.getByRole('textbox', { name: 'Username' });
    this.nextButton = page.getByRole('button', { name: 'Next', exact: true });
    this.passwordInput = page.getByRole('textbox', { name: 'Password' });
    this.signinButton = page.getByRole('button', { name: 'Sign In', exact: true });
    this.authenticatedLandingMarker = page.getByText('Admin Setup', { exact: true });
    this.clearProjectButton = page.getByRole('button', {
      name: 'Remove all items',
      exact: true,
    });
    this.closeNotificationButton = page.getByRole('button', { name: 'Close', exact: true });
    this.existingSessionDialog = page.getByRole('dialog', {
      name: 'Your previous session will get signed out automatically. Do you want to continue?',
    });
  }

  async navigateToLogin(): Promise<void> {
      await this.page.goto('', {
          waitUntil: 'domcontentloaded',
          timeout: 60000
       });

      await expect(this.projectDropdown).toBeVisible({
          timeout: 30000
        });

      await expect(this.usernameInput).toBeVisible({
          timeout: 30000
        });
  }

  async selectProject(projectName: string): Promise<void> {
    await this.projectDropdown.click();
    await this.page.getByRole('option', { name: projectName, exact: true }).click();
  }

  async clearProjectSelection(): Promise<void> {
    await this.projectDropdown.click();
    await this.clearProjectButton.click();
    await this.projectDropdown.press('Escape');
  }

  async enterUsername(username: string): Promise<void> {
    await this.usernameInput.fill(username);
  }

  async clickNext(): Promise<void> {
    await this.nextButton.click();
    await Promise.race([
      this.passwordInput.waitFor({ state: 'visible' }),
      this.closeNotificationButton.waitFor({ state: 'visible' }),
    ]);
  }

  async enterPassword(password: string): Promise<void> {
    await this.passwordInput.fill(password);
  }

  async clickSignin(): Promise<void> {
    await this.signinButton.click();
  }

  async confirmPreviousSessionSignoutIfPrompted(): Promise<void> {
    try {
      await this.existingSessionDialog.waitFor({ state: 'visible', timeout: 3_000 });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        return;
      }

      throw error;
    }

    await this.existingSessionDialog.getByRole('button', { name: 'Yes', exact: true }).click();
  }

  async verifySuccessfulLogin(): Promise<void> {
    await this.page.waitForURL(/\/mainnew\.aspx(?:[?#].*)?$/);
    await this.authenticatedLandingMarker.waitFor({ state: 'visible' });
  }

  validationMessage(message: string): Locator {
    return this.page.getByText(message, { exact: true });
  }

  async dismissValidationMessage(): Promise<void> {
    await this.closeNotificationButton.click();
  }
}
