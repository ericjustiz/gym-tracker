import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import AsyncStorage from "@react-native-async-storage/async-storage";

const NOTIF_PREF_KEY = "notification_preferences";

// Configure how notifications appear when the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Ask the user for notification permissions
export async function requestNotificationPermission() {
  if (Platform.OS === "web") return false;
  if (!Device.isDevice) return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
}

// Schedule a daily reminder at a specific hour
export async function scheduleDailyReminder(hour = 18, minute = 0) {
  // Cancel existing reminders first
  await Notifications.cancelAllScheduledNotificationsAsync();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Time to work out!",
      body: "Don't break your streak! Head to the gym today.",
    },
    trigger: {
      type: "daily",
      hour,
      minute,
    },
  });
}

// Schedule a streak notification
export async function scheduleStreakReminder(streakCount) {
  if (Platform.OS === "web") return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: streakCount > 0 ? `${streakCount} day streak!` : "Start a streak!",
      body:
        streakCount > 0
          ? "Keep it going! Don't miss today's workout."
          : "Work out today to start building your streak!",
    },
    trigger: {
      type: "daily",
      hour: 10,
      minute: 0,
    },
  });
}

// Save notification preferences
export async function saveNotifPrefs(prefs) {
  await AsyncStorage.setItem(NOTIF_PREF_KEY, JSON.stringify(prefs));
}

// Load notification preferences
export async function getNotifPrefs() {
  const data = await AsyncStorage.getItem(NOTIF_PREF_KEY);
  return data ? JSON.parse(data) : { enabled: false, reminderHour: 18 };
}

// Cancel all notifications
export async function cancelAllNotifications() {
  if (Platform.OS === "web") return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
