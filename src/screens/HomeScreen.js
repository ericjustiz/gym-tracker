import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { getWorkouts, getStreak } from "../storage/workoutStorage";
import { useTheme } from "../theme";
import { useAuth } from "../authContext";
import { isFirebaseConfigured, db } from "../firebase";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";

function getSets(exercise) {
  if (Array.isArray(exercise.sets)) return exercise.sets;
  const count = parseInt(exercise.sets) || 1;
  return Array.from({ length: count }, () => ({
    reps: exercise.reps || "0",
    weight: exercise.weight || "0",
  }));
}

function formatVolume(vol) {
  if (vol > 999999) return `${(vol / 1000000).toFixed(1)}M`;
  if (vol > 999) return `${(vol / 1000).toFixed(1)}K`;
  return vol;
}

function filterByPeriod(workouts, period) {
  if (period === "all") return workouts;
  const now = new Date();
  let cutoff;
  if (period === "daily") {
    cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else {
    cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  return workouts.filter((w) => new Date(w.date) >= cutoff);
}

function calcStats(workouts) {
  const totalWorkouts = workouts.length;
  const totalExercises = workouts.reduce((sum, w) => sum + w.exercises.length, 0);
  const totalSets = workouts.reduce(
    (sum, w) => sum + w.exercises.reduce((exSum, ex) => exSum + getSets(ex).length, 0), 0
  );
  const totalVolume = workouts.reduce(
    (sum, w) =>
      sum + w.exercises.reduce(
        (exSum, ex) =>
          exSum + getSets(ex).reduce((setSum, set) => {
            return setSum + (parseInt(set.reps) || 0) * (parseInt(set.weight) || 0);
          }, 0), 0
      ), 0
  );
  const exerciseCounts = {};
  workouts.forEach((w) => {
    w.exercises.forEach((ex) => {
      if (ex.name) {
        const name = ex.name.toLowerCase().trim();
        exerciseCounts[name] = (exerciseCounts[name] || 0) + 1;
      }
    });
  });
  const favoriteExercise =
    Object.entries(exerciseCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "None yet";
  return { totalWorkouts, totalExercises, totalSets, totalVolume, favoriteExercise };
}

export default function HomeScreen() {
  const { colors, settings } = useTheme();
  const { user, profile } = useAuth();
  const [workouts, setWorkouts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState("all");
  const [streak, setStreak] = useState(0);
  const [topPosts, setTopPosts] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const [data, currentStreak] = await Promise.all([getWorkouts(), getStreak()]);
    setWorkouts(data);
    setStreak(currentStreak);

    if (isFirebaseConfigured && user) {
      try {
        const q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(20));
        const snap = await getDocs(q);
        const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        posts.sort(
          (a, b) =>
            (b.upvotes?.length || 0) - (b.downvotes?.length || 0) -
            ((a.upvotes?.length || 0) - (a.downvotes?.length || 0))
        );
        setTopPosts(posts.slice(0, 3));
      } catch (err) {
        console.log("Error loading top posts:", err);
      }
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const unit = settings.weightUnit || "lbs";
  const filtered = filterByPeriod(workouts, period);
  const stats = calcStats(filtered);
  const periodLabel = period === "daily" ? "Today" : period === "weekly" ? "This Week" : "All Time";
  const s = makeStyles(colors);

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Greeting */}
      <Text style={s.greeting}>
        {profile ? `Hey, ${profile.displayName}` : "Workout Tracker"}
      </Text>
      <Text style={s.subtitle}>Your fitness journey at a glance</Text>

      {/* Streak banner */}
      <View style={s.streakCard}>
        <View style={s.streakLeft}>
          <Text style={s.streakEmoji}>🔥</Text>
          <View>
            <Text style={s.streakNumber}>{streak}</Text>
            <Text style={s.streakLabel}>Day Streak</Text>
          </View>
        </View>
        <Text style={s.streakMsg}>
          {streak === 0 ? "Start today!" : streak < 7 ? "Keep going!" : "On fire!"}
        </Text>
      </View>

      {/* Period toggle */}
      <View style={s.periodRow}>
        {["daily", "weekly", "all"].map((p) => (
          <TouchableOpacity
            key={p}
            style={[s.periodBtn, period === p && s.periodBtnActive]}
            onPress={() => setPeriod(p)}
          >
            <Text style={[s.periodText, period === p && s.periodTextActive]}>
              {p === "daily" ? "Today" : p === "weekly" ? "Week" : "All Time"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Stats grid */}
      <View style={s.statsGrid}>
        <View style={[s.statCard, { backgroundColor: colors.statBlue }]}>
          <Text style={s.statNumber}>{stats.totalWorkouts}</Text>
          <Text style={s.statLabel}>Workouts</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: colors.statGreen }]}>
          <Text style={s.statNumber}>{stats.totalExercises}</Text>
          <Text style={s.statLabel}>Exercises</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: colors.statPink }]}>
          <Text style={s.statNumber}>{stats.totalSets}</Text>
          <Text style={s.statLabel}>Sets</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: colors.statOrange }]}>
          <Text style={s.statNumber}>{formatVolume(stats.totalVolume)}</Text>
          <Text style={s.statLabel}>{unit} Lifted</Text>
        </View>
      </View>

      {/* Favorite exercise */}
      <View style={[s.highlightCard, { backgroundColor: colors.statPurple }]}>
        <Text style={s.highlightLabel}>{periodLabel} — Top Exercise</Text>
        <Text style={s.highlightValue}>
          {stats.favoriteExercise.charAt(0).toUpperCase() + stats.favoriteExercise.slice(1)}
        </Text>
      </View>

      {/* Top Community Posts */}
      {topPosts.length > 0 && (
        <>
          <Text style={s.sectionTitle}>Trending in Community</Text>
          {topPosts.map((post) => {
            const score = (post.upvotes?.length || 0) - (post.downvotes?.length || 0);
            return (
              <View key={post.id} style={s.postCard}>
                <View style={s.postVote}>
                  <Text style={s.postVoteText}>▲ {score}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.postTitle} numberOfLines={1}>{post.title}</Text>
                  <Text style={s.postMeta}>{post.authorName} · {post.tag}</Text>
                </View>
              </View>
            );
          })}
        </>
      )}

      {/* Empty states */}
      {workouts.length === 0 && (
        <View style={s.emptyState}>
          <Text style={s.emptyEmoji}>🏋️</Text>
          <Text style={s.emptyTitle}>No workouts yet!</Text>
          <Text style={s.emptyText}>Tap the "Log" tab to record your first workout.</Text>
        </View>
      )}

      {workouts.length > 0 && stats.totalWorkouts === 0 && (
        <View style={s.emptyState}>
          <Text style={s.emptyTitle}>No workouts {periodLabel.toLowerCase()}</Text>
          <Text style={s.emptyText}>Switch to a different time period or log a new workout!</Text>
        </View>
      )}
    </ScrollView>
  );
}

