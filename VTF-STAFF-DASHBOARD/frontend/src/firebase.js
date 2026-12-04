import { initializeApp, getApps, getApp } from "firebase/app";

const firebaseConfig = {
  apiKey: "AIzaSyCsR4I2S3QLnHEYhXWSnAFeArp0c7LCxqo",
  authDomain: "vtf-staff-dashboard.firebaseapp.com",
  projectId: "vtf-staff-dashboard",
  storageBucket: "vtf-staff-dashboard.firebasestorage.app",
  messagingSenderId: "345820324838",
  appId: "1:345820324838:web:8f7b7c4cb8b61e70e5ec27"
};

export const app = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApp();