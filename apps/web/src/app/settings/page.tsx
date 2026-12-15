/**
 * The settings layout redirects the section root before this page can enter its suspense boundary,
 * so the route needs a page to match but never renders here.
 */
const SettingsIndex = () => null;

export default SettingsIndex;
