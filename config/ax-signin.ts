import type { AxSigninRequest } from '../src/api/types/auth.types';

export const axSigninEndpoint = 'https://agileqa.agilecloud.biz/ARM_SIte/AxAuth/api/v1/Signin';

export function axSigninBlockReason(): string | undefined {
  if (!process.env.AX_SIGNIN_USERNAME?.trim() || !process.env.AX_SIGNIN_PASSWORD?.trim()) {
    return 'AxSignin requires AX_SIGNIN_USERNAME and AX_SIGNIN_PASSWORD.';
  }
}

export function loadAxSigninRequest(): AxSigninRequest {
  const blockReason = axSigninBlockReason();
  if (blockReason) throw new Error(blockReason);

  return {
    appname: 'kauveryorcl',
    UserName: process.env.AX_SIGNIN_USERNAME!,
    password: process.env.AX_SIGNIN_PASSWORD!,
    Language: 'English',
    Seed: '12345',
    SessionId: process.env.AX_SIGNIN_SESSION_ID?.trim() || '34525352',
    Globalvars: true,
    ClearPreviousSession: true,
    trace: true,
  };
}
