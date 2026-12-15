import { test, expect } from '../../src/fixtures/test-fixtures';
import { testData } from '../../config/test-data';

test.describe('New Form Tstruct', () => {
  test('opens New Form in add mode and verifies form readiness @smoke @regression', async ({
    page,
    loginPage,
  }) => {
    const middle1Element = page.locator('iframe[name="middle1"]');
    const middle1 = page.frameLocator('iframe[name="middle1"]');

    await test.step('Authenticate with the configured QA account', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(testData.username);
      await loginPage.clickNext();
      await loginPage.enterPassword(testData.password);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await loginPage.verifySuccessfulLogin();
    });

    await test.step('Open New Form and switch from the list to add mode', async () => {
      await page
        .locator('.aside-menu')
        .getByRole('link', { name: 'format_list_bulleted New Form', exact: true })
        .click();

      await expect(middle1Element).toHaveCount(1);
      await expect(middle1Element).toHaveAttribute('src', /Entity\.aspx/i, {
        timeout: 30_000,
      });

      const addButton = middle1.getByRole('button', { name: 'add', exact: true });
      await expect(addButton).toBeVisible();
      await addButton.click();

      await expect(middle1Element).toHaveAttribute('src', /tstruct\.aspx/i, {
        timeout: 30_000,
      });
    });

    await test.step('Verify the New Form fields and grid controls', async () => {
      await expect(
        middle1.getByRole('heading', { name: 'New Form', exact: true, level: 1 }),
      ).toBeVisible();
      await expect(
        middle1.getByRole('textbox', { name: 'Employee Name', exact: true }),
      ).toBeVisible();
      await expect(
        middle1.getByRole('textbox', { name: 'Employee Age', exact: true }),
      ).toBeVisible();
      await expect(
        middle1.getByRole('textbox', { name: 'Department', exact: true }),
      ).toBeVisible();

      const gridContainer = middle1.locator('div#divDc2');
      const gridTable = gridContainer.locator('table#gridHd2');
      await expect(gridContainer).toBeVisible();
      await expect(gridTable).toBeVisible();
      await expect(
        gridTable.getByRole('textbox', { name: 'intellisense', exact: true }),
      ).toBeVisible();
    });

    await test.step('Confirm the available actions without activating them', async () => {
      const actionNames = [
        'save Submit',
        'add_circle_outline New',
        'remove Remove',
        'format_list_bulleted List',
        'task_alt Load Form',
      ];
      for (const name of actionNames) {
        await expect(
          middle1.getByRole('link', { name, exact: true }),
        ).toBeVisible();
      }
    });
  });
});
