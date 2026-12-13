// import { useEffect, useRef, useState } from "react";
// import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
// import { Camera, CheckCircle2 } from "lucide-react";
// import { api } from "../api.js";

// import { useAuth } from "../App.jsx";
// import { Err } from "./ui.jsx";
// import { Card } from "./shared.jsx";

// const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
// const MODEL =
//   "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// const HOLD_FRAMES = 8; // pose must be held for this many frames before capture
// const STEP_TIMEOUT_MS = 12000; // time allowed for each pose

// const INSTRUCTIONS = {
//   center: "Look straight at the camera",
//   left: "Slowly turn your head to your left",
//   right: "Slowly turn your head to your right",
// };

// const FAIL_MESSAGES = {
//   center: "We couldn't get a clear view of your face looking at the camera.",
//   left: "You didn't turn your head to your left.",
//   right: "You didn't turn your head to your right.",
// };

// // Where the nose sits between the two cheeks: ~0.5 = facing camera,
// // higher = turned to the person's left, lower = turned to their right.
// const yawRatio = (lm) => {
//   const nose = lm[1];
//   const a = lm[234];
//   const b = lm[454];
//   return (nose.x - a.x) / (b.x - a.x);
// };

// // Returns { ok, msg } for the pose we are waiting for.
// function evaluate(step, faces) {
//   if (faces.length === 0)
//     return { ok: false, msg: "We can't see a face. Move into the frame." };
//   if (faces.length > 1)
//     return { ok: false, msg: "Only one person should be in the frame." };

//   const lm = faces[0];
//   const xs = lm.map((p) => p.x);
//   const ys = lm.map((p) => p.y);
//   const width = Math.max(...xs) - Math.min(...xs);

//   if (Math.min(...xs) < 0.02 || Math.max(...xs) > 0.98 || Math.min(...ys) < 0.02 || Math.max(...ys) > 0.98)
//     return { ok: false, msg: "Keep your whole face inside the frame." };
//   if (width < 0.25) return { ok: false, msg: "Move closer to the camera." };
//   if (width > 0.8) return { ok: false, msg: "Move back a little." };

//   const r = yawRatio(lm);
//   if (step === "center")
//     return r > 0.42 && r < 0.58
//       ? { ok: true }
//       : { ok: false, msg: "Face the camera directly." };
//   // If left and right feel swapped on your device, swap these two checks.
//   if (step === "left")
//     return r > 0.65
//       ? { ok: true }
//       : { ok: false, msg: "Keep turning your head to your left." };
//   return r < 0.35
//     ? { ok: true }
//     : { ok: false, msg: "Keep turning your head to your right." };
// }

// // Grab the raw (un-mirrored) video frame as a JPEG blob
// const snap = (video) =>
//   new Promise((res) => {
//     const c = document.createElement("canvas");
//     c.width = video.videoWidth;
//     c.height = video.videoHeight;
//     c.getContext("2d").drawImage(video, 0, 0);
//     c.toBlob(res, "image/jpeg", 0.9);
//   });

// export default function Liveness() {
//   const { user, setUser } = useAuth();
//   const videoRef = useRef(null);
//   const streamRef = useRef(null);
//   const landmarkerRef = useRef(null);
//   const rafRef = useRef(0);

//   const [phase, setPhase] = useState("idle"); // idle | loading | running | uploading | done | failed
//   const [steps, setSteps] = useState([]);
//   const [stepIndex, setStepIndex] = useState(0);
//   const [hint, setHint] = useState("");
//   const [err, setErr] = useState("");

//   const stopCamera = () => {
//     cancelAnimationFrame(rafRef.current);
//     streamRef.current?.getTracks().forEach((t) => t.stop());
//     streamRef.current = null;
//   };

//   useEffect(
//     () => () => {
//       stopCamera();
//       landmarkerRef.current?.close();
//     },
//     []
//   );

//   const fail = (message) => {
//     stopCamera();
//     setErr(message);
//     setPhase("failed");
//   };

//   // Resolves with { blob } when the pose is held, { error } on timeout, or null if cancelled
//   const waitForPose = (step) =>
//     new Promise((resolve) => {
//       const video = videoRef.current;
//       const started = performance.now();
//       let held = 0;
//       let lastTime = -1;

