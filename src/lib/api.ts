import OpenAI from "openai";

// In development, use Vite proxy to bypass CORS
// In production, call Hugging Face router directly
const isDev = import.meta.env.DEV;
const BASE_URL = isDev
    ? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173') + "/api/hf/v1"
    : "https://router.huggingface.co/v1";

export const client = new OpenAI({
    baseURL: BASE_URL,
    apiKey: import.meta.env.VITE_HF_TOKEN,
    dangerouslyAllowBrowser: true
});

// Model for HF Router (using Novita provider for Qwen3)
export const MODEL_ID = "Qwen/Qwen3-VL-8B-Instruct:novita";

export interface ChatMessage {
    role: "user" | "assistant";
    content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
}
