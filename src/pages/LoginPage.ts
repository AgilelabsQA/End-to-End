import { expect, type Frame, type Locator, type Page } from '@playwright/test';

export type PasswordPolicySettings = {
  minimumLength: number;
  maximumLength: number;
  capitalCharacters: number;
  lowercaseCharacters: number;
  numericCharacters: number;
  specialCharacters: number;
  alphanumericRequired: boolean;
  otpEnabled: boolean;
};

export class LoginPage {
  readonly projectDropdown: Locator;
  readonly usernameInput: Locator;
  readonly nextButton: Locator;
  readonly passwordInput: Locator;
  readonly signinButton: Locator;
  readonly authenticatedLandingMarker: Locator;
  readonly projectSearchBox: Locator;
  readonly matchingProjectOptions: Locator;
  readonly noResultsMessage: Locator;
  readonly forgotPasswordEntry: Locator;
  readonly sendPasswordButton: Locator;
  private readonly clearProjectButton: Locator;
  private readonly closeNotificationButton: Locator;
  private readonly existingSessionDialog: Locator;
  readonly recoveryUsernameInput: Locator;
  readonly recoveryEmailInput: Locator;
  readonly existingResetPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly resetNextButton: Locator;
  readonly otpInput: Locator;
  readonly otpSaveButton: Locator;
  readonly developerStudioMenu: Locator;
  readonly configurationStudioMenu: Locator;
  readonly keepMeSignedInLoginOption: Locator;
  readonly savedUserDialog: Locator;
  readonly sessionExpiredHeading: Locator;
  readonly signedOutHeading: Locator;
  readonly loginWithAnotherUserOption: Locator;
  readonly profileMenuButton: Locator;
  readonly signOutOption: Locator;
  private readonly networkFailures: string[] = [];
  private readonly browserErrors: string[] = [];
  private readonly otpFlowNetworkEvents: string[] = [];
  private captureOtpFlowNetwork = false;
  private otpChallengeRequestedAt: number | undefined;
  private passwordResetRequestedAt: number | undefined;
  private applicationPropertiesLink: Locator | undefined;
  private kmsiConfigurationFrame: Frame | undefined;
  private kmsiStudioNavigationFrame: Frame | undefined;
  constructor(private readonly page: Page) {
    this.page.on('request', (request) => {
      if (!this.captureOtpFlowNetwork) {
        return;
      }

      if (request.method() === 'GET') {
        return;
      }
      const requestUrl = new URL(request.url());
      this.otpFlowNetworkEvents.push(`request ${request.method()} ${requestUrl.pathname}`);
    });
    this.page.on('response', (response) => {
      if (response.status() >= 400) {
        this.networkFailures.push(`${response.status()} ${response.request().method()} ${response.url()}`);
      }
      if (this.captureOtpFlowNetwork && (response.request().method() !== 'GET' || response.status() >= 400)) {
        const responseUrl = new URL(response.url());
        this.otpFlowNetworkEvents.push(
          `response ${response.status()} ${response.request().method()} ${responseUrl.pathname}`,
        );
      }
    });
    this.page.on('pageerror', (error) => {
      this.browserErrors.push(error.message);
    });
    this.page.on('console', (message) => {
      if (message.type() === 'error') {
        this.browserErrors.push(message.text());
      }
    });
    this.projectDropdown = page.getByRole('combobox');
    this.projectSearchBox = page.getByRole('searchbox', { name: 'Search', exact: true });
    this.matchingProjectOptions = page.getByRole('option');
    this.noResultsMessage = page.getByText('No results found', { exact: true });
    this.usernameInput = page.getByRole('textbox', { name: 'Username' });
    this.nextButton = page.getByRole('button', { name: 'Next', exact: true });
    this.passwordInput = page.getByRole('textbox', { name: 'Password' });
    this.signinButton = page.getByRole('button', { name: 'Sign In', exact: true });
    this.authenticatedLandingMarker = page.getByText('Admin Setup', { exact: true });
    this.forgotPasswordEntry = page.getByText('Forgot password?', { exact: true });
    this.sendPasswordButton = page.getByRole('button', {
      name: 'Send Password',
      exact: true,
    });
    this.clearProjectButton = page.getByRole('button', {
      name: 'Remove all items',
      exact: true,
    });
    this.closeNotificationButton = page.getByRole('button', { name: 'Close', exact: true });
    this.existingSessionDialog = page.getByRole('dialog', {
      name: 'Your previous session will get signed out automatically. Do you want to continue?',
    });
    this.recoveryUsernameInput = page.getByRole('textbox', { name: 'Username', exact: true });
    this.recoveryEmailInput = page.locator('#txtMl');
    this.existingResetPasswordInput = page.locator('#existingPwd');
    this.newPasswordInput = page.locator('#newPwd');
    this.confirmPasswordInput = page.locator('#confirmPwd');
    this.resetNextButton = page.getByRole('button', { name: 'Next', exact: true });
    this.otpInput = page.getByRole('textbox', { name: /OTP|Verification Code/i });
    this.otpSaveButton = page.getByRole('button', { name: /Save|Submit/i });
    this.developerStudioMenu = page.locator('#AllUserOptions');
    this.configurationStudioMenu = page.locator('#configurationStudio');
    this.keepMeSignedInLoginOption = page.getByLabel(/^Keep me sign(?:ed)? in\??$/i);
    this.savedUserDialog = page.getByRole('dialog', { name: /Select Username to Continue/ });
    this.sessionExpiredHeading = page.getByRole('heading', { name: 'Your session has expired', exact: true });
    this.signedOutHeading = page.getByRole('heading', { name: 'You have successfully signed out.', exact: true });
    this.loginWithAnotherUserOption = page.getByText('Login with another user', { exact: true });
    this.profileMenuButton = page.getByRole('button', { name: 'User profile', exact: true });
    this.signOutOption = page.getByRole('link', { name: /Sign Out$/i });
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
  async searchForProject(projectName: string): Promise<void> {
    await this.projectDropdown.click();
    await this.projectSearchBox.fill(projectName);
  }
  async closeProjectSearch(): Promise<void> {
    await this.projectDropdown.press('Escape');
  }
  async openPasswordRecoveryFromSignIn(): Promise<void> {
    await this.forgotPasswordEntry.click();
    await this.sendPasswordButton.waitFor({ state: 'visible' });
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
    if (!(await this.passwordInput.inputValue())) {
      throw new Error('The password field remained empty after entering the configured credential.');
    }
  }

  async clickSignin(): Promise<void> {
    await this.signinButton.click();
  }

  async setLoginKeepMeSignedIn(enabled: boolean): Promise<void> {
    const optionName = /^Keep me sign(?:ed)? in\??$/i;
    const checkbox = this.page.getByRole('checkbox', { name: optionName });
    const checkboxCount = await checkbox.count();
    const switchControl = this.page.getByRole('switch', { name: optionName });
    const switchCount = await switchControl.count();
    const labelCount = await this.keepMeSignedInLoginOption.count();
    if (checkboxCount > 1 || (checkboxCount === 0 && switchCount > 1) || (checkboxCount === 0 && switchCount === 0 && labelCount > 1)) {
      throw new Error('The login-screen Keep me signed in option did not resolve uniquely.');
    }

    const option = checkboxCount === 1
      ? checkbox
      : switchCount === 1
        ? switchControl
        : this.keepMeSignedInLoginOption;
    if (await option.isVisible()) {
      const inputType = await option.getAttribute('type');
      const ariaChecked = await option.getAttribute('aria-checked');
      const ariaPressed = await option.getAttribute('aria-pressed');
      const currentValue = inputType === 'checkbox'
        ? await option.isChecked()
        : ariaChecked === 'true' || ariaPressed === 'true';
      if (currentValue !== enabled) {
        if (inputType === 'checkbox') {
          if (enabled) {
            await option.check();
          } else {
            await option.uncheck();
          }
        } else {
          await option.click();
        }
      }
      return;
    }

    const pagePath = new URL(this.page.url()).pathname;
    const passwordStepVisible = await this.passwordInput.isVisible();
    throw new Error(
      `The login-screen Keep me signed in option was not visible `
      + `(path=${pagePath}; passwordStepVisible=${passwordStepVisible}; `
      + `checkboxCount=${checkboxCount}; switchCount=${switchCount}; labelCount=${labelCount}).`,
    );
  }

  async refreshApplication(): Promise<void> {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
  }

  async selectSavedUsername(username: string): Promise<void> {
    const savedUserButton = this.savedUserDialog.getByRole('button', { name: username, exact: true });
    await savedUserButton.click();
  }

  async signOutFromProfileMenu(): Promise<void> {
    if (!await this.signOutOption.isVisible()) {
      await this.profileMenuButton.click();
    }
    await this.signOutOption.waitFor({ state: 'visible', timeout: 10_000 });
    await this.signOutOption.click();
    const signOutConfirmation = this.page.getByRole('dialog', {
      name: /Do you really want to Sign Out/,
    });
    await signOutConfirmation.waitFor({ state: 'visible', timeout: 10_000 });
    await signOutConfirmation.getByRole('button', { name: 'Confirm', exact: true }).click();
  }

  async chooseLoginWithAnotherUser(): Promise<void> {
    await this.loginWithAnotherUserOption.click();
  }

  authenticatedUsernameMarker(username: string): Locator {
    return this.page.getByText(username, { exact: true });
  }

  async openUserConfigurationForUser(username: string): Promise<void> {
    if (!this.kmsiStudioNavigationFrame) {
      await this.developerStudioMenu.click();
      await this.configurationStudioMenu.click();
      this.kmsiStudioNavigationFrame = await this.findKmsiConfigurationFrame();
    }

    const navigationFrame = this.kmsiStudioNavigationFrame;
    if (!navigationFrame) {
      throw new Error('Configuration Studio User Management did not load in any rendered frame.');
    }

    let userListing = navigationFrame.getByRole('link', { name: 'User Listing', exact: true });
    if (await userListing.count() !== 1) {
      const listingButton = navigationFrame.getByRole('button', { name: 'User Listing', exact: true });
      if (await listingButton.count() === 1) {
        userListing = listingButton;
      } else {
        const listingText = navigationFrame.getByText('User Listing', { exact: true });
        if (await listingText.count() !== 1) {
          throw new Error('Could not uniquely locate the Configuration Studio User Listing navigation item.');
        }
        userListing = listingText;
      }
    }

    if (!await userListing.isVisible()) {
      const userManagementButton = navigationFrame.getByRole('button', {
        name: 'User Management',
        exact: true,
      });
      if (await userManagementButton.count() === 1) {
        await userManagementButton.click();
      } else {
        const userManagementText = navigationFrame.getByText('User Management', { exact: true });
        if (await userManagementText.count() !== 1) {
          throw new Error('Could not uniquely locate the Configuration Studio User Management navigation.');
        }
        await userManagementText.click();
      }
    }
    await userListing.waitFor({ state: 'visible', timeout: 30_000 });
    await userListing.click();

    let userListingFrame: Frame | undefined;
    let matchingUserEntry: Locator | undefined;
    const waitForUserListingFrame = async (timeout: number): Promise<void> => {
      await expect.poll(
        async () => {
        for (const frame of this.page.frames()) {
          if (new URL(frame.url()).pathname.endsWith('/iview.aspx')) {
            userListingFrame = frame;
            return true;
          }
        }
        return false;
        },
        {
          timeout,
          message: 'Configuration Studio User Listing did not create its records frame.',
        },
      ).toBe(true);
    };
    try {
      await waitForUserListingFrame(15_000);
    } catch (error) {
      if (!(error instanceof Error) || !/timeout/i.test(error.message)) {
        throw error;
      }
      console.log('[KMSI] User Listing frame did not load on the first attempt; retrying navigation.');
      await userListing.click();
      await waitForUserListingFrame(30_000);
    }
    if (!userListingFrame) {
      throw new Error('Configuration Studio User Listing loaded without a records frame.');
    }

    this.kmsiConfigurationFrame = userListingFrame;
    await expect.poll(
      () => userListingFrame!.getByRole('link').count(),
      {
        timeout: 15_000,
        message: 'Configuration Studio User Listing did not finish loading its account records.',
      },
    ).toBeGreaterThan(2);
    console.log(
      `[KMSI] Records frame ${new URL(userListingFrame.url()).pathname} loaded; `
      + `rows=${await userListingFrame.getByRole('row').count()}, `
      + `usernameTextMatches=${await userListingFrame.getByText(username, { exact: true }).count()}.`,
    );
    if (!matchingUserEntry) {
      const searchBox = userListingFrame.getByRole('searchbox');
      if (await searchBox.count() === 1) {
        await searchBox.fill(username);
        const searchButton = userListingFrame.getByRole('button', { name: /search|go/i });
        if (await searchButton.count() === 1) {
          await searchButton.click();
        } else {
          await searchBox.press('Enter');
        }
      }
    }

    const userGridCell = userListingFrame.getByRole('gridcell', { name: username, exact: true });
    const userTableCell = userListingFrame.getByRole('cell', { name: username, exact: true });
    const userLink = userListingFrame.getByRole('link', { name: username, exact: true });
    const exactUsername = userListingFrame.getByText(username, { exact: true });
    const partialUsername = userListingFrame.getByText(username, { exact: false });
    const userRow = userListingFrame.getByRole('row').filter({ hasText: username });
    const userEntries = [userLink, exactUsername, userGridCell, userTableCell, userRow, partialUsername];
    for (let pageNumber = 0; pageNumber < 100; pageNumber += 1) {
      if (!matchingUserEntry) {
        for (const entry of userEntries) {
          const entryCount = await entry.count();
          if (entryCount === 1) {
            matchingUserEntry = entry;
            console.log(`[KMSI] Found a unique account record on listing page ${pageNumber + 1}.`);
            break;
          }
        }
      }
      if (matchingUserEntry) {
        break;
      }
      if (pageNumber === 0) {
        console.log(
          `[KMSI] Account not found on the current listing page; `
          + `rows=${await userListingFrame.getByRole('row').count()}, `
          + `nextButtons=${await userListingFrame.getByRole('button', { name: /next/i }).count()}, `
          + `nextLinks=${await userListingFrame.getByRole('link', { name: /next/i }).count()}.`,
        );
      }

      const nextPageButton = userListingFrame.getByRole('button', { name: /next/i });
      if (await nextPageButton.count() === 1) {
        if (await nextPageButton.isDisabled()) {
          break;
        }
        const currentRows = await userListingFrame.getByRole('row').allTextContents();
        await nextPageButton.click();
        await expect.poll(() => userListingFrame!.getByRole('row').allTextContents()).not.toEqual(currentRows);
        continue;
      }

      const nextPageLink = userListingFrame.getByRole('link', { name: /next/i });
      if (await nextPageLink.count() !== 1 || await nextPageLink.getAttribute('aria-disabled') === 'true') {
        break;
      }
      const currentRows = await userListingFrame.getByRole('row').allTextContents();
      await nextPageLink.click();
      await expect.poll(() => userListingFrame!.getByRole('row').allTextContents()).not.toEqual(currentRows);
      if (await exactUsername.count() === 1 && await exactUsername.isVisible()) {
        matchingUserEntry = exactUsername;
      } else if (await partialUsername.count() === 1 && await partialUsername.isVisible()) {
        matchingUserEntry = partialUsername;
      }
    }

    if (!matchingUserEntry) {
      const frameDiagnostics = await Promise.all(this.page.frames().map(async (frame) => ({
        path: new URL(frame.url()).pathname,
        name: frame.name(),
        rows: await frame.getByRole('row').count(),
        exactTargetText: await frame.getByText(username, { exact: true }).count(),
        partialTargetText: await frame.getByText(username, { exact: false }).count(),
        buttons: await frame.getByRole('button').count(),
        links: await frame.getByRole('link').count(),
      })));
      throw new Error(
        `Configuration Studio did not find one accessible User Listing record for "${username}" `
        + `after checking up to 100 pages; exactText=${await exactUsername.count()}, `
        + `partialText=${await partialUsername.count()}, rows=${await userRow.count()}, `
        + `gridCells=${await userGridCell.count()}, cells=${await userTableCell.count()}, `
        + `links=${await userLink.count()}; frames=${JSON.stringify(frameDiagnostics)}.`,
      );
    }
    await matchingUserEntry.click();

    let settingFrame: Frame | undefined;
    await expect.poll(
      async () => {
        for (const frame of this.page.frames()) {
          const settingLabel = frame.getByText('Keep me signed in', { exact: true });
          for (const label of await settingLabel.all()) {
            if (await label.isVisible()) {
              settingFrame = frame;
              return true;
            }
          }
        }
        return false;
      },
      {
        timeout: 30_000,
        message: 'User Configuration did not display the Keep me signed in setting.',
      },
    ).toBe(true).catch(async (error: unknown) => {
      if (!(error instanceof Error) || !/timeout/i.test(error.message)) {
        throw error;
      }
      const frameDiagnostics = await Promise.all(this.page.frames().map(async (frame) => ({
        path: new URL(frame.url()).pathname,
        name: frame.name(),
        configurationLabels: await frame.getByText(/user configuration|keep me signed in|submit/i).allTextContents(),
        tabs: await frame.getByRole('tab').allTextContents(),
        checkboxes: await frame.getByRole('checkbox').count(),
        switches: await frame.getByRole('switch').count(),
        inputs: await frame.locator('input').count(),
      })));
      throw new Error(
        `User Configuration did not display the Keep me signed in setting. `
        + `frames=${JSON.stringify(frameDiagnostics)}.`,
      );
    });
    if (!settingFrame) {
      throw new Error('User Configuration did not expose a frame containing the Keep me signed in setting.');
    }

    this.kmsiConfigurationFrame = settingFrame;
    await (await this.configuredKeepMeSignedInLocator(settingFrame))
      .waitFor({ state: 'visible', timeout: 30_000 });
  }

  async readConfiguredKeepMeSignedIn(): Promise<boolean> {
    const configurationFrame = this.kmsiConfigurationFrame;
    if (!configurationFrame) {
      throw new Error('Open a user in Configuration Studio before reading its Keep me signed in setting.');
    }

    const setting = await this.configuredKeepMeSignedInLocator(configurationFrame);
    const inputType = await setting.getAttribute('type');
    if (inputType === 'checkbox') {
      return setting.isChecked();
    }

    const ariaChecked = await setting.getAttribute('aria-checked');
    if (ariaChecked === 'true' || ariaChecked === 'false') {
      return ariaChecked === 'true';
    }

    throw new Error('The User Configuration Keep me signed in control is not an accessible checkbox or switch.');
  }

  async setConfiguredKeepMeSignedIn(enabled: boolean): Promise<void> {
    const configurationFrame = this.kmsiConfigurationFrame;
    if (!configurationFrame) {
      throw new Error('Open a user in Configuration Studio before changing its Keep me signed in setting.');
    }

    const setting = await this.configuredKeepMeSignedInLocator(configurationFrame);
    const currentValue = await this.readConfiguredKeepMeSignedIn();
    if (currentValue === enabled) {
      return;
    }

    const inputType = await setting.getAttribute('type');
    if (inputType === 'checkbox') {
      if (enabled) {
        await setting.check();
      } else {
        await setting.uncheck();
      }
    } else {
      await setting.click();
    }
  }

  async submitUserConfiguration(): Promise<void> {
    const configurationFrame = this.kmsiConfigurationFrame;
    if (!configurationFrame) {
      throw new Error('Open a user in Configuration Studio before submitting its configuration.');
    }

    const submitButtons = configurationFrame.getByRole('button', { name: /submit/i });
    const submitButtonCount = await submitButtons.count();
    if (submitButtonCount === 1) {
      await submitButtons.click();
      return;
    }

    const submitLinks = configurationFrame.getByRole('link', { name: /submit/i });
    if (await submitLinks.count() === 1) {
      await submitLinks.click();
      return;
    }

    const visibleSubmitTexts: Locator[] = [];
    for (const submitText of await configurationFrame.getByText('Submit', { exact: true }).all()) {
      if (await submitText.isVisible()) {
        visibleSubmitTexts.push(submitText);
      }
    }
    if (visibleSubmitTexts.length === 1) {
      await visibleSubmitTexts[0].click();
      return;
    }

    throw new Error(
      'Could not uniquely locate the User Configuration Submit control. '
      + `submitButtons=${submitButtonCount}; submitLinks=${await submitLinks.count()}; `
      + `visibleSubmitTexts=${visibleSubmitTexts.length}.`,
    );
  }

  async updateConfiguredKeepMeSignedIn(username: string, enabled: boolean): Promise<void> {
    await this.openUserConfigurationForUser(username);
    await this.setConfiguredKeepMeSignedIn(enabled);
    await this.submitUserConfiguration();
    await this.openUserConfigurationForUser(username);
    const persistedValue = await this.readConfiguredKeepMeSignedIn();
    if (persistedValue !== enabled) {
      throw new Error(
        `Configuration Studio did not persist Keep me signed in=${enabled} for "${username}".`,
      );
    }
  }

  private async configuredKeepMeSignedInLocator(configurationFrame: Frame): Promise<Locator> {
    const roleSwitch = configurationFrame.getByRole('switch', {
      name: 'Keep me signed in',
      exact: true,
    });
    if (await roleSwitch.count() === 1) {
      return roleSwitch;
    }

    const roleCheckbox = configurationFrame.getByRole('checkbox', {
      name: 'Keep me signed in',
      exact: true,
    });
    if (await roleCheckbox.count() === 1) {
      return roleCheckbox;
    }

    const labeledSetting = configurationFrame.getByLabel('Keep me signed in', { exact: true });
    if (await labeledSetting.count() === 1) {
      return labeledSetting;
    }
    throw new Error('Could not uniquely locate the User Configuration Keep me signed in control.');
  }

  private async findKmsiConfigurationFrame(): Promise<Frame> {
    let matchedFrame: Frame | undefined;
    await expect.poll(
      async () => {
        for (const frame of this.page.frames()) {
          if (await frame.getByText('User Management', { exact: true }).count() > 0) {
            matchedFrame = frame;
            return true;
          }
        }
        return false;
      },
      {
        timeout: 30_000,
        message: 'Configuration Studio User Management did not appear in the page or its frames.',
      },
    ).toBe(true);

    if (!matchedFrame) {
      throw new Error('Configuration Studio User Management did not load in any rendered frame.');
    }
    return matchedFrame;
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
    const trackingOtpVerification = this.captureOtpFlowNetwork;
    let authenticated = false;
    try {
      await this.page.waitForURL(/\/mainnew\.aspx(?:[?#].*)?$/);
      await this.authenticatedLandingMarker.waitFor({ state: 'visible' });
      authenticated = true;
    } finally {
      if (trackingOtpVerification) {
        this.captureOtpFlowNetwork = false;
        console.log(`[OTP flow] OTP verification result: ${authenticated ? 'authenticated' : 'not authenticated'}.`);
        console.log(
          this.otpFlowNetworkEvents.length > 0
            ? `[OTP flow] Verification requests/responses: ${this.otpFlowNetworkEvents.join(' | ')}`
            : '[OTP flow] No application request/response was observed during OTP verification.',
        );
      }
    }
  }

  async verifyPasswordResetCompleted(): Promise<void> {
    const trackingOtpVerification = this.captureOtpFlowNetwork;
    let resetCompleted = false;
    try {
      await expect(this.page).toHaveURL(/\/signin\.aspx(?:[?#].*)?$/i);
      await expect(this.usernameInput).toBeVisible();
      resetCompleted = true;
      console.log('[OTP flow] Password reset completed; application returned to the sign-in page.');
    } finally {
      if (trackingOtpVerification) {
        this.captureOtpFlowNetwork = false;
        console.log(`[OTP flow] OTP verification result: ${resetCompleted ? 'accepted' : 'not confirmed'}.`);
        console.log(
          this.otpFlowNetworkEvents.length > 0
            ? `[OTP flow] Verification requests/responses: ${this.otpFlowNetworkEvents.join(' | ')}`
            : '[OTP flow] No application request/response was observed during OTP verification.',
        );
      }
    }
  }

  validationMessage(message: string): Locator {
    return this.page.getByText(message, { exact: true });
  }

  async dismissValidationMessage(): Promise<void> {
    await this.closeNotificationButton.click();
  }

  async enterRecoveryCredentials(username: string, email: string): Promise<void> {
    await expect(this.recoveryUsernameInput).toHaveValue(username);
    await expect.poll(
      () => this.recoveryEmailInput.inputValue(),
      { timeout: 15_000, message: 'The registered recovery email did not load.' },
    ).not.toBe('');
    const registeredEmail = await this.recoveryEmailInput.inputValue();
    const emailPattern = new RegExp(
      `^${registeredEmail.toLowerCase().split('*').map((part) =>
        part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      ).join('.*')}$`,
    );
    if (!registeredEmail || !emailPattern.test(email.toLowerCase())) {
      throw new Error('The recovery form email does not match the configured Outlook mailbox.');
    }
    console.log('[OTP flow] Recovery form recipient matches the configured Outlook mailbox.');
  }

  async sendPasswordReset(): Promise<void> {
    this.passwordResetRequestedAt = Date.now();
    console.log('[Mail lookup] Password-reset email request submitted.');
    await this.sendPasswordButton.click();
  }

  async enterResetPasswords(existingPassword: string, newPassword: string): Promise<void> {
    await this.existingResetPasswordInput.fill(existingPassword);
    await this.newPasswordInput.fill(newPassword);
    await this.confirmPasswordInput.fill(newPassword);
  }

  async submitResetPassword(): Promise<void> {
    this.otpFlowNetworkEvents.length = 0;
    this.captureOtpFlowNetwork = true;
    this.otpChallengeRequestedAt = Date.now();
    console.log('[OTP flow] Password-change submission started.');
    await this.resetNextButton.click();
  }

  async enterOtp(otp: string): Promise<void> {
    await this.otpInput.fill(otp);
  }

  async submitOtp(): Promise<void> {
    this.otpFlowNetworkEvents.length = 0;
    this.captureOtpFlowNetwork = true;
    console.log('[OTP flow] Submitting the retrieved code; code value is redacted.');
    await this.otpSaveButton.click();
  }

  async captureNavigationDiagnostics(stage: 'developer-studio' | 'configuration-studio' | 'redirect-page'): Promise<string> {
    const urlBefore = this.page.url();
    await this.page.screenshot({
      path: `test-results/diagnostics-${stage}.png`,
      fullPage: true,
    });

    const pageSource = await this.page.content();
    const visibleText = await this.page.locator('body').innerText();
    const frames = await Promise.all(this.page.frames().map(async (frame) => {
      const frameText = await frame.locator('body').innerText().catch(() => '');
      const matches = await frame.locator('body').evaluate((body) => {
        const pattern = /application properties|password|policy|configuration|setting/i;
        return [...body.querySelectorAll('a,button,input,select,[role],[onclick],[data-test-id],[id]')]
          .filter((element) => pattern.test(
            `${element.textContent || ''} ${element.id || ''} ${
              typeof element.className === 'string' ? element.className : ''
            } ${element.getAttribute('title') || ''} ${element.getAttribute('aria-label') || ''}`,
          ))
          .slice(0, 200)
          .map((element) => ({
            tag: element.tagName,
            id: element.id,
            cls: typeof element.className === 'string' ? element.className : '',
            text: (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 200),
            title: element.getAttribute('title'),
            aria: element.getAttribute('aria-label'),
            role: element.getAttribute('role'),
            href: element instanceof HTMLAnchorElement ? element.href : null,
            onclick: element.getAttribute('onclick'),
          }));
      }).catch(() => []);
      return {
        url: frame.url(),
        name: frame.name(),
        visibleText: frameText.slice(0, 5000),
        matches,
      };
    }));

    const diagnostic = [
      `stage=${stage}`,
      `url=${urlBefore}`,
      `visibleError=${visibleText.slice(0, 4000).replace(/\s+/g, ' ').trim()}`,
      `frames=${JSON.stringify(frames)}`,
      `networkFailures=${JSON.stringify(this.networkFailures)}`,
      `browserErrors=${JSON.stringify(this.browserErrors)}`,
      `pageSource=${pageSource.slice(0, 12000)}`,
    ].join('\n');

    console.log(diagnostic);
    return diagnostic;
  }

  async verifyConfigurationStudioAccess(): Promise<void> {
    await this.captureNavigationDiagnostics('developer-studio');

    const urlBefore = this.page.url();
    await this.developerStudioMenu.click({ timeout: 30_000 });
    await this.captureNavigationDiagnostics('configuration-studio');

    if (this.page.url().includes('AxCustomError.aspx')) {
      await this.captureNavigationDiagnostics('redirect-page');
      const visibleError = (await this.page.locator('body').innerText()).replace(/\s+/g, ' ').trim();
      throw new Error(
        `Environment issue: navigation redirected to AxCustomError.aspx. ` +
        `URL before=${urlBefore}; URL after=${this.page.url()}; Visible page text=${visibleError}`,
      );
    }

    await this.configurationStudioMenu.click({ timeout: 30_000 });
    await this.captureNavigationDiagnostics('configuration-studio');

    const frameMatches: Array<{ url: string; count: number }> = [];
    let applicationPropertiesLocator: Locator | undefined;
    for (const frame of this.page.frames()) {
      const count = await frame.getByText('Application Properties', { exact: true }).count();
      frameMatches.push({ url: frame.url(), count });
      if (count > 0) {
        applicationPropertiesLocator = frame.getByText('Application Properties', { exact: true }).first();
      }
    }

    if (!applicationPropertiesLocator) {
      throw new Error(
        'Environment issue: Application Properties was not rendered in the main page or any frame. ' +
        `Frame matches=${JSON.stringify(frameMatches)}.`,
      );
    }

    this.applicationPropertiesLink = applicationPropertiesLocator;
    await applicationPropertiesLocator.click({ timeout: 30_000 });
    await this.captureNavigationDiagnostics('redirect-page');
  }

  async readPasswordPolicySettings(): Promise<PasswordPolicySettings> {
    let policyFrame: Frame | undefined;
    const findPolicyFrame = async (): Promise<Frame | undefined> => {
      for (const frame of this.page.frames()) {
        const frameText = await frame.locator('body').innerText().catch(() => '');
        if (/Axpert Properties/i.test(frameText) && /Password Policy Settings/i.test(frameText)) {
          return frame;
        }
      }
      return undefined;
    };

    await expect.poll(async () => {
      policyFrame = await findPolicyFrame();
      return policyFrame !== undefined;
    }, { timeout: 10_000 }).toBe(true).catch(async (error: unknown) => {
      if (!(error instanceof Error) || !/timeout/i.test(error.message) || !this.applicationPropertiesLink) {
        throw error;
      }
      await this.applicationPropertiesLink.click({ timeout: 30_000 });
      await expect.poll(async () => {
        policyFrame = await findPolicyFrame();
        return policyFrame !== undefined;
      }, { timeout: 30_000 }).toBe(true);
    });

    if (!policyFrame) {
      throw new Error('Password Policy Settings did not load in any rendered frame.');
    }
    const activePolicyFrame = policyFrame;

    const policyTab = activePolicyFrame.getByText('Password Policy Settings', { exact: true }).first();
    await policyTab.click();
    await expect(activePolicyFrame.getByLabel('Minimum No. of Password characters', { exact: true }))
      .toBeVisible({ timeout: 30_000 });

    const readCount = async (label: string): Promise<number> => {
      const value = await activePolicyFrame.getByLabel(label, { exact: true }).inputValue();
      if (value.trim() === '') {
        return 0;
      }

      const count = Number(value);
      if (!Number.isInteger(count) || count < 0) {
        throw new Error(`Invalid password policy count for "${label}".`);
      }
      return count;
    };

    const minimumLength = await readCount('Minimum No. of Password characters');
    const maximumLength = await readCount('Maximum No. of Password characters');
    if (maximumLength === 0 || minimumLength > maximumLength) {
      throw new Error('Password Policy Settings contains invalid minimum or maximum length values.');
    }

    return {
      minimumLength,
      maximumLength,
      capitalCharacters: await readCount('No. of Capital characters'),
      lowercaseCharacters: await readCount('No. of Small characters'),
      numericCharacters: await readCount('No. of Numeric'),
      specialCharacters: await readCount('No. of Special characters'),
      alphanumericRequired: await activePolicyFrame
        .getByLabel('Password must contain alphanumeric characters', { exact: true })
        .isChecked(),
      otpEnabled: await activePolicyFrame.getByLabel('OTP authentication', { exact: true }).isChecked(),
    };
  }

  async readPasswordPolicyField(label: string): Promise<string> {
    let policyFrame: Frame | undefined;
    for (const frame of this.page.frames()) {
      const frameText = await frame.locator('body').innerText().catch(() => '');
      if (/Axpert Properties/i.test(frameText) && /Password Policy Settings/i.test(frameText)) {
        policyFrame = frame;
        break;
      }
    }

    if (!policyFrame) {
      throw new Error('Password Policy Settings must be open before reading an additional policy field.');
    }

    const field = policyFrame.getByLabel(label, { exact: true });
    await expect(field).toBeVisible({ timeout: 30_000 });
    const type = await field.getAttribute('type');
    const role = await field.getAttribute('role');
    if (type?.toLowerCase() === 'checkbox' || role === 'checkbox') {
      return String(await field.isChecked());
    }

    return field.inputValue();
  }

  async retrieveOutlookText(subjectKeyword: string, secretPattern: RegExp): Promise<string> {
    const isOtpLookup = /otp|verification|sign-in code/i.test(subjectKeyword);
    if (isOtpLookup) {
      this.captureOtpFlowNetwork = false;
      const appPath = new URL(this.page.url()).pathname;
      const challengeVisible = await this.otpInput.isVisible();
      console.log(
        `[OTP flow] App checkpoint: path=${appPath}; challengeVisible=${challengeVisible}; `
        + `networkEvents=${this.otpFlowNetworkEvents.length}`,
      );
      if (this.otpFlowNetworkEvents.length > 0) {
        console.log(`[OTP flow] App requests/responses: ${this.otpFlowNetworkEvents.join(' | ')}`);
      } else {
        console.log('[OTP flow] No application request/response was observed after password submission.');
      }
    } else {
      console.log(`[Mail lookup] Starting Outlook lookup for ${subjectKeyword}.`);
    }

    const outlookUrl = process.env.OUTLOOK_URL ?? 'https://outlook.office.com/mail/';
    const outlookPage = await this.page.context().newPage();
    try {
      await outlookPage.goto(outlookUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

      const outlookEmailInput = outlookPage.getByRole('textbox', {
        name: /email|username|sign in/i,
      });
      const outlookPasswordInput = outlookPage.getByRole('textbox', { name: /password/i });
      const search = outlookPage.getByRole('combobox', {
        name: 'Search for email, meetings, files and more.',
      });
      await expect.poll(
        async () => (await outlookEmailInput.isVisible())
          || (await outlookPasswordInput.isVisible())
          || (await search.isVisible()),
        { timeout: 60_000, message: 'Outlook did not show a sign-in form or the authenticated mailbox.' },
      ).toBe(true);

      if (!(await search.isVisible())) {
        if (await outlookEmailInput.isVisible()) {
          await outlookEmailInput.fill(process.env.OUTLOOK_USERNAME ?? '');
          await outlookPage.getByRole('button', { name: /Next|Sign in/i }).click();
        }

        await expect(outlookPasswordInput).toBeVisible({ timeout: 30000 });
        await outlookPasswordInput.fill(process.env.OUTLOOK_PASSWORD ?? '');
        await outlookPage.getByRole('button', { name: /Sign in|Submit/i }).click();
      }

      const staySignedInPrompt = outlookPage.getByRole('heading', {
        name: 'Stay signed in?',
        exact: true,
      });
      await expect.poll(
        async () => (await staySignedInPrompt.isVisible()) || (await search.isVisible()),
        { timeout: 30_000, message: 'Outlook did not show the mailbox or stay-signed-in prompt.' },
      ).toBe(true);

      if (await staySignedInPrompt.isVisible()) {
        await outlookPage.getByRole('button', { name: 'No', exact: true }).click();
      }

      await expect(search).toBeVisible({ timeout: 60000 });
      const configuredMailbox = process.env.OUTLOOK_USERNAME;
      if (!configuredMailbox) {
        throw new Error('Missing required environment variable: OUTLOOK_USERNAME.');
      }
      const mailboxTreeItem = outlookPage.getByRole(
        'treeitem',
        { name: new RegExp(configuredMailbox.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      );
      await expect(mailboxTreeItem).toBeVisible({ timeout: 15_000 });
      console.log('[Mail lookup] Outlook account verified against the configured recovery mailbox.');

      const folderChecks = [
        {
          name: 'Inbox',
          locator: outlookPage.getByRole('treeitem', { name: /^Inbox selected(?:\s|$)/i }),
        },
        {
          name: 'Junk Email',
          locator: outlookPage.getByRole('treeitem', { name: 'Junk Email', exact: true }),
        },
        {
          name: 'Archive',
          locator: outlookPage.getByRole('treeitem', { name: 'Archive', exact: true }),
        },
      ];
      const queries = isOtpLookup
        ? ['OTP', 'code']
        : [subjectKeyword];
      const candidatePattern = isOtpLookup
        ? /OTP|one[- ]time|verification|sign[ -]?in code|security code|authentication code|passcode/i
        : new RegExp(subjectKeyword, 'i');
      const isFreshMessage = async (message: Locator): Promise<boolean> => {
        const requestedAt = isOtpLookup
          ? this.otpChallengeRequestedAt
          : this.passwordResetRequestedAt;
        if (requestedAt === undefined) {
          return true;
        }

        const label = `${await message.getAttribute('aria-label') ?? ''} ${await message.innerText()}`;
        const time = label.match(/\b(\d{1,2}):(\d{2})\s*(AM|PM)\b/i);
        if (!time) {
          return false;
        }

        let hours = Number(time[1]) % 12;
        if (time[3].toUpperCase() === 'PM') {
          hours += 12;
        }
        const now = new Date();
        const receivedAt = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          hours,
          Number(time[2]),
        );
        if (receivedAt.getTime() > now.getTime() + 5 * 60_000) {
          receivedAt.setDate(receivedAt.getDate() - 1);
        }
        return receivedAt.getTime() >= requestedAt - 2 * 60_000
          && receivedAt.getTime() <= now.getTime() + 5 * 60_000;
      };
      const visitedFolders: string[] = [];
      const searchedQueries: string[] = [];
      const messageOptions = outlookPage.getByRole('option');
      let candidate: Locator | undefined;
      let candidateFolder = '';
      let candidateQuery = '';

      for (const folder of folderChecks) {
        if (folder.name !== 'Inbox') {
          await expect(folder.locator).toBeVisible({ timeout: 15_000 });
          await folder.locator.click();
          await expect(search).toBeVisible({ timeout: 15_000 });
        }
        visitedFolders.push(folder.name);
        console.log(`[Mail lookup] Checking Outlook folder: ${folder.name}.`);

        for (const query of queries) {
          searchedQueries.push(query);
          await expect(search).toBeVisible({ timeout: 10_000 });
          await search.fill(query, { timeout: 10_000 });
          await search.press('Enter', { timeout: 10_000 });
          const matchingOptions = messageOptions.filter({ hasText: candidatePattern });
          let freshCandidate: Locator | undefined;

          try {
            await expect.poll(
              async () => {
                for (const message of (await matchingOptions.all()).slice(0, 20)) {
                  if (await isFreshMessage(message)) {
                    freshCandidate = message;
                    return true;
                  }
                }
                return false;
              },
              {
                timeout: 15_000,
                intervals: [1_000, 2_000, 3_000],
                message: `Waiting for a fresh ${subjectKeyword} email in ${folder.name}.`,
              },
            ).toBe(true);
          } catch (error) {
            if (!(error instanceof Error) || error.name !== 'TimeoutError') {
              throw error;
            }
            console.log(
              `[Mail lookup] No fresh matching ${subjectKeyword} email found in ${folder.name} `
              + `for query "${query}".`,
            );
            continue;
          }

          if (!freshCandidate) {
            throw new Error('Outlook reported a fresh matching message but no candidate was retained.');
          }
          candidate = freshCandidate;
          candidateFolder = folder.name;
          candidateQuery = query;
          console.log(
            `[Mail lookup] Matching message found in ${candidateFolder} for query "${candidateQuery}".`,
          );
          break;
        }

        if (candidate) {
          break;
        }
      }

      if (!candidate) {
        throw new Error(
          `[${isOtpLookup ? 'OTP flow' : 'Mail lookup'}] No matching ${subjectKeyword} email was found. `
          + `Checked folders: ${visitedFolders.join(', ')}. `
          + `Search terms: ${[...new Set(searchedQueries)].join(', ')}.`,
        );
      }

      await candidate.click();
      const mailBody = outlookPage.getByRole('main', { name: 'Reading Pane' });
      await expect.poll(
        async () => {
          const bodyText = await mailBody.innerText();
          return bodyText.match(secretPattern) !== null
            && (!isOtpLookup || candidatePattern.test(bodyText));
        },
        {
          timeout: 30_000,
          message: `The ${subjectKeyword} email opened, but its body did not match the expected credential format.`,
        },
      ).toBe(true);
      const mailText = await mailBody.innerText();
      const match = mailText.match(secretPattern);
      const secret = match?.[1] ?? match?.[2];
      if (!secret) {
        throw new Error(`Could not retrieve the current ${subjectKeyword} credential from Outlook.`);
      }
      if (isOtpLookup) {
        const headings = await mailBody.getByRole('heading').allTextContents();
        const subject = headings.find((heading) => candidatePattern.test(heading.trim()))?.trim()
          ?? headings.find((heading) => heading.trim().length > 0)?.trim()
          ?? 'subject unavailable';
        console.log(`[OTP flow] Opened email subject: ${subject.replace(/\b\d{4,8}\b/g, '[redacted]')}.`);
      }
      console.log(`[Mail lookup] Retrieved matching ${subjectKeyword} email from ${candidateFolder}.`);
      return secret;
    } finally {
      await outlookPage.close();
    }
  }
}