//       const tick = async () => {
//         if (!streamRef.current) return resolve(null);
//         const now = performance.now();
//         if (now - started > STEP_TIMEOUT_MS) return resolve({ error: FAIL_MESSAGES[step] });

//         if (video.readyState >= 2 && video.currentTime !== lastTime) {
//           lastTime = video.currentTime;
//           const result = landmarkerRef.current.detectForVideo(video, now);
//           const check = evaluate(step, result.faceLandmarks);
//           if (check.ok) {
//             held += 1;
//             setHint("Hold still…");
//           } else {
//             held = 0;
//             setHint(check.msg);
//           }
//           if (held >= HOLD_FRAMES) return resolve({ blob: await snap(video) });
//         }
//         rafRef.current = requestAnimationFrame(tick);
//       };
//       tick();
//     });

//   const submit = async (shots) => {
//     setPhase("uploading");
//     stopCamera();
//     const fd = new FormData();
//     ["center", "left", "right"].forEach((k) => fd.append(k, shots[k], `${k}.jpg`));
//     try {
//       const res = await api("/users/liveness", { method: "POST", form: fd });
//       setUser(res.user);
//       setPhase("done");
//     } catch (x) {
//       setErr(x.message || "Face verification failed. Please try again.");
//       setPhase("failed");
//     }
//   };

//   const start = async () => {
//     setErr("");
//     setHint("");
//     setPhase("loading");
//     try {
//       if (!landmarkerRef.current) {
//         const fileset = await FilesetResolver.forVisionTasks(WASM);
//         landmarkerRef.current = await FaceLandmarker.createFromOptions(fileset, {
//           baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
//           runningMode: "VIDEO",
//           numFaces: 2, // so we can detect and reject a second person
//         });
//       }

//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
//         audio: false,
//       });
//       streamRef.current = stream;
//       videoRef.current.srcObject = stream;
//       await videoRef.current.play();

//       // Front first, then left/right in random order
//       const order = ["center", ...(Math.random() < 0.5 ? ["left", "right"] : ["right", "left"])];
//       setSteps(order);
//       setPhase("running");

//       const shots = {};
//       for (let i = 0; i < order.length; i++) {
//         setStepIndex(i);
//         const out = await waitForPose(order[i]);
//         if (!out) return; // cancelled / unmounted
//         if (out.error) return fail(`Face check not completed. ${out.error} Please try again.`);
//         shots[order[i]] = out.blob;
//       }
//       await submit(shots);
//     } catch (e) {
//       fail(
//         e?.name === "NotAllowedError"
//           ? "Allow camera access to continue."
//           : "Could not start the face check. Please try again."
//       );
//     }
//   };

//   const cancel = () => {
//     stopCamera();
//     setPhase("idle");
//     setHint("");
//   };

//   const showVideo = phase === "running";

//   return (
//     <Card title="Face liveness check" icon={Camera}>
//       <Err msg={err} />

//       {phase === "done" || (phase === "idle" && user.livenessVerified) ? (
//         <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-700">
//           <CheckCircle2 size={18} /> Face check completed
//         </p>
//       ) : null}

//       <div className={showVideo ? "" : "hidden"}>
//         <video
//           ref={videoRef}
//           autoPlay
//           playsInline
//           muted
//           className="mx-auto aspect-square w-60 rounded-full border-4 border-brand-500 object-cover [transform:scaleX(-1)]"
//         />
//         <p className="mt-3 text-center font-semibold">
//           {steps[stepIndex] ? INSTRUCTIONS[steps[stepIndex]] : ""}
//         </p>
//         <p className="mt-1 min-h-5 text-center text-sm text-slate-500" aria-live="polite">
//           {hint}
//         </p>
//         <div className="mt-2 flex justify-center gap-2">
//           {steps.map((s, i) => (
//             <span
//               key={s}
//               className={`h-2 w-8 rounded-full ${i <= stepIndex ? "bg-brand-600" : "bg-slate-200"}`}
//             />
//           ))}
//         </div>
//       </div>

//       {phase === "loading" && <p className="text-sm text-slate-500">Starting camera…</p>}
//       {phase === "uploading" && <p className="text-sm text-slate-500">Verifying your face…</p>}

