import { settingsSectionForPath } from "./settings-registry.ts";

/**
 * `/settings`, `/settings/admin` and the sections under both.
 *
 * The settings layout has no page of its own, so the pathname is the only source for a tab title:
 * a list page and an editor page under `/settings/admin/posts` both read "文章", and the admin
 * root reads "写作后台".
 */
export const settingsTitleFor = (pathname: string): string =>
  settingsSectionForPath(pathname)?.title ?? "设置";
