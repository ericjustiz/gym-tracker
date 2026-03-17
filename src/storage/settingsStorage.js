import AsyncStorage from "@react-native-async-storage/async-storage";

const SETTINGS_KEY = "app_settings";

const DEFAULT_SETTINGS = {
  theme: "light", // "light" or "dark"
  colorBlindMode: "none", // "none", "deuteranopia", "protanopia", "tritanopia"
  weightUnit: "lbs", // "lbs" or "kg"
};

export async function getSettings() {
  const data = await AsyncStorage.getItem(SETTINGS_KEY);
  return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