//       {(phase === "idle" || phase === "failed" || phase === "done") && (
//         <button className="btn" onClick={start}>
//           {phase === "failed" ? "Try again" : user.livenessVerified ? "Redo face check" : "Start face check"}
//         </button>
//       )}
//       {phase === "running" && (
//         <button className="btn-ghost mx-auto mt-4 block" onClick={cancel}>
//           Cancel
//         </button>
//       )}
//     </Card>
//   );
// }





import { useEffect, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { Camera, CheckCircle2 } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Err } from "../components/ui.jsx";
import { Card } from "./shared.jsx";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const HOLD_FRAMES = 8; // pose must be held for this many frames before capture
const STEP_TIMEOUT_MS = 12000; // time allowed for each pose

const INSTRUCTIONS = {
  center: "Look straight at the camera",
  left: "Slowly turn your head to your left",
  right: "Slowly turn your head to your right",
};

const FAIL_MESSAGES = {
  center: "We couldn't get a clear view of your face looking at the camera.",
  left: "You didn't turn your head to your left.",
  right: "You didn't turn your head to your right.",
};

// Load the face model once and share it. Called on page open (preload) and again on start.
let landmarkerPromise = null;
const loadLandmarker = () => {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM);
      const make = (delegate) =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL, delegate },
          runningMode: "VIDEO",
          numFaces: 2, // so we can detect and reject a second person
        });
      try {
        return await make("GPU");
      } catch {
        return await make("CPU"); // some devices can't use the GPU delegate
      }
    })().catch((e) => {
      landmarkerPromise = null; // allow a retry
      throw e;
    });
  }
  return landmarkerPromise;
};

// Where the nose sits between the two cheeks: ~0.5 = facing camera,
// higher = turned to the person's left, lower = turned to their right.
const yawRatio = (lm) => {
  const nose = lm[1];
  const a = lm[234];
  const b = lm[454];
  return (nose.x - a.x) / (b.x - a.x);
};

// Returns { ok, msg } for the pose we are waiting for.
function evaluate(step, faces) {
  if (faces.length === 0)
    return { ok: false, msg: "We can't see a face. Move into the frame." };
  if (faces.length > 1)
    return { ok: false, msg: "Only one person should be in the frame." };

  const lm = faces[0];
  const xs = lm.map((p) => p.x);
  const ys = lm.map((p) => p.y);
  const width = Math.max(...xs) - Math.min(...xs);

  if (Math.min(...xs) < 0.02 || Math.max(...xs) > 0.98 || Math.min(...ys) < 0.02 || Math.max(...ys) > 0.98)
    return { ok: false, msg: "Keep your whole face inside the frame." };
  if (width < 0.25) return { ok: false, msg: "Move closer to the camera." };
  if (width > 0.8) return { ok: false, msg: "Move back a little." };

  const r = yawRatio(lm);
  if (step === "center")
    return r > 0.42 && r < 0.58
      ? { ok: true }
      : { ok: false, msg: "Face the camera directly." };
  // If left and right feel swapped on your device, swap these two checks.
  if (step === "left")
    return r > 0.65
      ? { ok: true }
      : { ok: false, msg: "Keep turning your head to your left." };
  return r < 0.35
    ? { ok: true }
    : { ok: false, msg: "Keep turning your head to your right." };
}

// Grab the raw (un-mirrored) video frame as a JPEG blob
const snap = (video) =>
  new Promise((res) => {
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext("2d").drawImage(video, 0, 0);
    c.toBlob(res, "image/jpeg", 0.9);
  });

