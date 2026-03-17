import AsyncStorage from "@react-native-async-storage/async-storage";

const PHOTOS_KEY = "progress_photos";

// Get all progress photos, sorted newest first
export async function getProgressPhotos() {
  const data = await AsyncStorage.getItem(PHOTOS_KEY);
  return data ? JSON.parse(data) : [];
}

// Add a new progress photo (stores the local URI)
export async function addProgressPhoto(uri, note) {
  const photos = await getProgressPhotos();
  const newPhoto = {
    id: Date.now().toString(),
    uri,
    note: note || "",
    date: new Date().toISOString(),
  };
  photos.unshift(newPhoto);
  await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
  return newPhoto;
}

// Update a progress photo's note
export async function updateProgressPhoto(id, newNote) {
  const photos = await getProgressPhotos();
  const index = photos.findIndex((p) => p.id === id);
  if (index !== -1) {
    photos[index] = { ...photos[index], note: newNote };
    await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
  }
}

// Delete a progress photo
export async function deleteProgressPhoto(id) {
  const photos = await getProgressPhotos();
  const filtered = photos.filter((p) => p.id !== id);
  await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(filtered));
}
