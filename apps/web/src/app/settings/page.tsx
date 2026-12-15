import { redirect } from "next/navigation";

/**
 * The settings section has no index of its own. This segment deliberately has no loading boundary,
 * so the redirect is answered with a 307 before anything streams.
 */
const SettingsIndex = () => {
  redirect("/settings/admin");
};

export default SettingsIndex;
