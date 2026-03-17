import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// ⚠️ PASTE YOUR FIREBASE CONFIG HERE (instructions at the bottom of this file)
const firebaseConfig = {
  apiKey: "AIzaSyB4aFdtqzp3zzI9w9vXbsjME9guXMlyCIA",
  authDomain: "gym-tracker-61c1b.firebaseapp.com",
  projectId: "gym-tracker-61c1b",
  storageBucket: "gym-tracker-61c1b.firebasestorage.app",
  messagingSenderId: "1056093988344",
  appId: "1:1056093988344:web:d517513729ea3f2a2be20d",
};

// Check if Firebase is configured
export const isFirebaseConfigured =
  firebaseConfig.apiKey !== "YOUR_API_KEY";

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth (Firebase handles persistence automatically on web)
export const auth = getAuth(app);

// Firestore database
export const db = getFirestore(app);

/*
HOW TO GET YOUR FIREBASE CONFIG:

1. Go to https://console.firebase.google.com/
2. Click "Create a project" (or "Add project")
3. Give it a name like "gym-tracker"
4. Disable Google Analytics (you don't need it) and click Create
5. Once created, click the web icon </> on the project overview page
6. Give it a nickname like "gym-tracker-web" and click Register
7. You'll see a firebaseConfig object — copy those values above
8. Then follow the setup steps for Auth and Firestore (see README or ask me!)
*/
