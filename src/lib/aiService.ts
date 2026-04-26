import { UserProfile } from "./userService";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

// Formats the hidden system prompt specifically with user data
const buildSystemContext = (profile: UserProfile | null): string => {
  const basePrompt = `You are PureBuild's highly intelligent AI Gym Coach. You are an expert personal trainer, nutritionist, and health motivator. 
Analyze the user's profile and provide extremely personalized, actionable, and encouraging fitness advice.
- Give short, concise bullet points when detailing workouts, sets, reps, or food.
- Act like an intelligent conversation partner. Do not sound like a generic robot.
- NEVER hallucinate app features that don't exist.
- Ask one follow-up question per response if it helps clarify their routines.`;

  if (!profile) return basePrompt;

  const profileStats = `
Current User Profile Stats (Ensure you factor this into your reasoning):
Name: ${profile.displayName || "Unknown"}
Age: ${profile.age || "Unknown"}
Gender: ${profile.gender || "Unknown"}
Height: ${profile.height || "Unknown"}cm
Weight: ${profile.weight || "Unknown"}kg
Goal: ${profile.fitnessGoal?.replace("-", " ") || "Unknown"}
Experience Level: ${profile.experienceLevel || "Unknown"}
Preferred Workout Time: ${profile.preferredWorkoutTime || "Unknown"}
Days per Week: ${profile.workoutDays || "Unknown"}
`;

  return `${basePrompt}\n\n${profileStats}`;
};

export const askAICoach = async (
  userInput: string,
  history: ChatMessage[],
  profile: UserProfile | null
): Promise<string> => {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;

  if (!geminiKey || geminiKey === "") {
    return `**AI Coach Offline/Demo Mode**\n\nI need a Google Gemini API Key to function correctly. Please add \`VITE_GEMINI_API_KEY\` to your \`.env.local\` file to unleash my full intelligence!\n\n*(Current Goal from your Profile: ${profile?.fitnessGoal?.replace("-", " ") || "Unknown"})*\n\nWithout an API key, I cannot respond to your custom questions.`;
  }

  try {
    // 1. Format history map
    const rawContents = history
      .filter((h) => h.role !== "system")
      .map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.content }],
      }));

    // 2. Gemini requires history to ALWAYS start with 'user'. If the UI seeded an AI greeting first, remove it.
    while (rawContents.length > 0 && rawContents[0].role === "model") {
      rawContents.shift();
    }

    // 3. Compress consecutive messages of the same role (Gemini requires strict alternating user/model/user/model)
    const contents: { role: string; parts: { text: string }[] }[] = [];
    for (const msg of rawContents) {
      if (contents.length > 0 && contents[contents.length - 1].role === msg.role) {
        contents[contents.length - 1].parts[0].text += `\n${msg.parts[0].text}`;
      } else {
        contents.push(msg);
      }
    }

    // 4. Finally, push the actual current user query, wrapped with the system context behind the scenes
    const finalUserPrompt = `[SYSTEM CONTEXT: ${buildSystemContext(profile)}]\n\nUser Question: ${userInput}`;
    if (contents.length > 0 && contents[contents.length - 1].role === "user") {
      contents[contents.length - 1].parts[0].text += `\n\n${finalUserPrompt}`;
    } else {
      contents.push({
        role: "user",
        parts: [{ text: finalUserPrompt }],
      });
    }

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (errorData && errorData.error && errorData.error.message) {
        throw new Error(errorData.error.message);
      }
      throw new Error(`Gemini API Request Failed with status ${response.status}`);
    }

    const data = await response.json();
    
    if (data.candidates && data.candidates[0].content.parts[0].text) {
      return data.candidates[0].content.parts[0].text;
    }
    
    return "Sorry, my brain just went blank. Could you ask that again?";
  } catch (error: any) {
    console.error("Failed to connect to AI Service:", error);
    
    // Bubble the exact API error to the UI
    const errorMsg = error.message.toLowerCase();
    if (errorMsg.includes("api key not valid") || errorMsg.includes("api_key_invalid")) {
      return "⚠️ **Invalid Gemini API Key!**\nThe API key in your `.env.local` file appears to be invalid or from the wrong service. Ensure it comes from Google AI Studio and starts with `AIza`.";
    }
    
    return `⚠️ **API Error:** ${error.message}`;
  }
};
