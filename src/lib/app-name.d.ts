/** Types of `#app-name`: the platform's App name from meta.json (scripts/app-name.mjs). */
declare const PLATFORM_APP_NAME: {
  /** The name in the default language; "" when the platform wrote none. */
  readonly name: string;
  /** Non-empty names by locale tag (`en-US`, `zh-CN`). */
  readonly nameI18n: Readonly<Record<string, string>>;
};
export default PLATFORM_APP_NAME;
