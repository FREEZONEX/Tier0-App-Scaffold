// `#app-name` outside Vite (tests, scripts): the platform's App name from
// meta.json, read when first imported. See scripts/app-name.mjs.
import { readPlatformAppName } from "./app-name.mjs";

export default readPlatformAppName();
