import { openBrowserAsync } from "expo-web-browser";
import { Alert } from "react-native";

/**
 * Opens a public site destination in the system browser sheet. A browser failure is reported
 * instead of becoming an unhandled rejection; the home screen stays usable with its offline data.
 */
export const openPortalUrl = async (url: string): Promise<void> => {
  try {
    await openBrowserAsync(url);
  } catch {
    Alert.alert("无法打开链接", "请稍后再试，或检查网络连接。");
  }
};
