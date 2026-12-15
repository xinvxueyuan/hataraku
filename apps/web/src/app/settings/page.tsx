import { redirect } from "next/navigation";

/**
 * The settings section has no index of its own; the session check in the settings layout runs
 * first, so an unauthenticated visitor still lands on the login redirect before this page renders.
 */
const SettingsIndex = () => {
  redirect("/settings/admin");
};

export default SettingsIndex;
