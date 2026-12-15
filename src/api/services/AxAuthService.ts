import type { APIRequestContext, APIResponse } from '@playwright/test';
import { axSigninEndpoint } from '../../../config/ax-signin';
import type { AxAuthSession, AxSigninRequest, AxSigninResponse } from '../types/auth.types';

export class AxAuthService {
  constructor(private readonly request: APIRequestContext) {}

  async signIn(payload: AxSigninRequest): Promise<AxAuthSession> {
    let response: APIResponse;
    try {
      response = await this.request.post(axSigninEndpoint, {
        data: payload,
        headers: { 'Content-Type': 'application/json' },
        failOnStatusCode: false,
        maxRedirects: 0,
        maxRetries: 0,
      });
    } catch {
      throw new Error('AxSignin request failed before a response could be validated.');
    }

    const status = response.status();
    if (status !== 200) {
      throw new Error(`AxSignin returned unexpected HTTP status ${status}. Expected 200.`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new Error('AxSignin returned invalid JSON with HTTP 200.');
    }

    const result = (body as Partial<AxSigninResponse> | null)?.result;
    if (!result || typeof result !== 'object' || Array.isArray(result)) {
      throw new Error('AxSignin returned a missing or invalid result object with HTTP 200.');
    }
    if (result.success !== true) {
      throw new Error('AxSignin did not report result.success as true with HTTP 200.');
    }
    if (typeof result.token !== 'string' || !result.token.trim()) {
      throw new Error('AxSignin returned a missing or invalid Token.');
    }
    if (typeof result.ARMSessionId !== 'string' || !result.ARMSessionId.trim()) {
      throw new Error('AxSignin returned a missing or invalid ARMSession ID.');
    }

    return Object.freeze({ token: result.token, armSessionId: result.ARMSessionId });
  }
}
