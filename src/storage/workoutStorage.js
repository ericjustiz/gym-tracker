import AsyncStorage from "@react-native-async-storage/async-storage";

const WORKOUTS_KEY = "workouts";

// Get all saved workouts from the phone's storage
export async function getWorkouts() {
  const data = await AsyncStorage.getItem(WORKOUTS_KEY);
  return data ? JSON.parse(data) : [];
}

// Save a new workout
export async function addWorkout(workout) {
  const workouts = await getWorkouts();
  const newWorkout = {
    ...workout,
    id: Date.now().toString(), // unique ID based on current time
    date: new Date().toISOString(), // save the date it was created
  };
  workouts.unshift(newWorkout); // add to the beginning of the list
  await AsyncStorage.setItem(WORKOUTS_KEY, JSON.stringify(workouts));
  return newWorkout;
}

// Get all unique exercise names from past workouts (for autocomplete)
export async function getExerciseNames() {
  const workouts = await getWorkouts();
  const names = new Set();
  workouts.forEach((w) => {
    w.exercises.forEach((ex) => {
      if (ex.name && ex.name.trim()) {
        names.add(ex.name.trim());
      }
    });
  });
  return [...names].sort();
}

// Update an existing workout by its ID
export async function updateWorkout(id, updatedFields) {
  const workouts = await getWorkouts();
  const index = workouts.findIndex((w) => w.id === id);
  if (index !== -1) {
    workouts[index] = { ...workouts[index], ...updatedFields };
    await AsyncStorage.setItem(WORKOUTS_KEY, JSON.stringify(workouts));
  }
}

// Calculate the current workout streak (consecutive days with workouts)
export async function getStreak() {
  const workouts = await getWorkouts();
  if (workouts.length === 0) return 0;

  // Get unique dates (just the date part, no time)
  const dates = new Set(
    workouts.map((w) => new Date(w.date).toDateString())
  );

  let streak = 0;
  const today = new Date();

  // Check today and each previous day
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - i);
    if (dates.has(checkDate.toDateString())) {
      streak++;
    } else if (i === 0) {
      // Haven't worked out today yet — that's ok, check yesterday
      continue;
    } else {
      break;
    }
  }

  return streak;
}

// Delete a workout by its ID
export async function deleteWorkout(id) {
  const workouts = await getWorkouts();
  const filtered = workouts.filter((w) => w.id !== id);
  await AsyncStorage.setItem(WORKOUTS_KEY, JSON.stringify(filtered));
}
