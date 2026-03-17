import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { getWorkouts, deleteWorkout, updateWorkout } from "../storage/workoutStorage";
import WorkoutCard from "../components/WorkoutCard";
import { useTheme } from "../theme";

export default function HistoryScreen() {
  const { colors } = useTheme();
  const [workouts, setWorkouts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadWorkouts();
    }, [])
  );

  async function loadWorkouts() {
    const data = await getWorkouts();
    setWorkouts(data);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadWorkouts();
    setRefreshing(false);
  }

  async function handleDelete(id) {
    if (Platform.OS === "web") {
      if (window.confirm("Are you sure you want to delete this workout?")) {
        await deleteWorkout(id);
        await loadWorkouts();
      }
    } else {
      const { Alert } = require("react-native");
      Alert.alert(
        "Delete Workout",
        "Are you sure you want to delete this workout?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              await deleteWorkout(id);
              await loadWorkouts();
            },
          },
        ]
      );
    }
  }

  async function handleSave(id, updatedFields) {
    await updateWorkout(id, updatedFields);
    await loadWorkouts();
  }

  const s = makeStyles(colors);

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Text style={s.heading}>History</Text>

      {workouts.length === 0 ? (
        <View style={s.emptyState}>
          <Text style={s.emptyTitle}>No workouts yet</Text>
          <Text style={s.emptyText}>
            Your completed workouts will show up here.
          </Text>
        </View>
      ) : (
        <>
          <Text style={s.count}>
            {workouts.length} workout{workouts.length !== 1 ? "s" : ""} logged
          </Text>
          {workouts.map((workout) => (
            <WorkoutCard
              key={workout.id}
              workout={workout}
              onDelete={handleDelete}
              onSave={handleSave}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingTop: 60, paddingBottom: 40 },
    heading: { fontSize: 32, fontWeight: "800", color: colors.text, marginBottom: 4 },
    count: { fontSize: 14, color: colors.textMuted, marginBottom: 20 },
    emptyState: { alignItems: "center", paddingTop: 60 },
    emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
    emptyText: { fontSize: 15, color: colors.textMuted, textAlign: "center", marginTop: 8 },
  });
}
