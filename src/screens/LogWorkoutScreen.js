import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import ExerciseInput from "../components/ExerciseInput";
import { addWorkout, getExerciseNames } from "../storage/workoutStorage";
import { useTheme } from "../theme";

function emptyExercise() {
  return { name: "", sets: [{ reps: "", weight: "" }] };
}

export default function LogWorkoutScreen({ navigation }) {
  const { colors } = useTheme();
  const [title, setTitle] = useState("");
  const [exercises, setExercises] = useState([emptyExercise()]);
  const [pastExerciseNames, setPastExerciseNames] = useState([]);

  useFocusEffect(
    useCallback(() => {
      getExerciseNames().then(setPastExerciseNames);
    }, [])
  );

  function updateExercise(index, updatedExercise) {
    const copy = [...exercises];
    copy[index] = updatedExercise;
    setExercises(copy);
  }

  function addExercise() {
    setExercises([...exercises, emptyExercise()]);
  }

  function showAlert(title, message, onOk) {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
      if (onOk) onOk();
    } else {
      const { Alert } = require("react-native");
      Alert.alert(title, message, onOk ? [{ text: "OK", onPress: onOk }] : undefined);
    }
  }

  function removeExercise(index) {
    if (exercises.length === 1) {
      showAlert("Oops", "You need at least one exercise!");
      return;
    }
    const copy = [...exercises];
    copy.splice(index, 1);
    setExercises(copy);
  }

  async function saveWorkout() {
    const hasValidExercise = exercises.some((ex) => ex.name.trim() !== "");
    if (!hasValidExercise) {
      showAlert("Missing Info", "Please enter a name for at least one exercise.");
      return;
    }

    const validExercises = exercises.filter((ex) => ex.name.trim() !== "");

    await addWorkout({
      title: title.trim() || "Workout",
      exercises: validExercises,
    });

    showAlert("Saved!", "Your workout has been logged.", () => {
      setTitle("");
      setExercises([emptyExercise()]);
      navigation.navigate("Home");
    });
  }

  const s = makeStyles(colors);

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.heading}>Log Workout</Text>

        <Text style={s.label}>Workout Name</Text>
        <TextInput
          style={s.titleInput}
          placeholder='e.g. "Chest Day" or "Pull Day"'
          placeholderTextColor={colors.placeholder}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={s.label}>Exercises</Text>

        {exercises.map((exercise, index) => (
          <ExerciseInput
            key={index}
            exercise={exercise}
            index={index}
            onChange={(updated) => updateExercise(index, updated)}
            onRemove={() => removeExercise(index)}
            pastExerciseNames={pastExerciseNames}
          />
        ))}

        <TouchableOpacity style={s.addButton} onPress={addExercise}>
          <Text style={s.addButtonText}>+ Add Exercise</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.saveButton} onPress={saveWorkout}>
          <Text style={s.saveButtonText}>Save Workout</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingTop: 60, paddingBottom: 40 },
    heading: { fontSize: 30, fontWeight: "900", color: colors.text, marginBottom: 24, letterSpacing: -0.5 },
    label: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.8 },
    titleInput: { backgroundColor: colors.inputBg, borderRadius: 16, padding: 16, fontSize: 16, borderWidth: 1.5, borderColor: colors.border, marginBottom: 24, color: colors.text },
    addButton: { backgroundColor: colors.addButtonBg, borderRadius: 16, padding: 16, alignItems: "center", marginBottom: 14 },
    addButtonText: { color: colors.primary, fontSize: 15, fontWeight: "700" },
    saveButton: { backgroundColor: colors.primary, borderRadius: 16, padding: 18, alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
    saveButtonText: { color: colors.textInverse, fontSize: 17, fontWeight: "800", letterSpacing: 0.3 },
  });
}
