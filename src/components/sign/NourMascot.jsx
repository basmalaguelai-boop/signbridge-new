import { useEffect, useId, useMemo, useRef } from "react";
import drawNour from "@/lib/mascot";
import { blendFrames, framesForWord } from "@/lib/signPoses";
import { cn } from "@/lib/utils";

// How long one pose of a gesture lasts, before the signing-speed slider.
const FRAME_MS = 360;

export default function NourMascot({ word = "", speed = 1, onFinished, className = "" }) {
  const canvasRef = useRef(null);
  const instanceId = useId();
  const plan = useMemo(() => framesForWord(word), [word]);

  const planRef = useRef(plan);
  const wordRef = useRef(word);
  const speedRef = useRef(speed);
  const onFinishedRef = useRef(onFinished);

  // Position inside the gesture, in frames: 2.5 means halfway from pose 2 to 3.
  const phaseRef = useRef(0);
  const finishedRef = useRef(false);
  const lastRef = useRef(0);

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);
  useEffect(() => {
    wordRef.current = word;
  }, [word]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  // A new word starts its gesture from the first pose.
  useEffect(() => {
    phaseRef.current = 0;
    finishedRef.current = false;
  }, [word]);

  // One permanent draw loop: the gesture advances with real time and every pose
  // is blended into the next, so the hands travel instead of snapping.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let animationFrame = 0;

    const draw = (time) => {
      animationFrame = requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const delta = lastRef.current ? Math.min(80, time - lastRef.current) : 16;
      lastRef.current = time;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(rect.width * dpr);
      const height = Math.round(rect.height * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const frames = planRef.current.frames;
      const last = frames.length - 1;

      if (wordRef.current && last > 0) {
        const hold = FRAME_MS / Math.max(0.25, speedRef.current);
        phaseRef.current = Math.min(last, phaseRef.current + delta / hold);
        if (phaseRef.current >= last && !finishedRef.current) {
          finishedRef.current = true;
          onFinishedRef.current?.();
        }
      } else {
        phaseRef.current = 0;
      }

      const index = Math.min(last, Math.floor(phaseRef.current));
      const frame = blendFrames(frames[index], frames[Math.min(last, index + 1)], phaseRef.current - index);

      drawNour(context, rect.width, rect.height, {
        id: instanceId,
        right: frame.right,
        left: frame.left,
        letter: frame.letter,
        motion: frame.motion,
        word: wordRef.current,
        speaking: Boolean(wordRef.current),
        // Once the gesture has played out her arms lower again, even while the
        // word stays on screen.
        signing: Boolean(wordRef.current) && !finishedRef.current,
        time,
      });
    };

    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={word ? `Nour signs ${word}` : "Nour, the SignBridge mascot, resting"}
      className={cn("h-full w-full", className)}
    />
  );
}