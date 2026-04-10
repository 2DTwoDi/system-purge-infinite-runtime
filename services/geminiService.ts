import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.API_KEY || '';
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const generateGlitchFlavor = async (level: number, killCount: number): Promise<string> => {
  if (!ai) return "System integrity compromised. Connection to AI core failed.";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a short, cryptic, "glitchy" system log message (max 20 words) for a roguelike game where the player is a virus inside a computer.
      Context: Player just reached Level ${level} and has deleted ${killCount} files (enemies).
      Tone: Cyberpunk, ominous, machine-like.
      Do not use quotes.`,
    });
    return response.text.trim();
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "WARNING: SYSTEM INSTABILITY DETECTED.";
  }
};

export const generateBossTaunt = async (bossName: string): Promise<string> => {
  if (!ai) return "EXECUTING PURGE PROTOCOL.";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a threatening, all-caps system alert (max 10 words) from a Boss named "${bossName}".
      Tone: Aggressive antivirus software.`,
    });
    return response.text.trim();
  } catch (error) {
    return "THREAT DETECTED. INITIATING DELETION.";
  }
};
