import { useState, useEffect } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import "./index.css";

function App() {
  const [loggedIn, setLoggedIn] = useState(localStorage.getItem("user") || "");
  const [name, setName] = useState("");
  const [role, setRole] = useState("React Developer");
  const [difficulty, setDifficulty] = useState("Easy");
  const [round, setRound] = useState("Technical");
  const [messages, setMessages] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [timeLeft, setTimeLeft] = useState(120);
  const [timerActive, setTimerActive] = useState(false);

  useEffect(() => {
    let timer;
    if (timerActive && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    }
    if (timeLeft === 0 && timerActive) {
      setTimerActive(false);
      alert("Time is up! Submit your answer.");
    }
    return () => clearInterval(timer);
  }, [timerActive, timeLeft]);

  const login = () => {
    if (!name.trim()) return alert("Enter your name");
    localStorage.setItem("user", name);
    setLoggedIn(name);
  };

  const logout = () => {
    localStorage.removeItem("user");
    setLoggedIn("");
  };

  const speakText = (text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;
    window.speechSynthesis.speak(speech);
  };

  const startInterview = async () => {
    setLoading(true);
    setMessages([]);
    setAnswer("");
    setCode("");
    setTimeLeft(120);
    setTimerActive(true);

    try {
      const res = await axios.post("http://localhost:5002/start-interview", {
        role,
        difficulty,
        round,
      });

      setCurrentQuestion(res.data.question);
      speakText(res.data.question);

      setMessages([
        {
          sender: "ai",
          type: "question",
          text: res.data.question,
          topic: res.data.topic,
          difficulty: res.data.difficulty,
          round: res.data.round,
        },
      ]);
    } catch {
      alert("Failed to start interview");
    }

    setLoading(false);
  };

  const submitAnswer = async () => {
    if (!answer.trim() && !code.trim()) {
      alert("Please type, speak, or write code");
      return;
    }

    const userAnswer = answer;
    const userCode = code;

    setAnswer("");
    setCode("");
    setTimerActive(false);

    setMessages((prev) => [
      ...prev,
      {
        sender: "user",
        type: "answer",
        text: userAnswer,
        code: userCode,
      },
    ]);

    setLoading(true);

    try {
      const res = await axios.post("http://localhost:5002/evaluate-answer", {
        role,
        question: currentQuestion,
        answer: userAnswer,
        difficulty,
        round,
        code: userCode,
      });

      const feedback = res.data;

      speakText(
        `Your score is ${feedback.score} out of 10. ${feedback.feedback}. Next question: ${feedback.nextQuestion}`
      );

      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          type: "feedback",
          feedback,
          question: currentQuestion,
          answer: userAnswer,
          code: userCode,
        },
        {
          sender: "ai",
          type: "question",
          text: feedback.nextQuestion,
          topic: "Follow-up",
          difficulty,
          round,
        },
      ]);

      setCurrentQuestion(feedback.nextQuestion);
      setTimeLeft(120);
      setTimerActive(true);
    } catch {
      alert("Failed to evaluate answer");
    }

    setLoading(false);
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Use Chrome browser for voice input");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.start();
    setListening(true);

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;
      setAnswer((prev) => prev + " " + spokenText);
      setListening(false);
    };

    recognition.onerror = () => {
      setListening(false);
      alert("Voice input failed");
    };

    recognition.onend = () => setListening(false);
  };

  const downloadReport = () => {
    const feedbackMessages = messages.filter((msg) => msg.type === "feedback");

    if (feedbackMessages.length === 0) {
      alert("No feedback available to download");
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("AI Mock Interview Report", 20, 20);

    doc.setFontSize(12);
    doc.text(`Student: ${loggedIn}`, 20, 35);
    doc.text(`Role: ${role}`, 20, 45);
    doc.text(`Difficulty: ${difficulty}`, 20, 55);
    doc.text(`Round: ${round}`, 20, 65);
    doc.text(`Date: ${new Date().toLocaleString()}`, 20, 75);

    let y = 90;

    feedbackMessages.forEach((msg, index) => {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(14);
      doc.text(`Question ${index + 1}`, 20, y);
      y += 10;

      doc.setFontSize(11);

      const questionLines = doc.splitTextToSize(`Question: ${msg.question}`, 170);
      doc.text(questionLines, 20, y);
      y += questionLines.length * 7;

      const answerLines = doc.splitTextToSize(`Answer: ${msg.answer}`, 170);
      doc.text(answerLines, 20, y);
      y += answerLines.length * 7;

      if (msg.code) {
        const codeLines = doc.splitTextToSize(`Code: ${msg.code}`, 170);
        doc.text(codeLines, 20, y);
        y += codeLines.length * 7;
      }

      doc.text(`Score: ${msg.feedback.score}/10`, 20, y);
      y += 8;

      const feedbackLines = doc.splitTextToSize(
        `Feedback: ${msg.feedback.feedback}`,
        170
      );
      doc.text(feedbackLines, 20, y);
      y += feedbackLines.length * 7 + 8;
    });

    doc.save("AI-Mock-Interview-Report.pdf");
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="bg-slate-900 p-8 rounded-2xl w-full max-w-md shadow-xl">
          <h1 className="text-3xl font-bold text-center">
            AI Mock Interview Platform
          </h1>
          <p className="text-slate-400 text-center mt-2">
            Enter your name to start
          </p>

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name"
            className="w-full mt-6 bg-slate-800 border border-slate-700 rounded-lg p-3"
          />

          <button
            onClick={login}
            className="w-full mt-4 bg-blue-600 py-3 rounded-lg font-semibold hover:bg-blue-700"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  const bg = darkMode ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-900";
  const card = darkMode
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-300";
  const input = darkMode
    ? "bg-slate-800 border-slate-700 text-white"
    : "bg-white border-slate-300 text-slate-900";

  return (
    <div className={`min-h-screen ${bg}`}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className={`${card} border rounded-2xl shadow-xl overflow-hidden`}>
          <div className="p-6 border-b border-slate-700">
            <div className="flex justify-between items-center">
              <h1 className="text-3xl font-bold">AI Mock Interview Chatbot</h1>

              <div className="flex gap-3">
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="bg-purple-600 px-4 py-2 rounded-lg"
                >
                  {darkMode ? "Light" : "Dark"}
                </button>

                <button
                  onClick={logout}
                  className="bg-red-600 px-4 py-2 rounded-lg text-white"
                >
                  Logout
                </button>
              </div>
            </div>

            <p className="text-slate-400 mt-2">
              Welcome, {loggedIn}. Practice with AI voice, timer, coding round,
              reports, and difficulty levels.
            </p>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-5 gap-3">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={`${input} border rounded-lg p-3`}
              >
                <option>React Developer</option>
                <option>Java Developer</option>
                <option>Full Stack Developer</option>
                <option>AI Engineer</option>
              </select>

              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className={`${input} border rounded-lg p-3`}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>

              <select
                value={round}
                onChange={(e) => setRound(e.target.value)}
                className={`${input} border rounded-lg p-3`}
              >
                <option>Technical</option>
                <option>Coding</option>
                <option>HR</option>
              </select>

              <button
                onClick={startInterview}
                disabled={loading}
                className="bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"
              >
                {loading ? "Starting..." : "Start"}
              </button>

              <button
                onClick={downloadReport}
                className="bg-yellow-500 text-black rounded-lg font-semibold hover:bg-yellow-400"
              >
                Download Report
              </button>
            </div>

            <div className="mt-4 text-lg font-bold">
              Timer:{" "}
              <span className={timeLeft <= 30 ? "text-red-500" : "text-green-500"}>
                {Math.floor(timeLeft / 60)}:
                {String(timeLeft % 60).padStart(2, "0")}
              </span>
            </div>
          </div>

          <div className="h-[55vh] overflow-y-auto p-6 space-y-5">
            {messages.length === 0 && (
              <div className="text-center text-slate-500 mt-20">
                Select role, difficulty, round and start your interview.
              </div>
            )}

            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${
                  msg.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.type === "answer" && (
                  <div className="max-w-xl bg-blue-600 text-white rounded-2xl rounded-br-sm p-4">
                    <p>{msg.text}</p>
                    {msg.code && (
                      <pre className="mt-3 bg-black text-green-300 p-3 rounded overflow-auto">
                        {msg.code}
                      </pre>
                    )}
                  </div>
                )}

                {msg.type === "question" && (
                  <div className="max-w-xl bg-slate-800 text-white border border-slate-700 rounded-2xl rounded-bl-sm p-4">
                    <div className="text-xs text-slate-400 mb-2">
                      AI Interviewer • {msg.round} • {msg.difficulty} •{" "}
                      {msg.topic}
                    </div>
                    <p>{msg.text}</p>
                  </div>
                )}

                {msg.type === "feedback" && (
                  <div className="max-w-3xl bg-white text-slate-900 rounded-2xl rounded-bl-sm p-5">
                    <h2 className="text-xl font-bold text-blue-600">
                      Score: {msg.feedback.score}/10
                    </h2>

                    <p className="mt-3">{msg.feedback.feedback}</p>

                    <h3 className="font-bold mt-4">Strengths</h3>
                    <ul className="mt-2 space-y-2">
                      {msg.feedback.strengths?.map((item, i) => (
                        <li key={i} className="bg-green-100 p-2 rounded">
                          {item}
                        </li>
                      ))}
                    </ul>

                    <h3 className="font-bold mt-4">Mistakes</h3>
                    <ul className="mt-2 space-y-2">
                      {msg.feedback.mistakes?.map((item, i) => (
                        <li key={i} className="bg-red-100 p-2 rounded">
                          {item}
                        </li>
                      ))}
                    </ul>

                    <h3 className="font-bold mt-4">Improved Answer</h3>
                    <div className="bg-slate-100 p-3 rounded mt-2">
                      {msg.feedback.improvedAnswer}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="bg-slate-800 text-white rounded-2xl p-4 w-fit">
                AI is thinking...
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-700">
            {listening && (
              <p className="text-center text-green-400 mb-2">
                Listening... speak now 🎤
              </p>
            )}

            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type or speak your answer..."
              className={`${input} w-full border rounded-lg p-3 h-24 resize-none`}
            />

            {round === "Coding" && (
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Write your code here..."
                className="w-full mt-3 bg-black text-green-300 border border-slate-700 rounded-lg p-3 h-40 font-mono resize-none"
              />
            )}

            <div className="flex gap-3 mt-3">
              <button
                onClick={startVoiceInput}
                disabled={loading || !currentQuestion}
                className="bg-purple-600 text-white px-5 py-3 rounded-lg font-semibold disabled:bg-purple-300"
              >
                🎤 Speak
              </button>

              <button
                onClick={submitAnswer}
                disabled={loading || !currentQuestion}
                className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold disabled:bg-green-300"
              >
                Send
              </button>

              <button
                onClick={() => speakText(currentQuestion)}
                disabled={!currentQuestion}
                className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold disabled:bg-indigo-300"
              >
                Repeat Question
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;