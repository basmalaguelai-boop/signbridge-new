// MediaPipe HandLandmarker, loaded from a CDN in the browser.
// Model file: storage.googleapis.com/mediapipe-models (hand_landmarker float16).
// Everything runs on the device; no frames ever leave the browser.

const VISION_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

let landmarkerPromise = null;

export function loadHandLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const bundleUrl = `${VISION_BASE}/vision_bundle.mjs`;
      const vision = await import(/* @vite-ignore */ bundleUrl);
      const fileset = await vision.FilesetResolver.forVisionTasks(`${VISION_BASE}/wasm`);
      return vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    })().catch((error) => {
      landmarkerPromise = null;
      throw error;
    });
  }
  return landmarkerPromise;
}

/** Split a detection result into a right and a left hand using MediaPipe's own handedness labels. */
export function splitHands(result) {
  const hands = result?.landmarks || [];
  const handedness = result?.handednesses || [];
  let right = null;
  let left = null;

  hands.forEach((landmarks, index) => {
    const label = handedness[index]?.[0]?.categoryName;
    if (label === "Left") {
      if (!left) left = landmarks;
      else right = landmarks;
    } else if (!right) {
      right = landmarks;
    } else {
      left = landmarks;
    }
  });

  return { right, left };
}

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/** Draw the tracked skeleton on a canvas sitting on top of the video. */
export function drawOverlay(canvas, video, hands) {
  if (!canvas || !video) return;
  const context = canvas.getContext("2d");
  if (!context) return;

  const width = video.videoWidth || 640;
  const height = video.videoHeight || 360;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  context.clearRect(0, 0, width, height);

  for (const landmarks of hands.filter(Boolean)) {
    context.strokeStyle = "rgba(245, 166, 35, 0.9)";
    context.lineWidth = Math.max(2, width / 320);
    for (const [from, to] of BONES) {
      context.beginPath();
      context.moveTo(landmarks[from].x * width, landmarks[from].y * height);
      context.lineTo(landmarks[to].x * width, landmarks[to].y * height);
      context.stroke();
    }
    context.fillStyle = "#ffffff";
    for (const point of landmarks) {
      context.beginPath();
      context.arc(point.x * width, point.y * height, Math.max(1.6, width / 480), 0, Math.PI * 2);
      context.fill();
    }
  }
}