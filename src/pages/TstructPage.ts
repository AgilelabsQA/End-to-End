import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test';
import type {
  AxputAllFieldsTestData,
  TstructFieldType,
  TstructFieldValue,
} from '../types/tstruct';

function canonicalTime(value: string): string {
  const twelveHour = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (twelveHour) {
    let hour = Number(twelveHour[1]);
    if (twelveHour[3].toUpperCase() === 'PM' && hour < 12) {
      hour += 12;
    } else if (twelveHour[3].toUpperCase() === 'AM' && hour === 12) {
      hour = 0;
    }
    return `${String(hour).padStart(2, '0')}:${twelveHour[2]}`;
  }

  const twentyFourHour = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (twentyFourHour) {
    return `${twentyFourHour[1]}:${twentyFourHour[2]}`;
  }

  throw new Error(`Unsupported time value "${value}".`);
}

function timeToken(value: string): string | null {
  const match = value.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/);
  return match ? `${match[1]}:${match[2]}${match[3] ? `:${match[3]}` : ''}` : null;
}

const guidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class TstructPage {
  readonly heading: Locator;
  readonly addButton: Locator;
  readonly submitButton: Locator;
  private form: FrameLocator | null;

  constructor(private readonly page: Page) {
    this.heading = page.getByText('AxPut All Fields', { exact: true });
    this.addButton = page.getByRole('button', { name: 'add', exact: true });
    this.submitButton = page.getByRole('button', { name: /save|submit/i });
    this.form = null;
  }

  async navigateToTstruct(): Promise<void> {
    const axputLink = this.page.getByRole('link', { name: /AxPut All Fields/i });
    await expect(axputLink).toBeVisible({ timeout: 30_000 });
    await axputLink.click();

    await expect(this.page.locator('iframe[src*="Entity.aspx"]')).toBeAttached({
      timeout: 60_000,
    });
    const formFrame = this.page.locator('iframe[name="middle1"]');
    await expect(formFrame).toHaveCount(1);
    this.form = this.page.frameLocator('iframe[name="middle1"]');
    await expect(this.form.getByText('AxPut All Fields', { exact: true })).toBeVisible({
      timeout: 60_000,
    });
  }

  async verifyTstructLoaded(): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    await expect(this.form.getByText('AxPut All Fields', { exact: true })).toBeVisible({
      timeout: 30_000,
    });
  }

  async openAddRecord(): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    const addButton = this.form.locator('button[onclick*="openNewTstruct"]');
    await expect(addButton).toHaveCount(1, { timeout: 30_000 });
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(this.page.locator('iframe[name="middle1"]')).toHaveAttribute(
      'src',
      /tstruct\.aspx/i,
      { timeout: 30_000 },
    );
    await expect(this.form.getByRole('link', { name: /Submit/i })).toBeVisible({
      timeout: 30_000,
    });
    await expect(this.form.locator('#shorttext_ng000F1')).toBeVisible();
    console.info(
      '[AxPut All Fields] Add mode verified: middle1 is tstruct.aspx and Submit plus Short Text are visible.',
    );
  }

  async populateField(field: TstructFieldValue): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    if (field.type === 'timestamp') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.chooseTimestamp(control, field);
      return;
    }

    if (field.type === 'dynamicSelect') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.chooseEnabledOption(control, field);
      return;
    }

    if (field.type === 'multiSelect' || field.type === 'checklist') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.chooseEnabledOptions(control, field);
      return;
    }

    if (field.type === 'richText') {
      const editor = await this.richTextEditor(field);
      await expect(editor).toBeVisible({ timeout: 10_000 });
      await editor.fill(String(field.value));
      await expect(editor).toHaveText(String(field.value));
      return;
    }

    if (field.type === 'guid') {
      const control = field.fieldName
        ? await this.fieldControlByName(this.form, field.fieldName)
        : this.form.getByLabel(field.label, { exact: true }).first();
      await this.populateGuidControl(control, field);
      return;
    }

    if (field.type === 'checkbox') {
      const control = this.form.getByRole('checkbox', { name: field.label, exact: true });
      await expect(control).toBeVisible({ timeout: 10_000 });
      if (field.value) {
        await control.check();
      } else {
        await control.uncheck();
      }
      return;
    }

    if (field.type === 'radio') {
      const control = await this.radioControl(field);
      await expect(control).toBeVisible({ timeout: 10_000 });
      await control.check();
      await expect(control).toBeChecked();
      return;
    }

    if (field.type === 'select') {
      const control = this.form
        .getByLabel(field.label, { exact: true })
        .first();
      await expect(control).toBeVisible({ timeout: 10_000 });
      await control.selectOption({ label: field.option ?? String(field.value) });
      return;
    }

    const control =
      field.label === 'Table Field'
        ? this.form.locator('#table_ng000F1')
        : this.form.getByRole('textbox', { name: field.label, exact: true }).first();
    await expect(control).toBeVisible({ timeout: 10_000 });
    if (field.label === 'Time') {
      await this.setTimeControlValue(control, String(field.value), field.label);
      return;
    }
    if (field.type === 'text') {
      await control.fill('');
      await control.pressSequentially(String(field.value));
    } else {
      await control.fill(String(field.value));
    }
    if (field.label === 'Short Text') {
      await expect(control).toHaveValue(String(field.value));
    }
  }

  async populateMainDC(data: AxputAllFieldsTestData): Promise<void> {
    for (const field of data.mainFields) {
      await this.populateField(field);
    }
  }

  async populateTableFieldFields(data: AxputAllFieldsTestData): Promise<void> {
    for (const field of data.tableFieldFields) {
      const control = this.tableFieldControl(field.label);
      await expect(control).toBeVisible({ timeout: 10_000 });
      if (field.type === 'dynamicSelect') {
        await this.chooseEnabledOption(control, field);
      } else {
        await control.fill(String(field.value));
        await expect(control).toHaveValue(String(field.value));
      }
    }
  }

  async verifyTableFieldFields(data: AxputAllFieldsTestData): Promise<void> {
    for (const field of data.tableFieldFields) {
      const control = this.tableFieldControl(field.label);
      if (field.type === 'dynamicSelect') {
        await this.verifyDynamicSelection(control, field);
      } else {
        await expect(control).toHaveValue(String(field.value));
      }
    }
  }

  async verifyFieldValue(field: TstructFieldValue): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    if (field.type === 'timestamp') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.verifyTimestamp(control, field);
      return;
    }

    if (field.type === 'dynamicSelect') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.verifyDynamicSelection(control, field);
      return;
    }

    if (field.type === 'multiSelect' || field.type === 'checklist') {
      const control = this.form.getByLabel(field.label, { exact: true }).first();
      await this.verifyMultipleSelection(control, field);
      return;
    }

    if (field.type === 'richText') {
      const editor = await this.richTextEditor(field);
      await expect(editor).toHaveText(String(field.value));
      return;
    }

    if (field.type === 'guid') {
      const control = field.fieldName
        ? await this.fieldControlByName(this.form, field.fieldName)
        : this.form.getByLabel(field.label, { exact: true }).first();
      await this.verifyGuidControl(control, field);
      return;
    }

    if (field.type === 'checkbox') {
      await expect(
        this.form.getByRole('checkbox', { name: field.label, exact: true }),
      ).toBeChecked({ checked: Boolean(field.value) });
      return;
    }

    if (field.type === 'radio') {
      await expect(await this.radioControl(field)).toBeChecked();
      return;
    }

    if (field.type === 'select') {
      await expect(this.form.getByLabel(field.label, { exact: true }).first()).toHaveValue(
        field.option ?? String(field.value),
      );
      return;
    }

    const control =
      field.label === 'Table Field'
        ? this.form.locator('#table_ng000F1')
        : this.form.getByRole('textbox', { name: field.label, exact: true }).first();
    await this.verifyTextControlValue(control, field);
  }

  private async verifyTextControlValue(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    const expectedValue = String(field.value);
    const state = await control.evaluate((element, expected) => {
      const input = element as HTMLInputElement;
      const view = input.ownerDocument.defaultView;
      const getFieldsName = view
        ? (Reflect.get(view, 'GetFieldsName') as ((id: string) => string) | undefined)
        : undefined;
      const getFieldIndex = view
        ? (Reflect.get(view, 'GetFieldIndex') as ((name: string) => number) | undefined)
        : undefined;
      const getFieldValue = view
        ? (Reflect.get(view, 'GetFieldValue') as ((id: string) => string) | undefined)
        : undefined;
      const maskCharacter = view
        ? (Reflect.get(view, 'MaskCharacter') as
            | ((value: string, mask: string, count: number) => string)
            | undefined)
        : undefined;
      const reverseMaskCharacter = view
        ? (Reflect.get(view, 'RevMaskCharacter') as
            | ((value: string, mask: string, count: number) => string)
            | undefined)
        : undefined;
      const fieldName = getFieldsName?.(input.id);
      const fieldIndex = fieldName ? getFieldIndex?.(fieldName) : undefined;
      const maskTypes = view ? Reflect.get(view, 'FldMaskType') : undefined;
      const maskDetails = view ? Reflect.get(view, 'FldMaskDetails') : undefined;
      const maskType =
        typeof fieldIndex === 'number' && maskTypes
          ? Reflect.get(maskTypes, fieldIndex)
          : '';
      const details =
        typeof fieldIndex === 'number' && maskDetails
          ? String(Reflect.get(maskDetails, fieldIndex) ?? '').split('♦')
          : [];
      let expectedDisplay = expected;

      if (maskType === 'Mask all characters' && maskCharacter && details[2]) {
        expectedDisplay = maskCharacter(expected, details[2], 0);
      } else if (maskType === 'Show few characters' && details[2]) {
        if (details[0] && details[0] !== '0' && maskCharacter) {
          expectedDisplay = maskCharacter(
            expectedDisplay,
            details[2],
            expectedDisplay.length - Number(details[0]),
          );
        }
        if (details[1] && details[1] !== '0' && reverseMaskCharacter) {
          expectedDisplay = reverseMaskCharacter(
            expectedDisplay,
            details[2],
            Number(details[1]),
          );
        }
      }

      return {
        visibleValue: input.value,
        storedValue: getFieldValue?.(input.id) ?? '',
        maskType,
        expectedDisplay,
      };
    }, expectedValue);
    if (field.label === 'Time') {
      expect(canonicalTime(state.visibleValue), `${field.label} visible value`).toBe(
        canonicalTime(expectedValue),
      );
      expect(canonicalTime(state.storedValue), `${field.label} stored Tstruct value`).toBe(
        canonicalTime(expectedValue),
      );
      return;
    }
    const expectedDisplay =
      field.label === 'Time' ? expectedValue.replace(/^0(?=[1-9]:)/, '') : expectedValue;

    if (state.visibleValue === expectedDisplay) {
      expect(state.visibleValue, `${field.label} visible value`).toBe(expectedDisplay);
      return;
    }

    if (!state.maskType) {
      if (state.storedValue === expectedValue && /[@#*]/.test(state.visibleValue)) {
        return;
      }
      expect(state.visibleValue, `${field.label} visible value`).toBe(expectedDisplay);
      return;
    }

    expect(state.visibleValue, `${field.label} masked display`).toBe(state.expectedDisplay);
    expect(state.storedValue, `${field.label} stored Tstruct value`).toBe(expectedValue);
  }

  private async chooseTimestamp(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    await expect(control).toBeVisible({ timeout: 10_000 });
    await expect(control).toHaveAttribute('readonly', 'readonly');
    await control.click();
    const picker = this.form.locator('.flatpickr-calendar.open:visible').last();
    await expect(picker).toBeVisible({ timeout: 10_000 });

    const today = picker.locator('.flatpickr-day.today:not(.flatpickr-disabled)');
    const currentMonthDays = picker.locator(
      '.flatpickr-day:not(.flatpickr-disabled):not(.prevMonthDay):not(.nextMonthDay)',
    );
    if (await today.count()) {
      await today.first().click();
    } else {
      await expect(currentMonthDays.first()).toBeVisible();
      await currentMonthDays.first().click();
    }

    const pickedValue = await control.inputValue();
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:[0-5]\d:[0-5]\d$/.test(pickedValue)) {
      throw new Error(
        `${field.label} picker did not produce a valid date/time; received "${pickedValue}".`,
      );
    }
    field.value = pickedValue;
    console.info(`[AxPut All Fields] ${field.label} selected from picker: ${pickedValue}.`);
  }

  private async chooseEnabledOption(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    const id = await control.getAttribute('id');
    if (!id) {
      throw new Error(`${field.label} does not expose a live select control ID.`);
    }

    const selection = this.form.locator(
      `select#${id} + span.select2 [role="combobox"]`,
    );
    if (!(await selection.count())) {
      try {
        await control.click({ timeout: 1_500 });
      } catch (error) {
        if (!(error instanceof Error && error.name === 'TimeoutError')) {
          throw error;
        }
      }
    }
    await expect(selection).toBeVisible({ timeout: 10_000 });
    if ((await selection.getAttribute('aria-expanded')) !== 'true') {
      await selection.click();
    }

    const listbox = this.form.locator('[role="listbox"]:visible').last();
    await expect(listbox).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(async () => (await this.enabledOptionLabels(listbox)).length, {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    const options = await this.enabledOptionLabels(listbox);
    if (!options.length) {
      throw new Error(
        `${field.label} has no enabled options in the live loaded option list; refusing to submit.`,
      );
    }

    const selectedOption = options[0];
    await listbox.getByRole('option', { name: selectedOption, exact: true }).click();
    field.value = selectedOption;
    field.option = selectedOption;
    await expect(this.form.locator(`#select2-${id}-container`)).toHaveText(selectedOption);
  }

  private async chooseEnabledOptions(
    control: Locator,
    field: TstructFieldValue,
    cell?: Locator,
  ): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    const id = await control.getAttribute('id');
    if (!id) {
      throw new Error(`${field.label} does not expose a live multi-select control ID.`);
    }

    let searchbox = this.form.locator(
      `select#${id} + span.select2 textarea[role="searchbox"]`,
    );
    if (cell && !(await searchbox.count())) {
      searchbox = cell.getByRole('searchbox', { name: 'Search', exact: true });
    }
    await expect(searchbox).toBeVisible({ timeout: 10_000 });
    await searchbox.click();

    const listbox = this.form.locator('[role="listbox"]:visible').last();
    await expect(listbox).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(async () => (await this.enabledOptionLabels(listbox)).length, {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    const options = await this.enabledOptionLabels(listbox);
    if (field.type === 'multiSelect' && options.length < 3) {
      throw new Error(
        `${field.label} exposes only ${options.length} enabled live options; at least 3 are required.`,
      );
    }
    if (!options.length) {
      throw new Error(
        `${field.label} has no enabled options in the live loaded option list; refusing to submit.`,
      );
    }

    const selectedOptions = options.slice(0, 3);
    for (const option of selectedOptions) {
      const currentListbox = this.form.locator('[role="listbox"]:visible').last();
      if (!(await currentListbox.count())) {
        await searchbox.click();
      }
      await this.form
        .locator('[role="listbox"]:visible')
        .last()
        .getByRole('option', { name: option, exact: true })
        .click();
    }

    field.value = selectedOptions;
    await this.verifyMultipleSelection(control, field);
  }

  private async enabledOptionLabels(listbox: Locator): Promise<string[]> {
    return listbox.locator('[role="option"]').evaluateAll((elements) =>
      elements
        .map((element) => ({
          label: (element.textContent ?? '').trim(),
          disabled:
            element.getAttribute('aria-disabled') === 'true' ||
            element.classList.contains('select2-results__option--disabled'),
        }))
        .filter(
          (option) =>
            option.label.length > 0 &&
            !option.disabled &&
            option.label !== '-- Select --' &&
            option.label !== 'Select an option' &&
            option.label !== 'Loading...' &&
            option.label !== 'No results found',
        )
        .map((option) => option.label),
    );
  }

  private async verifyTimestamp(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    const expectedValue = String(field.value);
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:[0-5]\d:[0-5]\d$/.test(expectedValue)) {
      throw new Error(`${field.label} JSON value is not a valid picked date/time.`);
    }
    await expect(control).toHaveValue(expectedValue);
  }

  private async verifyDynamicSelection(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    const expectedValue = String(field.value);
    if (!expectedValue) {
      throw new Error(`${field.label} has no selected live option to verify.`);
    }
    const selectedValues = await this.selectedOptionLabels(control);
    expect(selectedValues, `${field.label} selected live option`).toEqual([expectedValue]);
  }

  private async selectedOptionLabels(control: Locator): Promise<string[]> {
    return control.evaluate((element) => {
      if (element.tagName !== 'SELECT') {
        throw new Error('Dropdown did not resolve to its native select control.');
      }
      return Array.from((element as HTMLSelectElement).selectedOptions).map((option) =>
        (option.textContent ?? '').trim(),
      );
    });
  }

  private async verifyMultipleSelection(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    const expectedValues = Array.isArray(field.value) ? field.value : [];
    if (field.type === 'multiSelect' && expectedValues.length < 3) {
      throw new Error(`${field.label} must retain at least 3 selected live options.`);
    }
    const actualValues = await this.selectedOptionLabels(control);
    expect(actualValues, `${field.label} selected live options`).toEqual(expectedValues);
  }

  private async richTextEditor(field: TstructFieldValue): Promise<Locator> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    const sourceControl = this.form.getByLabel(field.label, { exact: true }).first();
    const editorId = await sourceControl.getAttribute('id');
    if (!editorId) {
      throw new Error(`${field.label} source control does not expose an editor ID.`);
    }
    return this.form
      .frameLocator(`iframe.cke_wysiwyg_frame[title="Editor, ${editorId}"]`)
      .getByRole('textbox', { name: `Editor, ${editorId}`, exact: true });
  }

  private tableFieldControl(label: string): Locator {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    const observedFieldIds: Record<string, string> = {
      ename: 'ename000F3',
      Amount: 'amt000F3',
      Date: 'dte000F3',
      DropDown: 'drop1000F3',
    };
    const id = observedFieldIds[label];
    if (!id) {
      throw new Error(`Unknown Table Field child control "${label}".`);
    }
    return this.form.locator(`#${id}`);
  }

  private async radioControl(field: TstructFieldValue): Promise<Locator> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    const groupControl = this.form.getByLabel(field.label, { exact: true }).first();
    await expect(groupControl).toBeVisible({ timeout: 10_000 });
    await expect(groupControl).toHaveAttribute('type', 'radio');

    const groupName = await groupControl.getAttribute('name');
    if (!groupName) {
      throw new Error(`Radio group "${field.label}" does not expose a name attribute.`);
    }

    const option = field.option ?? String(field.value);
    const radios = this.form.locator('input[type="radio"]');
    const index = await radios.evaluateAll(
      (elements, target) =>
        elements.findIndex((element) => {
          const input = element as HTMLInputElement;
          return input.name === target.name && input.value === target.option;
        }),
      { name: groupName, option },
    );
    if (index < 0) {
      throw new Error(`Radio option "${option}" was not found in group "${field.label}".`);
    }

    return radios.nth(index);
  }

  async identifyGridDC(): Promise<Locator> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    const grid = this.form.getByRole('table').first();
    await expect(grid).toBeVisible({ timeout: 30_000 });
    return grid;
  }

  async populateGridData(data: AxputAllFieldsTestData): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    const table = this.form.getByRole('table').first();
    await expect(table).toBeVisible({ timeout: 30_000 });
    const initialDataRowCount = (await table.getByRole('row').count()) - 1;
    if (initialDataRowCount < 1 || initialDataRowCount > data.gridRows.length) {
      throw new Error(
        `Grid has ${initialDataRowCount} data rows; JSON contains ${data.gridRows.length}.`,
      );
    }

    for (let rowIndex = 0; rowIndex < data.gridRows.length; rowIndex++) {
      if (rowIndex >= initialDataRowCount) {
        const addRow = this.form.getByTitle('Add Row', { exact: true });
        await expect(addRow).toHaveCount(1);
        await addRow.click();
        await expect(table.getByRole('row')).toHaveCount(rowIndex + 2);
      }

      const row = data.gridRows[rowIndex];
      const gridRow = table.getByRole('row').nth(rowIndex + 1);
      const timeField = Object.values(row).find((field) => field.label === 'Time');
      if (!timeField) {
        throw new Error(`Grid Time is missing from JSON row ${rowIndex + 1}.`);
      }
      await this.captureGeneratedGridTime(table, gridRow, timeField, rowIndex);

      for (const field of Object.values(row).filter((value) => value.label !== 'Time')) {
        const cell = await this.gridCell(table, gridRow, field);
        const control = await this.gridCellControl(table, gridRow, field);
        if (field.type === 'timestamp') {
          await this.chooseTimestamp(control, field);
        } else if (field.type === 'dynamicSelect') {
          await this.chooseEnabledOption(control, field);
        } else if (field.type === 'multiSelect' || field.type === 'checklist') {
          await this.chooseEnabledOptions(control, field, cell);
        } else if (field.type === 'select') {
          await control.selectOption({ label: field.option ?? String(field.value) });
        } else if (field.type === 'checkbox') {
          if (field.value) {
            await control.check();
          } else {
            await control.uncheck();
          }
        } else if (field.type === 'guid' || field.type === 'richText') {
          await control.fill(String(field.value));
        } else {
          await control.fill(String(field.value));
        }
        await this.verifyGridFieldValue(field, control, cell);
      }

    }
    await expect(table.getByRole('row')).toHaveCount(data.gridRows.length + 1);
  }

  async verifyMainDCValues(data: AxputAllFieldsTestData): Promise<void> {
    for (const field of data.mainFields) {
      await this.verifyFieldValue(field);
    }
  }

  async verifyMainAndGridValues(data: AxputAllFieldsTestData): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    await this.verifyMainDCValues(data);

    const table = this.form.getByRole('table').first();
    await expect(table).toBeVisible({ timeout: 30_000 });
    await expect(table.getByRole('row')).toHaveCount(data.gridRows.length + 1);
    for (let rowIndex = 0; rowIndex < data.gridRows.length; rowIndex++) {
      const gridRow = table.getByRole('row').nth(rowIndex + 1);
      for (const field of Object.values(data.gridRows[rowIndex]).filter(
        (value) => value.label !== 'Time',
      )) {
        const cell = await this.gridCell(table, gridRow, field);
        if (
          field.type === 'select' ||
          field.type === 'dynamicSelect' ||
          field.type === 'multiSelect' ||
          field.type === 'checklist'
        ) {
          await this.verifyGridFieldValue(field, undefined, cell);
        } else {
          const control = await this.gridCellControl(table, gridRow, field);
          await this.verifyGridFieldValue(field, control, cell);
        }
      }
    }
    for (let rowIndex = 0; rowIndex < data.gridRows.length; rowIndex++) {
      const timeField = Object.values(data.gridRows[rowIndex]).find(
        (field) => field.label === 'Time',
      );
      if (!timeField) {
        throw new Error(`Grid Time is missing from JSON row ${rowIndex + 1}.`);
      }

      const gridRow = table.getByRole('row').nth(rowIndex + 1);
      const timeControl = await this.gridTimeControl(table, gridRow);
      const actualValue = (await timeControl.inputValue()).trim();
      expect(actualValue, `Grid Time() value in row ${rowIndex + 1}`).toBe(
        String(timeField.value),
      );
      expect(timeToken(actualValue), `Grid Time() format in row ${rowIndex + 1}`).not.toBeNull();
    }
  }

  private async verifyGridFieldValue(
    field: TstructFieldValue,
    control?: Locator,
    cell?: Locator,
  ): Promise<void> {
    if (
      field.type === 'select' ||
      field.type === 'dynamicSelect' ||
      field.type === 'multiSelect' ||
      field.type === 'checklist'
    ) {
      if (!cell) {
        throw new Error(`${field.label} Grid cell is required for selection verification.`);
      }
      if (field.type === 'dynamicSelect') {
        await expect(
          cell.getByText(String(field.value), { exact: true }).last(),
          `${field.label} displayed Grid option`,
        ).toBeVisible();
      } else if (field.type === 'multiSelect' || field.type === 'checklist') {
        const expectedValues = Array.isArray(field.value) ? field.value : [];
        if (field.type === 'multiSelect' && expectedValues.length < 3) {
          throw new Error(`${field.label} must retain at least 3 selected live options.`);
        }
        const actualValues = await cell.getByRole('listitem').evaluateAll((elements) =>
          elements.map((element) => {
            const title = element.getAttribute('title');
            return title ?? (element.textContent ?? '').replace(/^\s*[×x]\s*/, '').trim();
          }),
        );
        expect(actualValues, `${field.label} selected Grid options`).toEqual(expectedValues);
      } else {
        const expectedValue = field.option ?? String(field.value);
        const actualValues = await this.selectedOptionLabelsInCell(cell);
        expect(actualValues, `${field.label} selected Grid option`).toEqual([expectedValue]);
      }
      return;
    }

    if (!control) {
      throw new Error(`${field.label} Grid control is required for verification.`);
    }
    if (field.type === 'checkbox') {
      await expect(control).toBeChecked({ checked: Boolean(field.value) });
      return;
    }
    if (field.type === 'timestamp') {
      await this.verifyTimestamp(control, field);
      return;
    }
    if (field.type === 'guid') {
      await this.verifyGuidControl(control, field);
      return;
    }
    if (field.type === 'richText') {
      await expect(control).toHaveValue(String(field.value));
      return;
    }
    await this.verifyTextControlValue(control, field);
  }

  private async selectedOptionLabelsInCell(cell: Locator): Promise<string[]> {
    const labels = await cell.locator('select[id]').evaluateAll((elements) =>
      elements.flatMap((element) => {
        if (element.tagName !== 'SELECT') {
          return [];
        }
        return Array.from((element as HTMLSelectElement).selectedOptions)
          .filter((option) => option.value.trim() && option.textContent?.trim() !== '-- Select --')
          .map((option) => (option.textContent ?? '').trim());
      }),
    );
    return Array.from(new Set(labels));
  }

  private async gridCell(
    table: Locator,
    row: Locator,
    field: TstructFieldValue,
  ): Promise<Locator> {
    const headerRow = table.getByRole('row').first();
    const headers = headerRow.getByRole('columnheader');
    await expect(
      headerRow.getByRole('columnheader', { name: field.label, exact: true }),
    ).toHaveCount(1);
    const columnIndex = await headers.evaluateAll(
      (elements, label) =>
        elements.findIndex((element) => element.textContent?.trim() === label),
      field.label,
    );
    if (columnIndex < 0) {
      throw new Error(`Grid column "${field.label}" was not found in the header.`);
    }
    const cells = row.getByRole('cell');
    await expect(cells).toHaveCount(await headers.count());
    return cells.nth(columnIndex);
  }

  private async gridCellControl(
    table: Locator,
    row: Locator,
    field: TstructFieldValue,
  ): Promise<Locator> {
    const cell = await this.gridCell(table, row, field);
    const nativeSelectTypes: TstructFieldType[] = [
      'dynamicSelect',
      'multiSelect',
      'checklist',
    ];
    let control: Locator;
    if (field.fieldName) {
      control = await this.fieldControlByName(cell, field.fieldName);
    } else if (field.type === 'select') {
      const activeSelect = cell.locator('select.focus-input:visible');
      control = (await activeSelect.count())
      ? activeSelect.first()
      : cell.locator('select[id]:not([id^="EDIT~"])').first();
    } else if (nativeSelectTypes.includes(field.type)) {
      control = cell.locator('select[id]:not([id^="EDIT~"])').first();
    } else {
      control = cell.locator('input:visible, textarea:visible, select:visible').first();
    }

    if (field.type === 'select' && (await control.isVisible())) {
      await expect(control).toBeVisible({ timeout: 10_000 });
    } else if (field.type === 'select' || nativeSelectTypes.includes(field.type)) {
      await expect(control).toBeAttached({ timeout: 10_000 });
      await expect(control).toBeEnabled({ timeout: 10_000 });
    } else {
      await expect(control).toBeVisible({ timeout: 10_000 });
    }
    return control;
  }

  private async fieldControlByName(
    scope: FrameLocator | Locator,
    fieldName: string,
  ): Promise<Locator> {
    const controlId = await scope
      .locator('input[id], textarea[id], select[id]')
      .evaluateAll((elements, expectedFieldName) => {
        const view = elements[0]?.ownerDocument.defaultView;
        const getFieldsName = view
          ? (Reflect.get(view, 'GetFieldsName') as ((id: string) => string) | undefined)
          : undefined;
        const control = elements.find((element) => {
          const input = element as HTMLInputElement;
          return (
            getFieldsName?.(input.id) === expectedFieldName ||
            input.id === expectedFieldName ||
            input.name === expectedFieldName
          );
        });
        return control?.id ?? '';
      }, fieldName);
    if (!controlId) {
      throw new Error(`Axpert field "${fieldName}" was not found in the target controls.`);
    }
    return scope.locator(`[id="${controlId}"]`);
  }

  private async populateGuidControl(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    await expect(control).toBeVisible({ timeout: 10_000 });
    if (await control.isEditable()) {
      const expectedValue = String(field.value);
      expect(expectedValue, `${field.label} valid GUID`).toMatch(guidPattern);
      await control.fill(expectedValue);
      await expect(control).toHaveValue(expectedValue);
      return;
    }
    const generatedValue = await control.inputValue();
    expect(generatedValue, `${field.label} generated GUID`).toMatch(guidPattern);
    field.value = generatedValue;
  }

  private async verifyGuidControl(
    control: Locator,
    field: TstructFieldValue,
  ): Promise<void> {
    await expect(control).toBeVisible({ timeout: 10_000 });
    const actualValue = await control.inputValue();
    expect(actualValue, `${field.label} valid GUID`).toMatch(guidPattern);
    if (await control.isEditable()) {
      expect(actualValue, `${field.label} expected GUID`).toBe(String(field.value));
    } else {
      field.value = actualValue;
    }
  }

  private async captureGeneratedGridTime(
    table: Locator,
    row: Locator,
    field: TstructFieldValue,
    rowIndex: number,
  ): Promise<void> {
    const control = await this.gridTimeControl(table, row);
    await expect
      .poll(async () => (await control.inputValue()).trim(), { timeout: 10_000 })
      .not.toBe('');
    const generatedValue = (await control.inputValue()).trim();
    expect(
      timeToken(generatedValue),
      `Grid Time() value in row ${rowIndex + 1}`,
    ).not.toBeNull();
    field.value = generatedValue;
    console.info(
      `[AxPut All Fields] Grid row ${rowIndex + 1} Time() generated: ${generatedValue}`,
    );
  }

  private async gridTimeControl(table: Locator, row: Locator): Promise<Locator> {
    const header = table.getByRole('row').first().getByText('Time', { exact: true });
    await expect(header).toHaveCount(1);
    const columnIndex = await header.evaluate((element) => {
      let cell: Element | null = element;
      while (cell && cell.tagName !== 'TH' && cell.tagName !== 'TD') {
        cell = cell.parentElement;
      }
      return cell?.parentElement
        ? Array.prototype.indexOf.call(cell.parentElement.children, cell)
        : -1;
    });
    if (columnIndex < 0) {
      throw new Error('Grid Time column was not found in the header.');
    }

    const cell = row.locator('th, td').nth(columnIndex);
    const controlId = await cell.evaluate((element) => {
      const editor = element.querySelector('[data-fld-id]');
      const editorId = editor?.getAttribute('data-fld-id');
      if (editorId) {
        return editorId;
      }
      const textarea = element.querySelector('textarea[id]');
      return textarea?.id.replace(/^EDIT~/, '') ?? '';
    });
    if (!controlId) {
      throw new Error('Grid Time cell did not expose its editor ID.');
    }

    await cell.click();
    const control = table.locator(`input#${controlId}.tstOnlyTime`);
    await expect(control).toBeVisible({ timeout: 10_000 });
    return control;
  }

  private async setTimeControlValue(
    control: Locator,
    expectedValue: string,
    fieldDescription: string,
  ): Promise<void> {
    const expectedStoredValue = canonicalTime(expectedValue);
    await control.fill(expectedValue);
    await control.press('Tab');
    const state = await control.evaluate((element, value) => {
      const view = element.ownerDocument.defaultView;
      if (!view) {
        throw new Error('Time control has no application window.');
      }
      const controlId = (element as HTMLInputElement).id;
      const setFieldValue = Reflect.get(view, 'SetFieldValue') as
        | ((id: string, fieldValue: string, update: boolean) => void)
        | undefined;
      if (!setFieldValue) {
        throw new Error('Axpert SetFieldValue helper is unavailable for Time.');
      }
      setFieldValue(controlId, value, true);

      const updateFieldArray = Reflect.get(view, 'UpdateFieldArray') as
        | ((id: string, rowNumber: string | number, fieldValue: string) => void)
        | undefined;
      const getFieldsRowNo = Reflect.get(view, 'GetFieldsRowNo') as
        | ((id: string) => string | number)
        | undefined;
      if (!updateFieldArray || !getFieldsRowNo) {
        throw new Error('Axpert field-change helpers are unavailable for Time.');
      }
      updateFieldArray(controlId, getFieldsRowNo(controlId), value);

      const changedFields = Reflect.get(view, 'ChangedFields');
      const changedFieldValues = Reflect.get(view, 'ChangedFieldValues');
      const changedIndex = Array.isArray(changedFields)
        ? changedFields.lastIndexOf(controlId)
        : -1;
      if (changedIndex < 0 || !Array.isArray(changedFieldValues)) {
        throw new Error(`Time control "${controlId}" is missing from Axpert's change queue.`);
      }

      const getFieldValue = Reflect.get(view, 'GetFieldValue') as
        | ((id: string) => string)
        | undefined;
      return {
        displayValue: (element as HTMLInputElement).value,
        storedValue: getFieldValue?.(controlId) ?? '',
        changedValue: changedFieldValues[changedIndex],
      };
    }, expectedStoredValue);

    expect(canonicalTime(state.displayValue), `${fieldDescription} display`).toBe(
      expectedStoredValue,
    );
    expect(canonicalTime(state.storedValue), `${fieldDescription} stored value`).toBe(
      expectedStoredValue,
    );
    expect(canonicalTime(String(state.changedValue)), `${fieldDescription} queued value`).toBe(
      expectedStoredValue,
    );
  }

  async submitRecord(): Promise<{ generatedId: string; recordId: string }> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    const submitButton = this.form.getByRole('link', { name: /Submit/i });
    await expect(submitButton).toBeVisible({ timeout: 30_000 });
    const saveResponsePromise = this.page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && /SaveDataXML/i.test(response.url()),
      { timeout: 30_000 },
    );
    await submitButton.click();
    const response = await saveResponsePromise;
    const responseBody = await response.text();
    const responseMessages =
      responseBody.match(/(?:success|saved|submitted|value exceeds|error|AUTO-\d+)[^<"\r\n]*/gi) ?? [];
    console.info(
      `[AxPut All Fields] Submit response: ${response.status()} ${response.request().method()} ${response.url()}`,
    );
    console.info(
      `[AxPut All Fields] Submit response messages: ${JSON.stringify(responseMessages.slice(0, 10))}`,
    );
    if (/value exceeds defined width/i.test(responseBody)) {
      throw new Error(`Axpert rejected the record: ${responseMessages.join('; ')}`);
    }
    const savedRecord = responseBody.match(
      /Saved\s*\(Autogenrate-([^)]+)\),recordid=(\d+)/i,
    );
    if (!/success/i.test(responseBody) || !savedRecord) {
      throw new Error(
        `Axpert did not confirm record creation: ${responseMessages.join('; ') || responseBody}`,
      );
    }

    return { generatedId: savedRecord[1], recordId: savedRecord[2] };
  }

  async verifySuccessfulSubmission(): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }
    await expect(this.form.getByText('AxPut All Fields', { exact: true })).toBeVisible({
      timeout: 30_000,
    });
  }

  async verifyPersistedRecord(
    data: AxputAllFieldsTestData,
    generatedId: string,
  ): Promise<void> {
    if (!this.form) {
      throw new Error('AxPut All Fields iframe was not discovered.');
    }

    const listViewToggle = this.form.getByRole('link', {
      name: 'format_list_bulleted',
      exact: true,
    });
    await expect(listViewToggle).toBeVisible({ timeout: 30_000 });
    await listViewToggle.click();

    await expect(
      this.form.getByRole('link', { name: generatedId, exact: true }),
    ).toBeVisible({ timeout: 30_000 });
    const editAction = this.form.getByText('edit_note', { exact: true }).first();
    await expect(editAction).toBeVisible();
    await editAction.click();

    await expect(
      this.form.getByRole('textbox', { name: 'Autogenrate', exact: true }),
    ).toHaveValue(generatedId, { timeout: 30_000 });
    await this.verifyMainAndGridValues(data);
    await this.verifyTableFieldFields(data);
    console.info(
      `[AxPut All Fields] Reopened ${generatedId}; persisted Main and ${data.gridRows.length} Grid rows verified.`,
    );
  }
}
