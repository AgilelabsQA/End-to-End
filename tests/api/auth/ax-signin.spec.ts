import { axSigninBlockReason } from '../../../config/ax-signin';
import { expect, test } from '../../../src/fixtures/api-fixtures';

test.use({ trace: 'off' });

test.describe('AxSignin API authentication', () => {
  test.describe.configure({ retries: 0 });
  const blockReason = axSigninBlockReason();
  test.skip(Boolean(blockReason), blockReason);

  test('API_AUTH_001 authenticates and exposes a validated session', async ({ axAuthSession }) => {
    await test.step('Verify the reusable session contains both authentication values', async () => {
      expect(typeof axAuthSession.token === 'string' && axAuthSession.token.trim().length > 0,
        'Token is available').toBe(true);
      expect(typeof axAuthSession.armSessionId === 'string' && axAuthSession.armSessionId.trim().length > 0,
        'ARMSession ID is available').toBe(true);
    });
  });
});
