import { useEffect, useState } from "react";
import type { Language } from "@/lib/ask/language";
export function Listen({ lang, text }: { lang: Language; text: string }) {
  const [note, set] = useState("");
  useEffect(() => {
    const voice = window.speechSynthesis;
    return () => {
      voice?.cancel();
    };
  }, [lang, text]);
  function play() {
    const speech = window.speechSynthesis;
    const voice = speech?.getVoices().find((v) => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === lang);
    if (!voice) {
      set("No local voice for this language. Text remains available.");
      return;
    }
    speech.cancel();
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.voice = voice;
    phrase.lang = voice.lang;
    phrase.onerror = () => set("Playback stopped or unavailable.");
    phrase.onend = () => set("");
    set("Reading with a device voice");
    speech.speak(phrase);
  }
  return (
    <div className="actions">
      <button onClick={play}>Read aloud</button>
      <button
        onClick={() => {
          window.speechSynthesis?.cancel();
          set("");
        }}
      >
        Stop speech
      </button>
      <small role="status">{note}</small>
    </div>
  );
}
