import { APP_HOME_ROUTE, getAppChromeSafeRoute, type AppLocale } from "./app-chrome";
import rolesFile from "../../roles.json";

/**
 * A role as roles.json declares it (docs/role-registration.md):
 *
 *   {
 *     "role_key": "quality_inspector",
 *     "default_locale": "zh-CN",
 *     "role_name_i18n": { "zh-CN": "质检员", "en-US": "Quality Inspector" },
 *     "role_description_i18n": { "zh-CN": "负责终检放行", "en-US": "Releases final inspections" }
 *   }
 *
 * roles.json is the one source of role names and descriptions: the platform
 * registers roles from it and rewrites it from the workspace roles when it
 * publishes or exports the App, so the App shows the names the workspace has.
 */
export interface RoleDeclaration {
  role_key: string;
  /**
   * The language the role was created in; its text there is the role's
   * default. Empty or absent for a historical role the platform has no
   * default language for: its texts then start from en-US.
   */
  default_locale?: string | null;
  role_name_i18n: Readonly<Record<string, string>>;
  role_description_i18n?: Readonly<Record<string, string>>;
}

export const ROLE_DECLARATIONS: readonly RoleDeclaration[] = (
  rolesFile as { roles: readonly RoleDeclaration[] }
).roles;

/**
 * The entry route of every role in PERMISSION_MATRIX. The scaffold ships with
 * no roles; add one entry per business role you define, e.g.:
 *
 *   warehouse_manager: {
 *     defaultRoute: "/orders",
 *   },
 *
 * Names and descriptions are not written here: they come from roles.json.
 */
export const ROLE_METADATA = {
} as const satisfies Record<string, { defaultRoute: string }>;

export type RoleKey = keyof typeof ROLE_METADATA;

export interface RoleMetadata {
  /** The role name in `locale`; the role_key when roles.json has no name. */
  label: string;
  /** The role description in `locale`; empty when roles.json has none. */
  description: string;
  defaultRoute: string;
}

/**
 * One text of a role in `locale`: that locale, else the role's default
 * language (skipped when `defaultLocale` is empty), else en-US, else the
 * first non-empty one by locale tag. Blank text counts as missing; "" when
 * there is none.
 */
export function pickRoleText(
  texts: Readonly<Record<string, string>> | undefined,
  locale: AppLocale,
  defaultLocale: string,
): string {
  const text = (tag: string) => (tag && typeof texts?.[tag] === "string" ? texts[tag].trim() : "");
  return (
    text(locale) ||
    text(defaultLocale) ||
    text("en-US") ||
    Object.keys(texts ?? {})
      .sort()
      .map(text)
      .find(Boolean) ||
    ""
  );
}

/** The entry route of `role` (home when ROLE_METADATA has none). */
export function getRoleDefaultRoute(role: string): string {
  const metadata = (ROLE_METADATA as Record<string, { defaultRoute: string }>)[role];
  return getAppChromeSafeRoute(metadata?.defaultRoute ?? APP_HOME_ROUTE);
}

/** The name, description and entry route of `role`, shown in `locale` (`useLocale()`). */
export function getRoleMetadata(role: string, locale: AppLocale): RoleMetadata {
  const declared = ROLE_DECLARATIONS.find((entry) => entry.role_key === role);
  const defaultLocale = declared?.default_locale?.trim() ?? "";
  return {
    label: pickRoleText(declared?.role_name_i18n, locale, defaultLocale) || role,
    description: pickRoleText(declared?.role_description_i18n, locale, defaultLocale),
    defaultRoute: getRoleDefaultRoute(role),
  };
}
