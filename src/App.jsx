import { useEffect, useRef, useState } from "react";
import axios from "axios";

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const isAnalyzingRef = useRef(false);
  const lastSpokenRef = useRef("");

  const [result, setResult] = useState("Starting VisionAid...");
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        speak("VisionAid started. I will analyze your surroundings automatically.");
      })
      .catch((err) => {
        console.error("Camera access error:", err);
        setResult("Camera access failed.");
        speak("Camera access failed. Please allow camera permission.");
      });
  }, []);

  const speak = (text) => {
    if (window.speechSynthesis.speaking) return;

    const speech = new SpeechSynthesisUtterance(text);
    speech.rate = 0.9;
    speech.pitch = 1;
    speech.volume = 1;

    window.speechSynthesis.speak(speech);
  };

  const cleanText = (text) => {
    return text
      .toLowerCase()
      .replace(/[.,!?]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  const isSimilarScene = (oldText, newText) => {
    if (!oldText || !newText) return false;

    const oldWords = new Set(cleanText(oldText).split(" "));
    const newWords = new Set(cleanText(newText).split(" "));

    let commonWords = 0;

    newWords.forEach((word) => {
      if (oldWords.has(word)) {
        commonWords++;
      }
    });

    const similarity = commonWords / Math.max(oldWords.size, newWords.size);

    return similarity >= 0.65;
  };

  const isDangerMessage = (text) => {
    const lower = text.toLowerCase();

    return (
      lower.includes("warning") ||
      lower.includes("danger") ||
      lower.includes("careful") ||
      lower.includes("avoid") ||
      lower.includes("stairs") ||
      lower.includes("vehicle") ||
      lower.includes("fire") ||
      lower.includes("smoke") ||
      lower.includes("obstacle")
    );
  };

  const captureFrame = async () => {
    if (!isRunning || isAnalyzingRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.videoWidth === 0) return;

    isAnalyzingRef.current = true;

    const context = canvas.getContext("2d");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    context.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL("image/jpeg");

    try {
      const response = await axios.post(
        "http://localhost:8090/api/analyze-frame",
        {
          image: imageData
        },
        {
          headers: {
            "Content-Type": "application/json",
            "x-api-key": "visionaid-secret-key"
          }
        }
      );

      const summary = response.data.summary || "Scene analyzed.";

      setResult(summary);

      const danger = isDangerMessage(summary);
      const similar = isSimilarScene(lastSpokenRef.current, summary);

      if (!window.speechSynthesis.speaking && (danger || !similar)) {
        speak(summary);
        lastSpokenRef.current = summary;
      }
    } catch (error) {
      console.error("Error sending frame:", error);
      setResult("Unable to analyze scene right now.");
    } finally {
      isAnalyzingRef.current = false;
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      captureFrame();
    }, 7000);

    return () => clearInterval(interval);
  }, [isRunning]);

  const toggleAssistant = () => {
    setIsRunning((prev) => {
      const nextValue = !prev;

      if (nextValue) {
        speak("VisionAid automatic analysis started.");
      } else {
        speak("VisionAid automatic analysis stopped.");
      }

      return nextValue;
    });
  };

  return (
    <div style={{ textAlign: "center", padding: "20px" }}>
      <h1>VisionAid Live Assistant</h1>

      <p>VisionAid is analyzing your surroundings automatically.</p>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        width="500"
        style={{ borderRadius: "10px" }}
      />

      <br />
      <br />

      <button onClick={toggleAssistant}>
        {isRunning ? "Stop Assistant" : "Start Assistant"}
      </button>

      <h2>AI Result:</h2>
      <p>{result}</p>

      <canvas ref={canvasRef} style={{ display: "none" }} />
    </div>
  );
}