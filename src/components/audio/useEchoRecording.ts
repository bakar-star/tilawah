"use client";

import { useCallback, useRef, useState } from "react";

/** Recording used only during the Hifz echo pause. Kept out of the playback provider. */
export function useEchoRecording() {
  const [recordingActive, setRecordingActive] = useState(false);
  const [lastRecordingUrl, setLastRecordingUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // The recorder can already be stopping when a pause is skipped.
      }
    }
    recorderRef.current = null;
    setRecordingActive(false);
  }, []);

  const startRecording = useCallback(async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          setLastRecordingUrl((previous) => {
            if (previous) URL.revokeObjectURL(previous);
            return URL.createObjectURL(blob);
          });
        }
        setRecordingActive(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecordingActive(true);
    } catch {
      // Microphone access is optional; the echo countdown still works.
    }
  }, []);

  const playRecording = useCallback(() => {
    if (!lastRecordingUrl) return;
    const audio = new Audio(lastRecordingUrl);
    audio.play().catch(() => {});
  }, [lastRecordingUrl]);

  const clearRecording = useCallback(() => {
    setLastRecordingUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
  }, []);

  return { recordingActive, lastRecordingUrl, startRecording, stopRecording, playRecording, clearRecording };
}
