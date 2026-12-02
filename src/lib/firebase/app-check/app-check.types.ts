import type { AppCheck } from 'firebase/app-check';

export type AppCheckConfig = Readonly<{
  enabled: boolean;
  provider: 'recaptcha-enterprise';
  siteKey: string;
  debug: boolean;
}>;

export type AppCheckDiagnosticState =
  | 'disabled'
  | 'initializing'
  | 'initialized'
  | 'token-available'
  | 'token-unavailable';

export type AppCheckSdk = Pick<
  typeof import('firebase/app-check'),
  'initializeAppCheck' | 'ReCaptchaEnterpriseProvider' | 'getToken'
>;

export type AppCheckRuntimeEntry = {
  signature: string;
  pending: Promise<AppCheck | null>;
  active: { instance: AppCheck; sdk: AppCheckSdk } | null;
};
