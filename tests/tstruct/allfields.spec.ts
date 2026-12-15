import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../src/fixtures/test-fixtures';
import { testData } from '../../config/test-data';
import type { AxputAllFieldsTestData } from '../../src/types/tstruct';

const tstructTestData = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'test-data/tstruct/axput-all-fields.json'),
    'utf8',
  ),
) as AxputAllFieldsTestData;

test.describe('AxPut All Fields', () => {
  test('creates one complete record from Main and Grid data @critical', async ({
    page,
    loginPage,
    tstructPage,
  }) => {
    test.setTimeout(180_000);
    const shortTextField = tstructTestData.mainFields.find(
      (field) => field.label === 'Short Text',
    );
    if (!shortTextField) {
      throw new Error('AxPut All Fields JSON does not contain the Short Text field.');
    }

    await test.step('Reuse the existing authentication', async () => {
      await loginPage.navigateToLogin();
      await loginPage.selectProject(testData.projectName);
      await loginPage.enterUsername(testData.username);
      await loginPage.clickNext();
      await loginPage.enterPassword(testData.password);
      await loginPage.clickSignin();
      await loginPage.confirmPreviousSessionSignoutIfPrompted();
      await loginPage.verifySuccessfulLogin();
      console.info('[AxPut All Fields] Authentication completed.');
    });

    await test.step('Load existing JSON test data', async () => {
      if (tstructTestData.mainFields.length === 0 && tstructTestData.gridRows.length === 0) {
        throw new Error('AxPut All Fields JSON contains no Main or Grid data.');
      }
      console.info(
        `[AxPut All Fields] Loaded JSON: ${tstructTestData.mainFields.length} Main fields, ${tstructTestData.gridRows.length} Grid rows.`,
      );
    });

    await test.step('Open AxPut All Fields add mode', async () => {
      await tstructPage.navigateToTstruct();
      await tstructPage.verifyTstructLoaded();
      await tstructPage.openAddRecord();
      console.info('[AxPut All Fields] Tstruct opened and add mode is ready.');
    });
    await test.step('Prove Short Text entry and readback', async () => {
      await tstructPage.populateField(shortTextField);
      await tstructPage.verifyFieldValue(shortTextField);
      console.info('[AxPut All Fields] Short Text value entered and read back successfully.');
    });
    await test.step('Populate Main Non-Grid DC', async () => {
      await tstructPage.populateMainDC({
        ...tstructTestData,
        mainFields: tstructTestData.mainFields.filter((field) => field !== shortTextField),
      });
      console.info('[AxPut All Fields] Main Non-Grid DC population completed.');
    });

    await test.step('Populate editable Table Field cells', async () => {
      await tstructPage.populateTableFieldFields(tstructTestData);
      console.info(
        `[AxPut All Fields] Populated ${tstructTestData.tableFieldFields.length} Table Field cells.`,
      );
    });

    await test.step('Verify Main Non-Grid DC values', async () => {
      await tstructPage.verifyMainDCValues(tstructTestData);
      await tstructPage.verifyTableFieldFields(tstructTestData);
      console.info('[AxPut All Fields] Main Non-Grid DC values verified.');
    });

    await test.step('Populate Grid DC', async () => {
      await tstructPage.identifyGridDC();
      await tstructPage.populateGridData(tstructTestData);
      console.info(`[AxPut All Fields] Populated ${tstructTestData.gridRows.length} Grid rows.`);
    });

    await test.step('Verify Main and Grid values before submission', async () => {
      await tstructPage.verifyMainAndGridValues(tstructTestData);
      await tstructPage.verifyTableFieldFields(tstructTestData);
      console.info('[AxPut All Fields] All configured Main and Grid values verified.');
    });
    await test.step('Submit and verify the complete record', async () => {
      const savedRecord = await tstructPage.submitRecord();
      console.info(
        `[AxPut All Fields] Saved one record: ${savedRecord.generatedId}, record ID ${savedRecord.recordId}.`,
      );
      console.info('[AxPut All Fields] Submit clicked once.');
      await tstructPage.verifySuccessfulSubmission();
      await expect(page).not.toHaveURL(/signin\.aspx/i);
      await tstructPage.verifyPersistedRecord(tstructTestData, savedRecord.generatedId);
      console.info('[AxPut All Fields] Submission confirmation received.');
    });
  });
});
