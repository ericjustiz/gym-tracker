import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from "react-native";
import { signOut } from "firebase/auth";
import { useTheme } from "../theme";
import { useAuth } from "../authContext";
import { auth, isFirebaseConfigured } from "../firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  requestNotificationPermission,
  scheduleDailyReminder,
  scheduleStreakReminder,
  cancelAllNotifications,
  saveNotifPrefs,
  getNotifPrefs,
} from "../notifications";
import { getStreak } from "../storage/workoutStorage";

export default function SettingsScreen() {
  const { colors, settings, updateSettings } = useTheme();
  const { user, profile } = useAuth();
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(18);

  useEffect(() => {
    getNotifPrefs().then((prefs) => {
      setNotifEnabled(prefs.enabled);
      setReminderHour(prefs.reminderHour || 18);
    });
  }, []);

  function showAlert(title, message) {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
    } else {
      const { Alert } = require("react-native");
      Alert.alert(title, message);
    }
  }

  async function toggleNotifications() {
    if (!notifEnabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        showAlert("Permission Denied", "Please enable notifications in your device settings.");
        return;
      }
      const streak = await getStreak();
      await scheduleDailyReminder(reminderHour, 0);
      await scheduleStreakReminder(streak);
      setNotifEnabled(true);
      await saveNotifPrefs({ enabled: true, reminderHour });
      showAlert("Notifications On", "You'll get daily workout reminders and streak updates!");
    } else {
      await cancelAllNotifications();
      setNotifEnabled(false);
      await saveNotifPrefs({ enabled: false, reminderHour });
    }
  }

  async function changeReminderTime(hour) {
    setReminderHour(hour);
    await saveNotifPrefs({ enabled: notifEnabled, reminderHour: hour });
    if (notifEnabled) {
      await scheduleDailyReminder(hour, 0);
    }
  }

  async function clearAllData() {
    const confirmed =
      Platform.OS === "web"
        ? window.confirm("Are you sure? This will delete ALL your workout data permanently.")
        : await new Promise((resolve) => {
            const { Alert } = require("react-native");
            Alert.alert("Clear All Data", "This will delete ALL your workout data permanently.", [
              { text: "Cancel", onPress: () => resolve(false), style: "cancel" },
              { text: "Delete Everything", onPress: () => resolve(true), style: "destructive" },
            ]);
          });
    if (confirmed) {
      await AsyncStorage.removeItem("workouts");
      await AsyncStorage.removeItem("body_weights");
      await AsyncStorage.removeItem("progress_photos");
      showAlert("Done", "All data has been cleared.");
    }
  }

  async function handleLogout() {
    if (isFirebaseConfigured) {
      await signOut(auth);
    }
  }

  const s = makeStyles(colors);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.heading}>Settings</Text>

      {/* --- Account --- */}
      {isFirebaseConfigured && user && (
        <>
          <Text style={s.sectionTitle}>Account</Text>
          <View style={s.card}>
            <Text style={s.label}>{profile?.displayName || "User"}</Text>
            <Text style={s.helpText}>{user.email}</Text>
            <TouchableOpacity style={[s.dangerButton, { marginTop: 14 }]} onPress={handleLogout}>
              <Text style={s.dangerButtonText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* --- Notifications --- */}
      <Text style={s.sectionTitle}>Notifications</Text>
      <View style={s.card}>
        <Text style={s.label}>Workout Reminders</Text>
        <Text style={s.helpText}>Get daily reminders and streak notifications</Text>
        <TouchableOpacity
          style={[s.optionButton, notifEnabled && s.optionButtonActive, { marginTop: 10 }]}
          onPress={toggleNotifications}
        >
          <Text style={[s.optionText, notifEnabled && s.optionTextActive]}>
            {notifEnabled ? "Notifications ON" : "Enable Notifications"}
          </Text>
        </TouchableOpacity>

        {notifEnabled && (
          <>
            <View style={s.divider} />
            <Text style={s.label}>Reminder Time</Text>
            <View style={s.optionGrid}>
              {[
                { hour: 8, label: "8 AM" },
                { hour: 12, label: "12 PM" },
                { hour: 16, label: "4 PM" },
                { hour: 18, label: "6 PM" },
                { hour: 20, label: "8 PM" },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.hour}
                  style={[s.optionButton, s.optionButtonWide, reminderHour === opt.hour && s.optionButtonActive]}
                  onPress={() => changeReminderTime(opt.hour)}
                >
                  <Text style={[s.optionText, reminderHour === opt.hour && s.optionTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </View>

      {/* --- Appearance --- */}
      <Text style={s.sectionTitle}>Appearance</Text>
      <View style={s.card}>
        <Text style={s.label}>Theme</Text>
        <View style={s.optionRow}>
          {["light", "dark"].map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[s.optionButton, settings.theme === mode && s.optionButtonActive]}
              onPress={() => updateSettings({ theme: mode })}
            >
              <Text style={[s.optionText, settings.theme === mode && s.optionTextActive]}>
                {mode === "light" ? "Light" : "Dark"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.divider} />

        <Text style={s.label}>Color Blind Mode</Text>
        <Text style={s.helpText}>Adjusts colors so they're easier to tell apart</Text>
        <View style={s.optionGrid}>
          {[
            { value: "none", label: "Off" },
            { value: "deuteranopia", label: "Red-Green (Common)" },
            { value: "protanopia", label: "Red-Blind" },
            { value: "tritanopia", label: "Blue-Yellow" },
          ].map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[s.optionButton, s.optionButtonWide, settings.colorBlindMode === opt.value && s.optionButtonActive]}
              onPress={() => updateSettings({ colorBlindMode: opt.value })}
            >
              <Text style={[s.optionText, settings.colorBlindMode === opt.value && s.optionTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* --- Units --- */}
      <Text style={s.sectionTitle}>Units</Text>
      <View style={s.card}>
        <Text style={s.label}>Weight Unit</Text>
        <View style={s.optionRow}>
          {["lbs", "kg"].map((unit) => (
            <TouchableOpacity
              key={unit}
              style={[s.optionButton, settings.weightUnit === unit && s.optionButtonActive]}
              onPress={() => updateSettings({ weightUnit: unit })}
            >
              <Text style={[s.optionText, settings.weightUnit === unit && s.optionTextActive]}>
                {unit.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* --- Data --- */}
      <Text style={s.sectionTitle}>Data</Text>
      <View style={s.card}>
        <TouchableOpacity style={s.dangerButton} onPress={clearAllData}>
          <Text style={s.dangerButtonText}>Clear All Data</Text>
        </TouchableOpacity>
        <Text style={s.helpText}>This cannot be undone.</Text>
      </View>

      {/* --- About --- */}
      <Text style={s.sectionTitle}>About</Text>
      <View style={s.card}>
        <Text style={s.aboutText}>Gym Tracker v2.0.0</Text>
        <Text style={s.helpText}>Track your workouts, connect with friends, and crush your goals.</Text>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingTop: 60, paddingBottom: 40 },
    heading: { fontSize: 32, fontWeight: "800", color: colors.text, marginBottom: 24 },
    sectionTitle: { fontSize: 14, fontWeight: "600", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, marginTop: 8 },
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, marginBottom: 16 },
    label: { fontSize: 16, fontWeight: "600", color: colors.text, marginBottom: 10 },
    helpText: { fontSize: 13, color: colors.textMuted, marginTop: 6 },
    divider: { height: 1, backgroundColor: colors.borderLight, marginVertical: 16 },
    optionRow: { flexDirection: "row", gap: 10 },
    optionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
    optionButton: { flex: 1, backgroundColor: colors.inputBg, borderRadius: 10, padding: 12, alignItems: "center", borderWidth: 2, borderColor: colors.border },
    optionButtonWide: { flexBasis: "45%", flexGrow: 0 },
    optionButtonActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    optionText: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
    optionTextActive: { color: colors.primary },
    dangerButton: { backgroundColor: colors.danger, borderRadius: 10, padding: 14, alignItems: "center" },
    dangerButtonText: { color: "#FFF", fontSize: 15, fontWeight: "700" },
    aboutText: { fontSize: 16, fontWeight: "600", color: colors.text },
  });
}
