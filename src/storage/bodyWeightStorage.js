import AsyncStorage from "@react-native-async-storage/async-storage";

const BODY_WEIGHT_KEY = "body_weights";

// Get all body weight entries, sorted newest first
export async function getBodyWeights() {
  const data = await AsyncStorage.getItem(BODY_WEIGHT_KEY);
  return data ? JSON.parse(data) : [];
}

// Add a new body weight entry
export async function addBodyWeight(weight, note) {
  const entries = await getBodyWeights();
  const newEntry = {
    id: Date.now().toString(),
    weight,
    note: note || "",
    date: new Date().toISOString(),
  };
  entries.unshift(newEntry);
  await AsyncStorage.setItem(BODY_WEIGHT_KEY, JSON.stringify(entries));
  return newEntry;
}

// Update a body weight entry
export async function updateBodyWeight(id, newWeight, newNote) {
  const entries = await getBodyWeights();
  const index = entries.findIndex((e) => e.id === id);
  if (index !== -1) {
    entries[index] = { ...entries[index], weight: newWeight, note: newNote };
    await AsyncStorage.setItem(BODY_WEIGHT_KEY, JSON.stringify(entries));
  }
}

// Delete a body weight entry
export async function deleteBodyWeight(id) {
  const entries = await getBodyWeights();
  const filtered = entries.filter((e) => e.id !== id);
  await AsyncStorage.setItem(BODY_WEIGHT_KEY, JSON.stringify(filtered));
}
