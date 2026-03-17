import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { useTheme } from "../theme";

export default function AuthScreen() {
  const { colors } = useTheme();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError("");
    if (!email.trim() || !password.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    if (isSignUp && !displayName.trim()) {
      setError("Please enter a display name.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        // Generate a unique 6-character friend code
        const friendCode = cred.user.uid.slice(0, 3).toUpperCase() +
          Math.random().toString(36).slice(2, 5).toUpperCase();
        await setDoc(doc(db, "users", cred.user.uid), {
          displayName: displayName.trim(),
          email: email.trim(),
          friendCode,
          createdAt: new Date().toISOString(),
          streak: 0,
          lastWorkoutDate: null,
          followers: [],
          following: [],
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/invalid-credential") {
        setError("Wrong email or password.");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  const s = makeStyles(colors);

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {/* Branding */}
        <View style={s.brandSection}>
          <View style={s.logoCircle}>
            <Text style={s.logoEmoji}>💪</Text>
          </View>
          <Text style={s.logo}>Gym Tracker</Text>
          <Text style={s.tagline}>
            {isSignUp ? "Start your fitness journey" : "Welcome back, champion"}
          </Text>
        </View>

        {/* Form */}
        <View style={s.formCard}>
          {isSignUp && (
            <View style={s.inputWrapper}>
              <Text style={s.inputLabel}>Display Name</Text>
              <TextInput
                style={s.input}
                placeholder="What should we call you?"
                placeholderTextColor={colors.placeholder}
                value={displayName}
                onChangeText={setDisplayName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={s.inputWrapper}>
            <Text style={s.inputLabel}>Email</Text>
            <TextInput
              style={s.input}
              placeholder="your@email.com"
              placeholderTextColor={colors.placeholder}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={s.inputWrapper}>
            <Text style={s.inputLabel}>Password</Text>
            <TextInput
              style={s.input}
              placeholder="At least 6 characters"
              placeholderTextColor={colors.placeholder}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {error ? <Text style={s.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[s.button, loading && s.buttonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={s.buttonText}>
              {loading ? "Please wait..." : isSignUp ? "Create Account" : "Log In"}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={s.switchBtn}
          onPress={() => { setIsSignUp(!isSignUp); setError(""); }}
        >
          <Text style={s.switchText}>
            {isSignUp
              ? "Already have an account? "
              : "Don't have an account? "}
            <Text style={s.switchTextBold}>
              {isSignUp ? "Log In" : "Sign Up"}
            </Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, justifyContent: "center", padding: 24 },
    brandSection: { alignItems: "center", marginBottom: 32 },
    logoCircle: {
      width: 80, height: 80, borderRadius: 24, backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center", marginBottom: 16,
    },
    logoEmoji: { fontSize: 36 },
    logo: { fontSize: 34, fontWeight: "900", color: colors.text, letterSpacing: -1 },
    tagline: { fontSize: 16, color: colors.textMuted, marginTop: 6 },
    formCard: {
      backgroundColor: colors.card, borderRadius: 24, padding: 24,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08, shadowRadius: 16, elevation: 5,
    },
    inputWrapper: { marginBottom: 16 },
    inputLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 6, marginLeft: 4 },
    input: {
      backgroundColor: colors.inputBgAlt, borderRadius: 14, padding: 15, fontSize: 16,
      borderWidth: 1.5, borderColor: colors.border, color: colors.text,
    },
    error: { color: colors.danger, fontSize: 14, textAlign: "center", marginBottom: 14, fontWeight: "500" },
    button: {
      backgroundColor: colors.primary, borderRadius: 14, padding: 17,
      alignItems: "center", marginTop: 8,
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: colors.textInverse, fontSize: 17, fontWeight: "700", letterSpacing: 0.3 },
    switchBtn: { marginTop: 24, alignItems: "center" },
    switchText: { color: colors.textMuted, fontSize: 15 },
    switchTextBold: { color: colors.primary, fontWeight: "700" },
  });
}
