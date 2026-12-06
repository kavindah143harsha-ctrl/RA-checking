/**
 * ROYAL ARENA - Shared Firebase v10+ Modular Configuration
 * Paste your Firebase Console Web App config below.
 */

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// =========================================================================
// TODO: Replace the placeholder strings below with your Firebase Web Config
// (Firebase Console -> Project Settings -> Your apps -> SDK setup)
// =========================================================================
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCp9RDJnugNA3bA7jr7qoVMhvEGkI2IZQ4",
  authDomain: "test-8c114.firebaseapp.com",
  projectId: "test-8c114",
  storageBucket: "test-8c114.firebasestorage.app",
  messagingSenderId: "535506551928",
  appId: "1:535506551928:web:9cbbd8ecd6ecb599fa998d"
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG &&
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.apiKey.includes("YOUR_") &&
    !FIREBASE_CONFIG.projectId.includes("YOUR_")
  );
}

let cachedServices = null;

export function getFirebaseServices() {
  if (!isFirebaseConfigured()) {
    throw new Error("Firebase is not configured yet. Update assets/js/firebase-config.js.");
  }

  if (!cachedServices) {
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    const auth = getAuth(app);
    const db = getFirestore(app);
    cachedServices = { app, auth, db };
  }

  return cachedServices;
}