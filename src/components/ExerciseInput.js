import { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from "react-native";
import { useTheme } from "../theme";

export default function ExerciseInput({ exercise, index, onChange, onRemove, pastExerciseNames }) {
  const { colors, settings } = useTheme();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const unit = settings.weightUnit || "lbs";

  const typed = exercise.name.toLowerCase().trim();
  const suggestions =
    typed.length > 0
      ? pastExerciseNames.filter(
          (name) =>
            name.toLowerCase().includes(typed) &&
            name.toLowerCase() !== typed
        )
      : [];

  function pickSuggestion(name) {
    onChange({ ...exercise, name });
    setShowSuggestions(false);
  }

  function addSet() {
    const lastSet = exercise.sets[exercise.sets.length - 1];
    onChange({
      ...exercise,
      sets: [
        ...exercise.sets,
        { reps: lastSet.reps || "", weight: lastSet.weight || "" },
      ],
    });
  }

  function removeSet(setIndex) {
    if (exercise.sets.length === 1) return;
    const newSets = [...exercise.sets];
    newSets.splice(setIndex, 1);
    onChange({ ...exercise, sets: newSets });
  }

  function updateSet(setIndex, field, value) {
    const newSets = [...exercise.sets];
    newSets[setIndex] = { ...newSets[setIndex], [field]: value };
    onChange({ ...exercise, sets: newSets });
  }

  const s = makeStyles(colors);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.label}>Exercise {index + 1}</Text>
        <TouchableOpacity onPress={onRemove}>
          <Text style={s.removeButton}>Remove</Text>
        </TouchableOpacity>
      </View>

      <View>
        <TextInput
          style={s.nameInput}
          placeholder="Exercise name (e.g. Bench Press)"
          placeholderTextColor={colors.placeholder}
          value={exercise.name}
          onChangeText={(text) => {
            onChange({ ...exercise, name: text });
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        />

        {showSuggestions && suggestions.length > 0 && (
          <View style={s.suggestionsBox}>
            {suggestions.slice(0, 5).map((name, i) => (
              <TouchableOpacity
                key={i}
                style={s.suggestionItem}
                onPress={() => pickSuggestion(name)}
              >
                <Text style={s.suggestionText}>{name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={s.setHeaderRow}>
        <Text style={[s.setHeaderText, { flex: 0.8 }]}>Set</Text>
        <Text style={[s.setHeaderText, { flex: 1 }]}>Reps</Text>
        <Text style={[s.setHeaderText, { flex: 1 }]}>Weight ({unit})</Text>
        <View style={{ width: 50 }} />
      </View>

      {exercise.sets.map((set, setIndex) => (
        <View key={setIndex} style={s.setRow}>
          <Text style={[s.setNumber, { flex: 0.8 }]}>{setIndex + 1}</Text>
          <TextInput
            style={[s.setInput, { flex: 1 }]}
            placeholder="10"
            placeholderTextColor={colors.placeholder}
            keyboardType="number-pad"
            value={set.reps}
            onChangeText={(text) => updateSet(setIndex, "reps", text)}
          />
          <TextInput
            style={[s.setInput, { flex: 1 }]}
            placeholder="135"
            placeholderTextColor={colors.placeholder}
            keyboardType="number-pad"
            value={set.weight}
            onChangeText={(text) => updateSet(setIndex, "weight", text)}
          />
          <TouchableOpacity
            style={s.removeSetButton}
            onPress={() => removeSet(setIndex)}
            disabled={exercise.sets.length === 1}
          >
            <Text style={[s.removeSetText, exercise.sets.length === 1 && { color: colors.border }]}>
              X
            </Text>
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity style={s.addSetButton} onPress={addSet}>
        <Text style={s.addSetText}>+ Add Set</Text>
      </TouchableOpacity>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container: { backgroundColor: colors.card, borderRadius: 20, padding: 18, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    label: { fontSize: 15, fontWeight: "700", color: colors.text },
    removeButton: { color: colors.danger, fontSize: 13, fontWeight: "600" },
    nameInput: { backgroundColor: colors.inputBgAlt, borderRadius: 14, padding: 14, fontSize: 16, borderWidth: 1.5, borderColor: colors.border, marginBottom: 2, color: colors.text },
    suggestionsBox: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, marginBottom: 10, overflow: "hidden" },
    suggestionItem: { paddingVertical: 13, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    suggestionText: { fontSize: 15, color: colors.text },
    setHeaderRow: { flexDirection: "row", alignItems: "center", marginBottom: 6, paddingHorizontal: 4, marginTop: 12, gap: 8 },
    setHeaderText: { fontSize: 11, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5 },
    setRow: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 8 },
    setNumber: { fontSize: 16, fontWeight: "800", color: colors.primary, textAlign: "center" },
    setInput: { backgroundColor: colors.inputBgAlt, borderRadius: 12, padding: 11, fontSize: 16, borderWidth: 1.5, borderColor: colors.border, textAlign: "center", color: colors.text },
    removeSetButton: { width: 44, alignItems: "center", justifyContent: "center", padding: 8 },
    removeSetText: { color: colors.danger, fontSize: 13, fontWeight: "700" },
    addSetButton: { backgroundColor: colors.addSetBg, borderRadius: 12, padding: 12, alignItems: "center", marginTop: 6 },
    addSetText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  });
}
