/**
 * ROYAL ARENA - Games Firestore & Cloudinary Service
 * Handles real-time games reading, authenticated add/delete, and unsigned Cloudinary uploads.
 */

import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFirebaseServices, isFirebaseConfigured } from "./firebase-config.js";

/* [MANUAL EDIT] Your Cloudinary Cloud Name & Unsigned Upload Preset */
export const CLOUDINARY_CLOUD_NAME = "x1imihov";
export const CLOUDINARY_UPLOAD_PRESET = "Royal22222";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB limit
const ALLOWED_BADGES = new Set(["", "New", "Trending", "Coming Soon"]);

export function isCloudinaryConfigured() {
  return Boolean(
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_UPLOAD_PRESET &&
    !CLOUDINARY_CLOUD_NAME.includes("YOUR_") &&
    !CLOUDINARY_UPLOAD_PRESET.includes("YOUR_")
  );
}

function getTimestampMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.seconds === "number") return value.seconds * 1000;
  return 0;
}

/**
 * Subscribe to Firestore "games" collection in real time.
 * Sorts newest first safely even if some documents lack "createdAt".
 */
export function subscribeToGames(onUpdate, onError) {
  if (!isFirebaseConfigured()) {
    onError?.(new Error("Firebase config missing."));
    return () => {};
  }

  const { db } = getFirebaseServices();
  const gamesRef = collection(db, "games");

  return onSnapshot(
    gamesRef,
    (snapshot) => {
      const games = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() || {};
        return {
          id: docSnap.id,
          name: typeof data.name === "string" ? data.name.trim() : "Untitled Game",
          genre: typeof data.genre === "string" ? data.genre.trim() : "PS5 Title",
          badge: ALLOWED_BADGES.has(data.badge) ? data.badge : "",
          imageUrl: typeof data.imageUrl === "string" ? data.imageUrl.trim() : "",
          createdAt: data.createdAt || null
        };
      });

      // Sort newest first; documents without createdAt safely fall to the end
      games.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onUpdate(games);
    },
    (err) => {
      console.error("[GamesService] Firestore listener error:", err);
      onError?.(err);
    }
  );
}

/**
 * Upload an image file to Cloudinary using an unsigned upload preset.
 * Supports AbortSignal for instant upload cancellation.
 */
export async function uploadGameImageToCloudinary(file, signal) {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary is not configured. Update CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET.");
  }

  if (!(file instanceof File)) {
    throw new Error("Please select an image file.");
  }

  if (!file.type || !file.type.startsWith("image/")) {
    throw new Error("Invalid file type. Only image files (JPG, PNG, WebP) are allowed.");
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image is too large. Please choose an image under 5 MB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`;
  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
    signal
  });

  if (!response.ok) {
    let errMsg = "Image upload to Cloudinary failed.";
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch (_) {
      // Ignore JSON parse errors
    }
    throw new Error(errMsg);
  }

  const result = await response.json();
  if (!result.secure_url) {
    throw new Error("Cloudinary did not return a secure image URL.");
  }

  return result.secure_url;
}

/**
 * Authenticated admin action: upload cover image + create Firestore game document.
 * Supports optional AbortSignal to cancel before saving to Firestore.
 */
export async function addGame({ name, genre, badge = "", imageFile }, onProgress, signal) {
  const { auth, db } = getFirebaseServices();

  if (!auth.currentUser) {
    throw new Error("You must be signed in as an admin to add games.");
  }

  const cleanName = String(name || "").trim();
  const cleanGenre = String(genre || "").trim();
  const cleanBadge = ALLOWED_BADGES.has(badge) ? badge : "";

  if (!cleanName || !cleanGenre) {
    throw new Error("Game Name and Genre / Category are required.");
  }

  onProgress?.("Uploading cover image...");
  const imageUrl = await uploadGameImageToCloudinary(imageFile, signal);

  if (signal?.aborted) {
    throw new DOMException("Upload cancelled by user.", "AbortError");
  }

  onProgress?.("Saving game to database...");
  const docRef = await addDoc(collection(db, "games"), {
    name: cleanName,
    genre: cleanGenre,
    badge: cleanBadge,
    imageUrl,
    createdAt: serverTimestamp()
  });

  return docRef.id;
}

/**
 * Authenticated admin action: delete a game document from Firestore.
 */
export async function deleteGame(gameId) {
  const { auth, db } = getFirebaseServices();

  if (!auth.currentUser) {
    throw new Error("You must be signed in as an admin to remove games.");
  }

  if (!gameId) {
    throw new Error("Missing game ID.");
  }

  await deleteDoc(doc(db, "games", gameId));
}