export interface AxSigninRequest {
  readonly appname: string;
  readonly UserName: string;
  readonly password: string;
  readonly Language: string;
  readonly Seed: string;
  readonly SessionId: string;
  readonly Globalvars: boolean;
  readonly ClearPreviousSession: boolean;
  readonly trace: boolean;
}

export interface AxSigninResponse {
  readonly result: {
    readonly success: boolean;
    readonly message: string;
    readonly token: string;
    readonly ARMSessionId: string;
  };
}

export interface AxAuthSession {
  readonly token: string;
  readonly armSessionId: string;
}
