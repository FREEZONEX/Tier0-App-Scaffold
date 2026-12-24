// The copy-table completeness rule, shared by defineCopy (runtime) and
// src/lib/locale-contracts.test.mjs (build). It imports nothing, so the build
// check can load it without evaluating app-chrome.ts, whose UI_COPY throws on
// load when a declared language has no column: the check then reports every
// incomplete table at once instead of stopping at the first.

/** What makes a copy table incomplete for `locales`; empty when it is complete. */
export function copyTableProblems(
  copy: Readonly<Record<string, Readonly<Record<string, string>>>>,
  locales: readonly string[],
): string[] {
  const problems: string[] = [];
  const missing = locales.filter((locale) => !Object.hasOwn(copy, locale));
  if (missing.length) {
    problems.push(`no column for ${missing.join(", ")} (declared in artifact.toml [i18n] supportedLocales)`);
  }
  const columns = Object.entries(copy);
  const allKeys = [...new Set(columns.flatMap(([, column]) => Object.keys(column)))].sort();
  for (const [locale, column] of columns) {
    const absent = allKeys.filter((key) => !Object.hasOwn(column, key));
    if (absent.length) problems.push(`${locale} is missing ${absent.join(", ")}`);
  }
  return problems;
}
