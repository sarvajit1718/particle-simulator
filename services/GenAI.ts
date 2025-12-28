import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateObjectImage = async (query: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `Generate a vibrant, glowing, neon-colored illustration of a ${query}. 
                   The background must be purely black (#000000). 
                   The subject should be centered, colorful, and highly detailed with distinct edges.
                   Avoid complex background elements. The style should be suitable for a particle simulation (e.g., hologram, neon sign, magic effect).`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "4:3",
        }
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const base64EncodeString: string = part.inlineData.data;
        return `data:image/png;base64,${base64EncodeString}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Failed to generate image:", error);
    return null;
  }
};