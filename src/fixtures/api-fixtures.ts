import { loadAxSigninRequest } from '../../config/ax-signin';
import { AxAuthService } from '../api/services/AxAuthService';
import type { AxAuthSession } from '../api/types/auth.types';
import { test as base } from './test-fixtures';

export const test = base.extend<object, { axAuthSession: AxAuthSession }>({
  axAuthSession: [async ({ playwright }, use) => {
    const payload = loadAxSigninRequest();
    const request = await playwright.request.newContext({ timeout: 20_000 });
    let session: AxAuthSession;
    try {
      session = await new AxAuthService(request).signIn(payload);
    } finally {
      await request.dispose();
    }
    await use(session);
  }, { scope: 'worker' }],
});

export { expect } from './test-fixtures';
