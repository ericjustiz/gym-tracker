import { useEffect, useState, useCallback, useContext } from "react";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Text, StatusBar, ActivityIndicator, View, TouchableOpacity, StyleSheet } from "react-native";
import HomeScreen from "./src/screens/HomeScreen";
import LogWorkoutScreen from "./src/screens/LogWorkoutScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import ProgressScreen from "./src/screens/ProgressScreen";
import ForumScreen from "./src/screens/ForumScreen";
import SocialScreen from "./src/screens/SocialScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import AuthScreen from "./src/screens/AuthScreen";
import { ThemeContext, getThemeColors, useTheme } from "./src/theme";
import { getSettings, saveSettings } from "./src/storage/settingsStorage";
import { AuthProvider, useAuth } from "./src/authContext";
import { isFirebaseConfigured } from "./src/firebase";

const Tab = createBottomTabNavigator();
const CommunityStackNav = createNativeStackNavigator();
const MoreStackNav = createNativeStackNavigator();
const AuthStackNav = createNativeStackNavigator();

function CommunityStack() {
  return (
    <CommunityStackNav.Navigator screenOptions={{ headerShown: false }}>
      <CommunityStackNav.Screen name="ForumMain" component={ForumScreen} />
      <CommunityStackNav.Screen name="SocialFromForum" component={SocialScreen} />
    </CommunityStackNav.Navigator>
  );
}

function MoreStack() {
  return (
    <MoreStackNav.Navigator screenOptions={{ headerShown: false }}>
      <MoreStackNav.Screen name="MoreMenu" component={MoreMenuScreen} />
      <MoreStackNav.Screen name="History" component={HistoryScreen} />
      <MoreStackNav.Screen name="Social" component={SocialScreen} />
      <MoreStackNav.Screen name="Settings" component={SettingsScreen} />
    </MoreStackNav.Navigator>
  );
}

function MoreMenuScreen({ navigation }) {
  const { colors } = useTheme();

  const items = [
    { name: "History", icon: "📋", desc: "View past workouts" },
    { name: "Social", icon: "👥", desc: "Friends & challenges" },
    { name: "Settings", icon: "⚙️", desc: "Theme, notifications, account" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 60, paddingHorizontal: 20 }}>
      <Text style={{ fontSize: 30, fontWeight: "900", color: colors.text, marginBottom: 24, letterSpacing: -0.5 }}>
        More
      </Text>
      {items.map((item) => (
        <TouchableOpacity
          key={item.name}
          style={{
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: 20,
            marginBottom: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
          }}
          onPress={() => navigation.navigate(item.name)}
          activeOpacity={0.7}
        >
          <View style={{
            width: 48, height: 48, borderRadius: 14, backgroundColor: colors.addButtonBg,
            alignItems: "center", justifyContent: "center",
          }}>
            <Text style={{ fontSize: 22 }}>{item.icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{item.name}</Text>
            <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>{item.desc}</Text>
          </View>
          <Text style={{ fontSize: 18, color: colors.textMuted }}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function MainTabs() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopWidth: 0,
          elevation: 12,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.08,
          shadowRadius: 16,
          height: 88,
          paddingBottom: 26,
          paddingTop: 12,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.placeholder,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", letterSpacing: 0.2 },
        tabBarIcon: () => {
          let icon = "";
          if (route.name === "Home") icon = "🏠";
          if (route.name === "Log") icon = "💪";
          if (route.name === "Community") icon = "💬";
          if (route.name === "Progress") icon = "📈";
          if (route.name === "More") icon = "⚙️";
          return <Text style={{ fontSize: 22 }}>{icon}</Text>;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Log" component={LogWorkoutScreen} />
      <Tab.Screen name="Community" component={CommunityStack} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="More" component={MoreStack} />
    </Tab.Navigator>
  );
}

function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const [settings, setSettings] = useState({
    theme: "light",
    colorBlindMode: "none",
    weightUnit: "lbs",
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const updateSettings = useCallback(async (newFields) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newFields };
      saveSettings(updated);
      return updated;
    });
  }, []);

  const colors = getThemeColors(settings.theme, settings.colorBlindMode);

  const navTheme = {
    ...(settings.theme === "dark" ? DarkTheme : DefaultTheme),
    colors: {
      ...(settings.theme === "dark" ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.tabBarBg,
    },
  };

  if (!loaded || authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const needsAuth = isFirebaseConfigured && !user;

  return (
    <ThemeContext.Provider value={{ colors, settings, updateSettings }}>
      <StatusBar barStyle={settings.theme === "dark" ? "light-content" : "dark-content"} />
      <NavigationContainer theme={navTheme}>
        {needsAuth ? (
          <AuthStackNav.Navigator screenOptions={{ headerShown: false }}>
            <AuthStackNav.Screen name="Auth" component={AuthScreen} />
          </AuthStackNav.Navigator>
        ) : (
          <MainTabs />
        )}
      </NavigationContainer>
    </ThemeContext.Provider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
