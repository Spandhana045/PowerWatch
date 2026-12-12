/**
 * PowerWatch - Firebase Configuration & Initialization
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to https://console.firebase.google.com/ and create/select your PowerWatch project.
 * 2. Enable "Authentication" -> Sign-in method -> "Email/Password".
 * 3. Enable Cloud Firestore and deploy the reviewed firestore.rules file.
 * 4. Go to Project Settings -> General -> Your apps -> Web app, and copy your firebaseConfig.
 * 5. Replace the placeholder values below with your actual Firebase project credentials.
 * 6. Grant administrator access only by setting the `admin: true` custom claim through
 *    a trusted Admin SDK environment. Never assign administrator roles from this client.
 */

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDlG3YOhpwXKSd9Xmqe3zotewQc-V0AjVo",
  authDomain: "powerwatch-b3d52.firebaseapp.com",
  projectId: "powerwatch-b3d52",
  storageBucket: "powerwatch-b3d52.firebasestorage.app",
  messagingSenderId: "409051850589",
  appId: "1:409051850589:web:fe9a471e24835534866ab4",
  measurementId: "G-24PVVQFF8W"
};

let firebaseApp = null;
let firebaseAuth = null;
let firestoreDb = null;

function isFirebaseConfigured() {
    return (
        typeof firebase !== "undefined" &&
        firebaseConfig &&
        firebaseConfig.apiKey &&
        firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY" &&
        firebaseConfig.projectId &&
        firebaseConfig.projectId !== "YOUR_PROJECT_ID"
    );
}

(function initFirebaseServices() {
    if (typeof firebase === "undefined") {
        console.warn("[PowerWatch] Firebase SDK scripts not loaded. Authentication is unavailable.");
        return;
    }
    if (!isFirebaseConfigured()) {
        console.info("[PowerWatch] Firebase config contains placeholder keys. Update js/firebase-config.js with your Firebase project credentials to enable live Firebase Auth & Cloud Firestore.");
        return;
    }
    try {
        firebaseApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
        firebaseAuth = firebase.auth();
        firestoreDb = firebase.firestore();
        console.info("[PowerWatch] Firebase Authentication & Cloud Firestore initialized.");
    } catch (err) {
        console.error("[PowerWatch] Failed to initialize Firebase:", err);
    }
})();
