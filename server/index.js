import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5002;

app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

function extractJson(text) {
  const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(cleaned.substring(start, end + 1));
}

app.get("/", (req, res) => {
  res.send("AI Mock Interview Chatbot Backend Running");
});

app.post("/start-interview", async (req, res) => {
  try {
    const { role, difficulty, round } = req.body;

    const prompt = `
You are an interviewer.

Generate one ${difficulty} level interview question for a ${role} role.
Interview round: ${round}.

If round is Coding, give a coding/problem-solving question.
If round is HR, give an HR interview question.
If round is Technical, give a technical concept question.

Return ONLY valid JSON:
{
  "question": "",
  "difficulty": "${difficulty}",
  "topic": "",
  "round": "${round}"
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    res.json(extractJson(response.text));
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to start interview" });
  }
});

app.post("/evaluate-answer", async (req, res) => {
  try {
    const { role, question, answer, difficulty, round, code } = req.body;

    const prompt = `
You are an expert interviewer.

Role: ${role}
Difficulty: ${difficulty}
Round: ${round}
Question: ${question}
Student Answer: ${answer}
Code if any: ${code || "No code submitted"}

Evaluate the answer like a real interviewer.

Return ONLY valid JSON:
{
  "score": 0,
  "feedback": "",
  "strengths": [],
  "mistakes": [],
  "improvedAnswer": "",
  "nextQuestion": ""
}

Score should be out of 10.
Generate a next question based on the same role, difficulty, and round.
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    res.json(extractJson(response.text));
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to evaluate answer" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});