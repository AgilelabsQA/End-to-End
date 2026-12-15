import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { TstructPage } from '../pages/TstructPage';

type TestFixtures = {
  loginPage: LoginPage;
  tstructPage: TstructPage;
};

export const test = base.extend<TestFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  tstructPage: async ({ page }, use) => {
    await use(new TstructPage(page));
  },
});

export { expect };