function makeStyles(c) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, paddingTop: 60, paddingBottom: 30 },
    greeting: { fontSize: 30, fontWeight: "900", color: c.text, letterSpacing: -0.5 },
    subtitle: { fontSize: 15, color: c.textMuted, marginTop: 4, marginBottom: 20 },

    // Streak
    streakCard: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      backgroundColor: c.card, borderRadius: 20, padding: 20, marginBottom: 20,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4,
      borderLeftWidth: 4, borderLeftColor: "#F59E0B",
    },
    streakLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
    streakEmoji: { fontSize: 32 },
    streakNumber: { fontSize: 32, fontWeight: "900", color: c.text, lineHeight: 36 },
    streakLabel: { fontSize: 12, fontWeight: "600", color: c.textMuted, textTransform: "uppercase", letterSpacing: 0.5 },
    streakMsg: { fontSize: 13, fontWeight: "600", color: "#F59E0B", backgroundColor: c.statOrange, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, overflow: "hidden" },

    // Period
    periodRow: { flexDirection: "row", backgroundColor: c.card, borderRadius: 14, padding: 4, marginBottom: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
    periodBtn: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 11 },
    periodBtnActive: { backgroundColor: c.primary },
    periodText: { fontSize: 14, fontWeight: "600", color: c.textMuted },
    periodTextActive: { color: c.textInverse },

    // Stats
    statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 16 },
    statCard: { width: "47%", flexGrow: 1, borderRadius: 20, padding: 20, alignItems: "center" },
    statNumber: { fontSize: 30, fontWeight: "900", color: c.text, letterSpacing: -1 },
    statLabel: { fontSize: 12, fontWeight: "600", color: c.textSecondary, marginTop: 4, textTransform: "uppercase", letterSpacing: 0.5 },

    // Highlight
    highlightCard: { borderRadius: 20, padding: 22, alignItems: "center", marginBottom: 24 },
    highlightLabel: { fontSize: 12, fontWeight: "600", color: c.textSecondary, textTransform: "uppercase", letterSpacing: 0.5 },
    highlightValue: { fontSize: 24, fontWeight: "800", color: c.text, marginTop: 6 },

    // Posts
    sectionTitle: { fontSize: 18, fontWeight: "800", color: c.text, marginBottom: 12, letterSpacing: -0.3 },
    postCard: {
      flexDirection: "row", alignItems: "center", backgroundColor: c.card, borderRadius: 16, padding: 16, marginBottom: 10, gap: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    },
    postVote: { backgroundColor: c.addButtonBg, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
    postVoteText: { fontSize: 13, fontWeight: "800", color: c.primary },
    postTitle: { fontSize: 15, fontWeight: "600", color: c.text },
    postMeta: { fontSize: 12, color: c.textMuted, marginTop: 3 },

    // Empty
    emptyState: { alignItems: "center", paddingTop: 32 },
    emptyEmoji: { fontSize: 48, marginBottom: 12 },
    emptyTitle: { fontSize: 20, fontWeight: "700", color: c.text },
    emptyText: { fontSize: 15, color: c.textMuted, textAlign: "center", marginTop: 8, lineHeight: 22 },
  });
}
