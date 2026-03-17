import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  RefreshControl,
  Modal,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../theme";
import { getBodyWeights, addBodyWeight, deleteBodyWeight, updateBodyWeight } from "../storage/bodyWeightStorage";
import { getProgressPhotos, addProgressPhoto, deleteProgressPhoto, updateProgressPhoto } from "../storage/progressPhotoStorage";
import { getWorkouts, updateWorkout } from "../storage/workoutStorage";
import SimpleGraph from "../components/SimpleGraph";

function getSets(exercise) {
  if (Array.isArray(exercise.sets)) return exercise.sets;
  const count = parseInt(exercise.sets) || 1;
  return Array.from({ length: count }, () => ({
    reps: exercise.reps || "0",
    weight: exercise.weight || "0",
  }));
}

export default function ProgressScreen() {
  const { colors, settings } = useTheme();
  const unit = settings.weightUnit || "lbs";

  const [tab, setTab] = useState("weight"); // "weight", "gym", "photos"
  const [refreshing, setRefreshing] = useState(false);

  // Body weight state
  const [bodyWeights, setBodyWeights] = useState([]);
  const [newWeight, setNewWeight] = useState("");
  const [newNote, setNewNote] = useState("");

  // Gym progress state
  const [workouts, setWorkouts] = useState([]);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [exerciseNames, setExerciseNames] = useState([]);

  // Gym edit state
  const [editingGymWorkoutId, setEditingGymWorkoutId] = useState(null);
  const [editGymSets, setEditGymSets] = useState([]);

  // Body weight edit state
  const [editingWeightId, setEditingWeightId] = useState(null);
  const [editWeightVal, setEditWeightVal] = useState("");
  const [editWeightNote, setEditWeightNote] = useState("");

  // Photo state
  const [photos, setPhotos] = useState([]);
  const [photoNote, setPhotoNote] = useState("");
  const [viewingPhoto, setViewingPhoto] = useState(null);
  const [editingPhotoNote, setEditingPhotoNote] = useState(false);
  const [editPhotoNoteVal, setEditPhotoNoteVal] = useState("");

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [])
  );

  async function loadAll() {
    const [bw, w, p] = await Promise.all([
      getBodyWeights(),
      getWorkouts(),
      getProgressPhotos(),
    ]);
    setBodyWeights(bw);
    setWorkouts(w);
    setPhotos(p);

    // Build unique exercise names from workouts
    const names = new Set();
    w.forEach((workout) => {
      workout.exercises.forEach((ex) => {
        if (ex.name && ex.name.trim()) names.add(ex.name.trim());
      });
    });
    const sorted = [...names].sort();
    setExerciseNames(sorted);
    if (!selectedExercise && sorted.length > 0) {
      setSelectedExercise(sorted[0]);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }

  // --- Body Weight ---
  async function handleAddWeight() {
    const val = parseFloat(newWeight);
    if (isNaN(val) || val <= 0) {
      doAlert("Enter a valid weight");
      return;
    }
    await addBodyWeight(val, newNote.trim());
    setNewWeight("");
    setNewNote("");
    const updated = await getBodyWeights();
    setBodyWeights(updated);
  }

  async function handleDeleteWeight(id) {
    const confirmed = Platform.OS === "web"
      ? window.confirm("Delete this entry?")
      : await new Promise((res) => {
          const { Alert } = require("react-native");
          Alert.alert("Delete", "Delete this entry?", [
            { text: "Cancel", onPress: () => res(false) },
            { text: "Delete", style: "destructive", onPress: () => res(true) },
          ]);
        });
    if (confirmed) {
      await deleteBodyWeight(id);
      const updated = await getBodyWeights();
      setBodyWeights(updated);
    }
  }

  function startEditWeight(entry) {
    setEditingWeightId(entry.id);
    setEditWeightVal(String(entry.weight));
    setEditWeightNote(entry.note || "");
  }

  async function handleSaveWeight() {
    const val = parseFloat(editWeightVal);
    if (isNaN(val) || val <= 0) {
      doAlert("Enter a valid weight");
      return;
    }
    await updateBodyWeight(editingWeightId, val, editWeightNote.trim());
    setEditingWeightId(null);
    const updated = await getBodyWeights();
    setBodyWeights(updated);
  }

  // --- Gym weight edit ---
  // Get workouts that contain the selected exercise, for the history list
  function getWorkoutsForExercise(exerciseName) {
    if (!exerciseName) return [];
    return workouts.filter((w) =>
      w.exercises.some(
        (ex) => ex.name && ex.name.trim().toLowerCase() === exerciseName.toLowerCase()
      )
    );
  }

  function startEditGym(workout, exerciseName) {
    const ex = workout.exercises.find(
      (e) => e.name && e.name.trim().toLowerCase() === exerciseName.toLowerCase()
    );
    if (!ex) return;
    const sets = getSets(ex).map((s) => ({ reps: String(s.reps), weight: String(s.weight) }));
    setEditingGymWorkoutId(workout.id);
    setEditGymSets(sets);
  }

  function updateGymSet(index, field, value) {
    const copy = [...editGymSets];
    copy[index] = { ...copy[index], [field]: value };
    setEditGymSets(copy);
  }

  function addGymSet() {
    const last = editGymSets[editGymSets.length - 1] || { reps: "", weight: "" };
    setEditGymSets([...editGymSets, { reps: last.reps, weight: last.weight }]);
  }

  function removeGymSet(index) {
    if (editGymSets.length <= 1) return;
    const copy = [...editGymSets];
    copy.splice(index, 1);
    setEditGymSets(copy);
  }

  async function handleSaveGym() {
    const workout = workouts.find((w) => w.id === editingGymWorkoutId);
    if (!workout) return;

    const updatedExercises = workout.exercises.map((ex) => {
      if (ex.name && ex.name.trim().toLowerCase() === selectedExercise.toLowerCase()) {
        return { ...ex, sets: editGymSets };
      }
      return ex;
    });

    await updateWorkout(editingGymWorkoutId, { exercises: updatedExercises });
    setEditingGymWorkoutId(null);
    const updated = await getWorkouts();
    setWorkouts(updated);
  }

  // --- Photo edit ---
  function startEditPhotoNote() {
    setEditingPhotoNote(true);
    setEditPhotoNoteVal(viewingPhoto.note || "");
  }

  async function handleSavePhotoNote() {
    await updateProgressPhoto(viewingPhoto.id, editPhotoNoteVal.trim());
    const updated = await getProgressPhotos();
    setPhotos(updated);
    setViewingPhoto({ ...viewingPhoto, note: editPhotoNoteVal.trim() });
    setEditingPhotoNote(false);
  }

  // --- Gym Progress ---
  function getExerciseProgress(exerciseName) {
    // For each workout that has this exercise, get the max weight used
    const dataPoints = [];
    // Go through workouts oldest to newest
    const sorted = [...workouts].reverse();
    for (const w of sorted) {
      for (const ex of w.exercises) {
        if (ex.name && ex.name.trim().toLowerCase() === exerciseName.toLowerCase()) {
          const sets = getSets(ex);
          const maxWeight = Math.max(...sets.map((s) => parseInt(s.weight) || 0));
          if (maxWeight > 0) {
            const d = new Date(w.date);
            dataPoints.push({
              label: `${d.getMonth() + 1}/${d.getDate()}`,
              value: maxWeight,
            });
          }
        }
      }
    }
    return dataPoints;
  }

  // --- Photos ---
  async function pickPhoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      doAlert("We need permission to access your photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      await addProgressPhoto(result.assets[0].uri, photoNote.trim());
      setPhotoNote("");
      const updated = await getProgressPhotos();
      setPhotos(updated);
    }
  }

  async function takePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      doAlert("We need permission to use your camera.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      await addProgressPhoto(result.assets[0].uri, photoNote.trim());
      setPhotoNote("");
      const updated = await getProgressPhotos();
      setPhotos(updated);
    }
  }

  async function handleDeletePhoto(id) {
    const confirmed = Platform.OS === "web"
      ? window.confirm("Delete this photo?")
      : await new Promise((res) => {
          const { Alert } = require("react-native");
          Alert.alert("Delete", "Delete this photo?", [
            { text: "Cancel", onPress: () => res(false) },
            { text: "Delete", style: "destructive", onPress: () => res(true) },
          ]);
        });
    if (confirmed) {
      await deleteProgressPhoto(id);
      const updated = await getProgressPhotos();
      setPhotos(updated);
      setViewingPhoto(null);
    }
  }

  function doAlert(msg) {
    if (Platform.OS === "web") window.alert(msg);
    else {
      const { Alert } = require("react-native");
      Alert.alert("", msg);
    }
  }

  const s = makeStyles(colors);

  // Body weight graph data
  const weightGraphData = [...bodyWeights]
    .reverse()
    .map((e) => {
      const d = new Date(e.date);
      return { label: `${d.getMonth() + 1}/${d.getDate()}`, value: e.weight };
    });

  // Weight change stats
  const weightChange =
    bodyWeights.length >= 2
      ? (bodyWeights[0].weight - bodyWeights[bodyWeights.length - 1].weight).toFixed(1)
      : null;

  // Gym progress data for selected exercise
  const gymGraphData = selectedExercise ? getExerciseProgress(selectedExercise) : [];

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={s.heading}>Progress</Text>

      {/* Tab buttons */}
      <View style={s.tabRow}>
        {[
          { key: "weight", label: "Body Weight" },
          { key: "gym", label: "Gym Weights" },
          { key: "photos", label: "Photos" },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tabButton, tab === t.key && s.tabButtonActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && s.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ===== BODY WEIGHT TAB ===== */}
      {tab === "weight" && (
        <View>
          {/* Input */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Log Your Weight</Text>
            <View style={s.inputRow}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder={`Weight (${unit})`}
                placeholderTextColor={colors.placeholder}
                keyboardType="decimal-pad"
                value={newWeight}
                onChangeText={setNewWeight}
              />
              <TextInput
                style={[s.input, { flex: 1.5 }]}
                placeholder="Note (optional)"
                placeholderTextColor={colors.placeholder}
                value={newNote}
                onChangeText={setNewNote}
              />
            </View>
            <TouchableOpacity style={s.primaryButton} onPress={handleAddWeight}>
              <Text style={s.primaryButtonText}>Log Weight</Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          {bodyWeights.length > 0 && (
            <View style={s.statsRow}>
              <View style={[s.miniStat, { backgroundColor: colors.statBlue }]}>
                <Text style={s.miniStatNumber}>
                  {bodyWeights[0].weight} {unit}
                </Text>
                <Text style={s.miniStatLabel}>Current</Text>
              </View>
              {weightChange !== null && (
                <View
                  style={[
                    s.miniStat,
                    {
                      backgroundColor:
                        parseFloat(weightChange) > 0 ? colors.statGreen : colors.statPink,
                    },
                  ]}
                >
                  <Text style={s.miniStatNumber}>
                    {parseFloat(weightChange) > 0 ? "+" : ""}
                    {weightChange} {unit}
                  </Text>
                  <Text style={s.miniStatLabel}>Total Change</Text>
                </View>
              )}
              <View style={[s.miniStat, { backgroundColor: colors.statPurple }]}>
                <Text style={s.miniStatNumber}>{bodyWeights.length}</Text>
                <Text style={s.miniStatLabel}>Entries</Text>
              </View>
            </View>
          )}

          {/* Graph */}
          {weightGraphData.length >= 2 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Weight Over Time</Text>
              <SimpleGraph data={weightGraphData} unit={unit} color={colors.primary} />
            </View>
          )}

          {/* History */}
          {bodyWeights.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Weight Log</Text>
              {bodyWeights.map((entry) => {
                const d = new Date(entry.date);
                const dateStr = d.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                const isEditing = editingWeightId === entry.id;

                if (isEditing) {
                  return (
                    <View key={entry.id} style={s.editLogRow}>
                      <View style={s.inputRow}>
                        <TextInput
                          style={[s.input, { flex: 1 }]}
                          value={editWeightVal}
                          onChangeText={setEditWeightVal}
                          keyboardType="decimal-pad"
                          placeholder="Weight"
                          placeholderTextColor={colors.placeholder}
                        />
                        <TextInput
                          style={[s.input, { flex: 1.5 }]}
                          value={editWeightNote}
                          onChangeText={setEditWeightNote}
                          placeholder="Note"
                          placeholderTextColor={colors.placeholder}
                        />
                      </View>
                      <View style={s.editActions}>
                        <TouchableOpacity style={s.saveSmallBtn} onPress={handleSaveWeight}>
                          <Text style={s.saveSmallText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditingWeightId(null)}>
                          <Text style={s.cancelSmallText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                }

                return (
                  <View key={entry.id} style={s.logRow}>
                    <View>
                      <Text style={s.logWeight}>
                        {entry.weight} {unit}
                      </Text>
                      <Text style={s.logDate}>{dateStr}</Text>
                      {entry.note ? <Text style={s.logNote}>{entry.note}</Text> : null}
                    </View>
                    <View style={s.logActions}>
                      <TouchableOpacity onPress={() => startEditWeight(entry)}>
                        <Text style={s.editText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteWeight(entry.id)}>
                        <Text style={s.deleteText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {bodyWeights.length === 0 && (
            <View style={s.emptyState}>
              <Text style={s.emptyTitle}>No weight entries yet</Text>
              <Text style={s.emptyText}>Log your weight above to start tracking.</Text>
            </View>
          )}
        </View>
      )}

      {/* ===== GYM WEIGHTS TAB ===== */}
      {tab === "gym" && (
        <View>
          {exerciseNames.length > 0 ? (
            <>
              <View style={s.card}>
                <Text style={s.cardTitle}>Select Exercise</Text>
                <View style={s.exercisePicker}>
                  {exerciseNames.map((name) => (
                    <TouchableOpacity
                      key={name}
                      style={[
                        s.exerciseChip,
                        selectedExercise === name && s.exerciseChipActive,
                      ]}
                      onPress={() => setSelectedExercise(name)}
                    >
                      <Text
                        style={[
                          s.exerciseChipText,
                          selectedExercise === name && s.exerciseChipTextActive,
                        ]}
                      >
                        {name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Graph */}
              {gymGraphData.length >= 2 && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>
                    {selectedExercise} — Max Weight ({unit})
                  </Text>
                  <SimpleGraph data={gymGraphData} unit={unit} color="#4CAF50" />
                  <View style={s.improvementRow}>
                    <Text style={s.improvementLabel}>Progress:</Text>
                    <Text
                      style={[
                        s.improvementValue,
                        {
                          color:
                            gymGraphData[gymGraphData.length - 1].value >=
                            gymGraphData[0].value
                              ? "#4CAF50"
                              : colors.danger,
                        },
                      ]}
                    >
                      {gymGraphData[0].value} → {gymGraphData[gymGraphData.length - 1].value}{" "}
                      {unit}
                      {" ("}
                      {gymGraphData[gymGraphData.length - 1].value - gymGraphData[0].value > 0
                        ? "+"
                        : ""}
                      {gymGraphData[gymGraphData.length - 1].value - gymGraphData[0].value} {unit}
                      {")"}
                    </Text>
                  </View>
                </View>
              )}

              {gymGraphData.length === 1 && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>{selectedExercise}</Text>
                  <Text style={s.emptyText}>
                    Only 1 workout logged. Do it again to see your progress!
                  </Text>
                </View>
              )}

              {gymGraphData.length === 0 && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>{selectedExercise}</Text>
                  <Text style={s.emptyText}>No weight data found for this exercise.</Text>
                </View>
              )}

              {/* Workout history for this exercise */}
              {getWorkoutsForExercise(selectedExercise).length > 0 && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>{selectedExercise} — History</Text>
                  {getWorkoutsForExercise(selectedExercise).map((w) => {
                    const ex = w.exercises.find(
                      (e) => e.name && e.name.trim().toLowerCase() === selectedExercise.toLowerCase()
                    );
                    if (!ex) return null;
                    const sets = getSets(ex);
                    const d = new Date(w.date);
                    const dateStr = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                    const isEditing = editingGymWorkoutId === w.id;

                    if (isEditing) {
                      return (
                        <View key={w.id} style={s.gymEditBlock}>
                          <Text style={s.gymEditDate}>{dateStr} — {w.title || "Workout"}</Text>
                          {editGymSets.map((set, si) => (
                            <View key={si} style={s.gymEditSetRow}>
                              <Text style={s.gymEditSetNum}>{si + 1}</Text>
                              <TextInput
                                style={s.gymEditInput}
                                value={set.reps}
                                onChangeText={(t) => updateGymSet(si, "reps", t)}
                                keyboardType="number-pad"
                                placeholder="reps"
                                placeholderTextColor={colors.placeholder}
                              />
                              <Text style={s.gymEditX}>x</Text>
                              <TextInput
                                style={s.gymEditInput}
                                value={set.weight}
                                onChangeText={(t) => updateGymSet(si, "weight", t)}
                                keyboardType="number-pad"
                                placeholder={unit}
                                placeholderTextColor={colors.placeholder}
                              />
                              {editGymSets.length > 1 && (
                                <TouchableOpacity onPress={() => removeGymSet(si)}>
                                  <Text style={s.deleteText}>X</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          ))}
                          <TouchableOpacity style={s.gymAddSetBtn} onPress={addGymSet}>
                            <Text style={s.gymAddSetText}>+ Add Set</Text>
                          </TouchableOpacity>
                          <View style={s.editActions}>
                            <TouchableOpacity style={s.saveSmallBtn} onPress={handleSaveGym}>
                              <Text style={s.saveSmallText}>Save</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setEditingGymWorkoutId(null)}>
                              <Text style={s.cancelSmallText}>Cancel</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    }

                    return (
                      <View key={w.id} style={s.logRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.logWeight}>{dateStr} — {w.title || "Workout"}</Text>
                          {sets.map((set, si) => (
                            <Text key={si} style={s.logNote}>
                              Set {si + 1}: {set.reps} reps @ {set.weight} {unit}
                            </Text>
                          ))}
                        </View>
                        <TouchableOpacity onPress={() => startEditGym(w, selectedExercise)}>
                          <Text style={s.editText}>Edit</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          ) : (
            <View style={s.emptyState}>
              <Text style={s.emptyTitle}>No exercises logged yet</Text>
              <Text style={s.emptyText}>
                Log some workouts first, then come here to see how your weights are improving.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* ===== PHOTOS TAB ===== */}
      {tab === "photos" && (
        <View>
          <View style={s.card}>
            <Text style={s.cardTitle}>Add Progress Photo</Text>
            <TextInput
              style={s.input}
              placeholder='Note (e.g. "Week 4 - front")'
              placeholderTextColor={colors.placeholder}
              value={photoNote}
              onChangeText={setPhotoNote}
            />
            <View style={s.photoButtonRow}>
              <TouchableOpacity style={[s.primaryButton, { flex: 1 }]} onPress={pickPhoto}>
                <Text style={s.primaryButtonText}>Choose Photo</Text>
              </TouchableOpacity>
              {Platform.OS !== "web" && (
                <TouchableOpacity style={[s.primaryButton, { flex: 1 }]} onPress={takePhoto}>
                  <Text style={s.primaryButtonText}>Take Photo</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {photos.length > 0 ? (
            <View style={s.photoGrid}>
              {photos.map((photo) => {
                const d = new Date(photo.date);
                const dateStr = d.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                return (
                  <TouchableOpacity
                    key={photo.id}
                    style={s.photoCard}
                    onPress={() => setViewingPhoto(photo)}
                  >
                    <Image source={{ uri: photo.uri }} style={s.photoThumb} />
                    <Text style={s.photoDate}>{dateStr}</Text>
                    {photo.note ? (
                      <Text style={s.photoNote} numberOfLines={1}>
                        {photo.note}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={s.emptyState}>
              <Text style={s.emptyTitle}>No progress photos yet</Text>
              <Text style={s.emptyText}>
                Take regular photos to see your body change over time!
              </Text>
            </View>
          )}

          {/* Full-screen photo viewer */}
          {viewingPhoto && (
            <Modal visible animationType="fade" transparent>
              <View style={s.modalOverlay}>
                <View style={s.modalContent}>
                  <Image
                    source={{ uri: viewingPhoto.uri }}
                    style={s.modalImage}
                    resizeMode="contain"
                  />
                  <Text style={s.modalDate}>
                    {new Date(viewingPhoto.date).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </Text>

                  {editingPhotoNote ? (
                    <View style={s.modalEditNote}>
                      <TextInput
                        style={s.modalNoteInput}
                        value={editPhotoNoteVal}
                        onChangeText={setEditPhotoNoteVal}
                        placeholder="Add a note..."
                        placeholderTextColor="#888"
                        multiline
                      />
                      <View style={s.modalButtons}>
                        <TouchableOpacity style={s.modalSaveBtn} onPress={handleSavePhotoNote}>
                          <Text style={s.modalSaveBtnText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.modalCloseBtn} onPress={() => setEditingPhotoNote(false)}>
                          <Text style={s.modalCloseBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <>
                      {viewingPhoto.note ? (
                        <Text style={s.modalNote}>{viewingPhoto.note}</Text>
                      ) : null}
                      <View style={s.modalButtons}>
                        <TouchableOpacity
                          style={s.modalCloseBtn}
                          onPress={() => { setViewingPhoto(null); setEditingPhotoNote(false); }}
                        >
                          <Text style={s.modalCloseBtnText}>Close</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.modalEditBtn}
                          onPress={startEditPhotoNote}
                        >
                          <Text style={s.modalEditBtnText}>Edit Note</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.modalDeleteBtn}
                          onPress={() => handleDeletePhoto(viewingPhoto.id)}
                        >
                          <Text style={s.modalDeleteBtnText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </View>
              </View>
            </Modal>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingTop: 60, paddingBottom: 40 },
    heading: { fontSize: 32, fontWeight: "800", color: colors.text, marginBottom: 16 },

    // Tabs
    tabRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
    tabButton: { flex: 1, backgroundColor: colors.inputBgAlt, borderRadius: 10, padding: 10, alignItems: "center", borderWidth: 2, borderColor: colors.border },
    tabButtonActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    tabText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
    tabTextActive: { color: colors.primary },

    // Card
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
    cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 12 },

    // Inputs
    input: { backgroundColor: colors.inputBg, borderRadius: 10, padding: 12, fontSize: 15, borderWidth: 1, borderColor: colors.border, color: colors.text, marginBottom: 10 },
    inputRow: { flexDirection: "row", gap: 10, marginBottom: 10 },

    // Buttons
    primaryButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 13, alignItems: "center" },
    primaryButtonText: { color: colors.textInverse, fontSize: 15, fontWeight: "700" },
    photoButtonRow: { flexDirection: "row", gap: 10 },

    // Stats
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
    miniStat: { flex: 1, borderRadius: 12, padding: 14, alignItems: "center" },
    miniStatNumber: { fontSize: 18, fontWeight: "800", color: colors.text },
    miniStatLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

    // Weight log
    logRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    logWeight: { fontSize: 17, fontWeight: "700", color: colors.text },
    logDate: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    logNote: { fontSize: 13, color: colors.textSecondary, marginTop: 2, fontStyle: "italic" },
    logActions: { flexDirection: "row", gap: 14, alignItems: "center" },
    editText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
    deleteText: { color: colors.danger, fontSize: 13, fontWeight: "600" },
    editLogRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    editActions: { flexDirection: "row", gap: 12, alignItems: "center" },
    saveSmallBtn: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 14 },
    saveSmallText: { color: colors.textInverse, fontSize: 13, fontWeight: "700" },
    cancelSmallText: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },

    // Gym edit
    gymEditBlock: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    gymEditDate: { fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 10 },
    gymEditSetRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    gymEditSetNum: { fontSize: 14, fontWeight: "800", color: colors.primary, width: 20, textAlign: "center" },
    gymEditInput: { backgroundColor: colors.inputBg, borderRadius: 10, padding: 10, fontSize: 15, borderWidth: 1, borderColor: colors.border, color: colors.text, textAlign: "center", width: 70 },
    gymEditX: { fontSize: 14, color: colors.textMuted, fontWeight: "600" },
    gymAddSetBtn: { backgroundColor: colors.addSetBg, borderRadius: 10, padding: 8, alignItems: "center", marginTop: 4, marginBottom: 10 },
    gymAddSetText: { color: colors.primary, fontSize: 13, fontWeight: "700" },

    // Exercise picker
    exercisePicker: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    exerciseChip: { backgroundColor: colors.inputBg, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 2, borderColor: colors.border },
    exerciseChipActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    exerciseChipText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
    exerciseChipTextActive: { color: colors.primary },

    // Improvement
    improvementRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
    improvementLabel: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
    improvementValue: { fontSize: 14, fontWeight: "700" },

    // Photos
    photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    photoCard: { width: "47%", backgroundColor: colors.card, borderRadius: 12, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2, marginBottom: 4 },
    photoThumb: { width: "100%", height: 180, backgroundColor: colors.inputBgAlt },
    photoDate: { fontSize: 12, fontWeight: "600", color: colors.text, paddingHorizontal: 10, paddingTop: 8 },
    photoNote: { fontSize: 11, color: colors.textMuted, paddingHorizontal: 10, paddingBottom: 8 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "center", alignItems: "center", padding: 20 },
    modalContent: { width: "100%", maxWidth: 500, alignItems: "center" },
    modalImage: { width: "100%", height: 400, borderRadius: 12 },
    modalDate: { fontSize: 16, fontWeight: "600", color: "#FFF", marginTop: 16 },
    modalNote: { fontSize: 14, color: "#CCC", marginTop: 6, fontStyle: "italic" },
    modalEditNote: { width: "100%", marginTop: 12 },
    modalNoteInput: { backgroundColor: "#222", borderRadius: 10, padding: 12, fontSize: 15, color: "#FFF", borderWidth: 1, borderColor: "#444", marginBottom: 12, minHeight: 50 },
    modalButtons: { flexDirection: "row", gap: 12, marginTop: 20 },
    modalCloseBtn: { backgroundColor: "#333", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
    modalCloseBtnText: { color: "#FFF", fontSize: 15, fontWeight: "600" },
    modalEditBtn: { backgroundColor: "#4A90D9", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
    modalEditBtnText: { color: "#FFF", fontSize: 15, fontWeight: "600" },
    modalSaveBtn: { backgroundColor: "#4CAF50", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
    modalSaveBtnText: { color: "#FFF", fontSize: 15, fontWeight: "600" },
    modalDeleteBtn: { backgroundColor: "#FF4444", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
    modalDeleteBtnText: { color: "#FFF", fontSize: 15, fontWeight: "600" },

    // Empty
    emptyState: { alignItems: "center", paddingTop: 40 },
    emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
    emptyText: { fontSize: 15, color: colors.textMuted, textAlign: "center", marginTop: 8, lineHeight: 22 },
  });
}
