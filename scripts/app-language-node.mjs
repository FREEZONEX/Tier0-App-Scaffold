// `#app-language` outside Vite (tests, scripts): the `[i18n]` table of
// artifact.toml, read when first imported. See scripts/app-language.mjs.
import { readAppLanguage } from "./app-language.mjs";

export default readAppLanguage();