export default function Liveness() {
  const { user, setUser } = useAuth();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(0);

  const [phase, setPhase] = useState("idle"); // idle | preparing | running | uploading | done | failed
  const [steps, setSteps] = useState([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [hint, setHint] = useState("");
  const [err, setErr] = useState("");

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  // Preload the model as soon as this card appears, so Start is instant
  useEffect(() => {
    loadLandmarker()
      .then((l) => {
        landmarkerRef.current = l;
      })
      .catch(() => {}); // start() will retry and show an error if it still fails
    return stopCamera;
  }, []);

  const fail = (message) => {
    stopCamera();
    setErr(message);
    setPhase("failed");
  };

  // Resolves with { blob } when the pose is held, { error } on timeout, or null if cancelled
  const waitForPose = (step) =>
    new Promise((resolve) => {
      const video = videoRef.current;
      const started = performance.now();
      let held = 0;
      let lastTime = -1;

      const tick = async () => {
        if (!streamRef.current) return resolve(null);
        const now = performance.now();
        if (now - started > STEP_TIMEOUT_MS) return resolve({ error: FAIL_MESSAGES[step] });

        if (video.readyState >= 2 && video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const result = landmarkerRef.current.detectForVideo(video, now);
          const check = evaluate(step, result.faceLandmarks);
          if (check.ok) {
            held += 1;
            setHint("Hold still…");
          } else {
            held = 0;
            setHint(check.msg);
          }
          if (held >= HOLD_FRAMES) return resolve({ blob: await snap(video) });
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    });

  const submit = async (shots) => {
    setPhase("uploading");
    stopCamera();
    const fd = new FormData();
    ["center", "left", "right"].forEach((k) => fd.append(k, shots[k], `${k}.jpg`));
    try {
      const res = await api("/users/liveness", { method: "POST", form: fd });
      setUser(res.user);
      setPhase("done");
    } catch (x) {
      setErr(x.message || "Face verification failed. Please try again.");
      setPhase("failed");
    }
  };

  const start = async () => {
    setErr("");
    setStepIndex(0);
    setSteps([]);
    setHint("Starting camera…");
    setPhase("preparing"); // shows the video box straight away

    try {
      // 1) Open the camera first so the person sees themselves immediately
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      // 2) Make sure the model is ready (instant if it was preloaded)
      setHint("Getting ready…");
      landmarkerRef.current = await loadLandmarker();
      if (!streamRef.current) return; // cancelled while loading

      // 3) Front first, then left/right in random order
      const order = ["center", ...(Math.random() < 0.5 ? ["left", "right"] : ["right", "left"])];
      setSteps(order);
      setPhase("running");

      const shots = {};
      for (let i = 0; i < order.length; i++) {
        setStepIndex(i);
        const out = await waitForPose(order[i]);
        if (!out) return; // cancelled / unmounted
        if (out.error) return fail(`Face check not completed. ${out.error} Please try again.`);
        shots[order[i]] = out.blob;
      }
      await submit(shots);
    } catch (e) {
      fail(
        e?.name === "NotAllowedError"
          ? "Allow camera access to continue."
          : "Could not start the face check. Please try again."
      );
    }
  };

  const cancel = () => {
    stopCamera();
    setPhase("idle");
    setHint("");
  };

  const showVideo = phase === "preparing" || phase === "running";

  return (
    <Card title="Face liveness check" icon={Camera}>
      <Err msg={err} />

      {phase === "done" || (phase === "idle" && user.livenessVerified) ? (
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-700">
          <CheckCircle2 size={18} /> Face check completed
        </p>
      ) : null}

      <div className={showVideo ? "" : "hidden"}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="mx-auto aspect-square w-60 rounded-full border-4 border-brand-500 bg-slate-100 object-cover [transform:scaleX(-1)]"
        />
        <p className="mt-3 text-center font-semibold">
          {steps[stepIndex] ? INSTRUCTIONS[steps[stepIndex]] : ""}
        </p>
        <p className="mt-1 min-h-5 text-center text-sm text-slate-500" aria-live="polite">
          {hint}
        </p>
        <div className="mt-2 flex justify-center gap-2">
          {steps.map((s, i) => (
            <span
              key={s}
              className={`h-2 w-8 rounded-full ${i <= stepIndex ? "bg-brand-600" : "bg-slate-200"}`}
            />
          ))}
        </div>
      </div>

      {phase === "uploading" && <p className="text-sm text-slate-500">Verifying your face…</p>}

      {(phase === "idle" || phase === "failed" || phase === "done") && (
        <button className="btn" onClick={start}>
          {phase === "failed" ? "Try again" : user.livenessVerified ? "Redo face check" : "Start face check"}
        </button>
      )}
      {(phase === "preparing" || phase === "running") && (
        <button className="btn-ghost mx-auto mt-4 block" onClick={cancel}>
          Cancel
        </button>
      )}
    </Card>
  );
}