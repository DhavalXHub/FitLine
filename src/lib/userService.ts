import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  gender?: "male" | "female" | "other" | null;
  age?: number | null;
  height?: number | null;
  weight?: number | null;
  fitnessGoal?: "lose-weight" | "build-muscle" | "stay-fit" | "improve-endurance" | null;
  experienceLevel?: "beginner" | "intermediate" | "advanced" | null;
  preferredWorkoutTime?: "quickie" | "classic" | "power" | "beast" | null;
  workoutDays?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    
    const data = snap.data();
    return {
      ...data,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(),
      updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(),
    } as UserProfile;
  } catch (error) {
    console.error("Error fetching user profile from Firestore:", error);
    throw error;
  }
};

export const saveUserProfile = async (uid: string, data: Partial<UserProfile>): Promise<void> => {
  try {
    const userRef = doc(db, "users", uid);
    const existing = await getDoc(userRef);
    
    // Clean out undefined values to avoid Firestore errors
    const cleanedData = Object.fromEntries(
      Object.entries(data).filter(([_, v]) => v !== undefined)
    );

    if (!existing.exists()) {
      await setDoc(userRef, {
        ...cleanedData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...cleanedData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.error("Error saving user profile to Firestore:", error);
    throw error;
  }
};
