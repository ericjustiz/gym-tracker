import { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from "react-native";
import { useTheme } from "../theme";

function getSets(exercise) {
  if (Array.isArray(exercise.sets)) return exercise.sets;
  const count = parseInt(exercise.sets) || 1;
  return Array.from({ length: count }, () => ({
    reps: exercise.reps || "0",
    weight: exercise.weight || "0",
  }));
}

function exerciseVolume(exercise) {
  return getSets(exercise).reduce((sum, set) => {
    const reps = parseInt(set.reps) || 0;
    const weight = parseInt(set.weight) || 0;
    return sum + reps * weight;
  }, 0);
}

function normalizeExercises(exercises) {
  return exercises.map((ex) => ({
    name: ex.name || "",
    sets: getSets(ex),
  }));
}

export default function WorkoutCard({ workout, onDelete, onSave }) {
  const { colors, settings } = useTheme();
  const unit = settings.weightUnit || "lbs";
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(workout.title || "Workout");
  const [editExercises, setEditExercises] = useState(
    normalizeExercises(workout.exercises)
  );

  const date = new Date(workout.date);
  const formattedDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const formattedTime = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  const displayExercises = editing ? editExercises : workout.exercises;
  const totalVolume = displayExercises.reduce((sum, ex) => sum + exerciseVolume(ex), 0);
  const totalSets = displayExercises.reduce((sum, ex) => sum + getSets(ex).length, 0);

  function startEditing() {
    setEditTitle(workout.title || "Workout");
    setEditExercises(normalizeExercises(workout.exercises));
    setEditing(true);
  }

  function cancelEditing() { setEditing(false); }

  function handleSave() {
    const validExercises = editExercises.filter((ex) => ex.name.trim() !== "");
    if (validExercises.length === 0) return;
    onSave(workout.id, { title: editTitle.trim() || "Workout", exercises: validExercises });
    setEditing(false);
  }

  function updateExerciseName(exIndex, name) {
    const copy = [...editExercises];
    copy[exIndex] = { ...copy[exIndex], name };
    setEditExercises(copy);
  }

  function updateSet(exIndex, setIndex, field, value) {
    const copy = [...editExercises];
    const newSets = [...copy[exIndex].sets];
    newSets[setIndex] = { ...newSets[setIndex], [field]: value };
    copy[exIndex] = { ...copy[exIndex], sets: newSets };
    setEditExercises(copy);
  }

  function addSet(exIndex) {
    const copy = [...editExercises];
    const lastSet = copy[exIndex].sets[copy[exIndex].sets.length - 1];
    copy[exIndex] = {
      ...copy[exIndex],
      sets: [...copy[exIndex].sets, { reps: lastSet.reps || "", weight: lastSet.weight || "" }],
    };
    setEditExercises(copy);
  }

  function removeSet(exIndex, setIndex) {
    const copy = [...editExercises];
    if (copy[exIndex].sets.length <= 1) return;
    const newSets = [...copy[exIndex].sets];
    newSets.splice(setIndex, 1);
    copy[exIndex] = { ...copy[exIndex], sets: newSets };
    setEditExercises(copy);
  }

  function addExercise() {
    setEditExercises([...editExercises, { name: "", sets: [{ reps: "", weight: "" }] }]);
  }

  function removeExercise(exIndex) {
    if (editExercises.length <= 1) return;
    const copy = [...editExercises];
    copy.splice(exIndex, 1);
    setEditExercises(copy);
  }

  const s = makeStyles(colors);

  // --- READ-ONLY VIEW ---
  if (!editing) {
    return (
      <View style={s.card}>
        <View style={s.headerRow}>
          <View>
            <Text style={s.title}>{workout.title || "Workout"}</Text>
            <Text style={s.date}>{formattedDate} at {formattedTime}</Text>
          </View>
          <View style={s.actionButtons}>
            <TouchableOpacity onPress={startEditing}>
              <Text style={s.editButton}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onDelete(workout.id)}>
              <Text style={s.deleteButton}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statNumber}>{workout.exercises.length}</Text>
            <Text style={s.statLabel}>Exercises</Text>
          </View>
          <View style={s.stat}>
            <Text style={s.statNumber}>{totalSets}</Text>
            <Text style={s.statLabel}>Sets</Text>
          </View>
          <View style={s.stat}>
            <Text style={s.statNumber}>{totalVolume.toLocaleString()}</Text>
            <Text style={s.statLabel}>Total {unit}</Text>
          </View>
        </View>

        {workout.exercises.map((ex, i) => {
          const sets = getSets(ex);
          return (
            <View key={i} style={s.exerciseBlock}>
              <Text style={s.exerciseName}>{ex.name || "Unnamed"}</Text>
              {sets.map((set, j) => (
                <View key={j} style={s.setRow}>
                  <Text style={s.setLabel}>Set {j + 1}</Text>
                  <Text style={s.setDetail}>{set.reps} reps @ {set.weight} {unit}</Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    );
  }

  // --- EDIT VIEW ---
  return (
    <View style={[s.card, s.cardEditing]}>
      <Text style={s.editHeading}>Editing Workout</Text>

      <Text style={s.fieldLabel}>Workout Name</Text>
      <TextInput style={s.editInput} value={editTitle} onChangeText={setEditTitle} placeholder="Workout name" placeholderTextColor={colors.placeholder} />

      {editExercises.map((ex, exIndex) => (
        <View key={exIndex} style={s.editExerciseBlock}>
          <View style={s.editExerciseHeader}>
            <Text style={s.fieldLabel}>Exercise {exIndex + 1}</Text>
            {editExercises.length > 1 && (
              <TouchableOpacity onPress={() => removeExercise(exIndex)}>
                <Text style={s.removeText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>

          <TextInput style={s.editInput} value={ex.name} onChangeText={(text) => updateExerciseName(exIndex, text)} placeholder="Exercise name" placeholderTextColor={colors.placeholder} />

          <View style={s.editSetHeaderRow}>
            <Text style={[s.editSetHeader, { flex: 0.6 }]}>Set</Text>
            <Text style={[s.editSetHeader, { flex: 1 }]}>Reps</Text>
            <Text style={[s.editSetHeader, { flex: 1 }]}>Weight</Text>
            <View style={{ width: 36 }} />
          </View>

          {ex.sets.map((set, setIndex) => (
            <View key={setIndex} style={s.editSetRow}>
              <Text style={[s.editSetNumber, { flex: 0.6 }]}>{setIndex + 1}</Text>
              <TextInput style={[s.editSetInput, { flex: 1 }]} value={set.reps} onChangeText={(text) => updateSet(exIndex, setIndex, "reps", text)} keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.placeholder} />
              <TextInput style={[s.editSetInput, { flex: 1 }]} value={set.weight} onChangeText={(text) => updateSet(exIndex, setIndex, "weight", text)} keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.placeholder} />
              <TouchableOpacity style={s.editRemoveSetBtn} onPress={() => removeSet(exIndex, setIndex)} disabled={ex.sets.length <= 1}>
                <Text style={[s.removeText, ex.sets.length <= 1 && { color: colors.border }]}>X</Text>
              </TouchableOpacity>
            </View>
          ))}

          <TouchableOpacity style={s.editAddSetBtn} onPress={() => addSet(exIndex)}>
            <Text style={s.editAddSetText}>+ Add Set</Text>
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity style={s.editAddExerciseBtn} onPress={addExercise}>
        <Text style={s.editAddSetText}>+ Add Exercise</Text>
      </TouchableOpacity>

      <View style={s.editActionRow}>
        <TouchableOpacity style={s.cancelBtn} onPress={cancelEditing}>
          <Text style={s.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.saveBtn} onPress={handleSave}>
          <Text style={s.saveBtnText}>Save Changes</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
    cardEditing: { borderWidth: 2, borderColor: colors.cardEditing },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
    actionButtons: { flexDirection: "row", gap: 14 },
    title: { fontSize: 20, fontWeight: "700", color: colors.text },
    date: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
    editButton: { color: colors.primary, fontSize: 14, fontWeight: "600" },
    deleteButton: { color: colors.danger, fontSize: 14, fontWeight: "500" },
    statsRow: { flexDirection: "row", gap: 20, marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    stat: { alignItems: "center" },
    statNumber: { fontSize: 18, fontWeight: "700", color: colors.primary },
    statLabel: { fontSize: 12, color: colors.textMuted },
    exerciseBlock: { marginBottom: 10 },
    exerciseName: { fontSize: 15, fontWeight: "600", color: colors.text, marginBottom: 4 },
    setRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingLeft: 12 },
    setLabel: { fontSize: 13, color: colors.textMuted },
    setDetail: { fontSize: 14, color: colors.textSecondary },
    // Edit styles
    editHeading: { fontSize: 18, fontWeight: "700", color: colors.primary, marginBottom: 14 },
    fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted, textTransform: "uppercase", marginBottom: 4 },
    editInput: { backgroundColor: colors.inputBgAlt, borderRadius: 8, padding: 10, fontSize: 15, borderWidth: 1, borderColor: colors.border, marginBottom: 10, color: colors.text },
    editExerciseBlock: { backgroundColor: colors.inputBgAlt, borderRadius: 10, padding: 12, marginBottom: 10 },
    editExerciseHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
    removeText: { color: colors.danger, fontSize: 13, fontWeight: "600" },
    editSetHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
    editSetHeader: { fontSize: 11, fontWeight: "600", color: colors.textMuted, textTransform: "uppercase", textAlign: "center" },
    editSetRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
    editSetNumber: { fontSize: 14, fontWeight: "700", color: colors.primary, textAlign: "center" },
    editSetInput: { backgroundColor: colors.inputBg, borderRadius: 6, padding: 8, fontSize: 14, borderWidth: 1, borderColor: colors.border, textAlign: "center", color: colors.text },
    editRemoveSetBtn: { width: 36, alignItems: "center", justifyContent: "center" },
    editAddSetBtn: { backgroundColor: colors.addSetBg, borderRadius: 6, padding: 8, alignItems: "center", marginTop: 4 },
    editAddExerciseBtn: { backgroundColor: colors.addButtonBg, borderRadius: 8, padding: 10, alignItems: "center", marginBottom: 12 },
    editAddSetText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
    editActionRow: { flexDirection: "row", gap: 10 },
    cancelBtn: { flex: 1, backgroundColor: colors.inputBgAlt, borderRadius: 10, padding: 12, alignItems: "center" },
    cancelBtnText: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
    saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 10, padding: 12, alignItems: "center" },
    saveBtnText: { color: colors.textInverse, fontSize: 15, fontWeight: "700" },
  });
}
