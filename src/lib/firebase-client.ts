import { getApp, getApps, initializeApp } from "@firebase/app";
import { getAuth } from "@firebase/auth";

// These values identify a Firebase web app; they are not server credentials.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDtZo7ffXF-GNQ2HoivqxWqV8fVRFUTjr4",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "tilawahh.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "tilawahh",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:408000465560:web:ca7f5880321e5119309eed",
};

export function getFirebaseAuth() {
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
    throw new Error("Firebase is not configured. Set the public Firebase environment variables and restart the app.");
  }
  return getAuth(getApps().length ? getApp() : initializeApp(config));
}
