const KEY = "fitline:voice";
export const voiceOn = () => localStorage.getItem(KEY) !== "off";
export const setVoiceOn = (on: boolean) => { if (!on) hush(); localStorage.setItem(KEY, on ? "on" : "off"); };
export const hush = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); };
export const speak = (text: string) => {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
};
