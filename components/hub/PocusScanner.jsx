"use client";

import { useEffect, useRef, useState } from "react";
import PocusSimView from "@/components/hub/PocusSimView";
import { createPocusScene } from "@/lib/hub/pocus-scene.mjs";
import { EDUS2_CLIPS, EDUS2_SOURCE } from "@/lib/hub/pocus-library.mjs";
import { POCUS_SPOTS } from "@/lib/hub/pocus-spots.mjs";

const SLIDERS = [
  ["rotate", "Rotate", -180, 180, "°"],
  ["tilt", "Tilt", -45, 45, "°"],
  ["depth", "Depth", 8, 22, " cm"],
  ["gain", "Gain", 50, 200, "%"],
];

export default function PocusScanner() {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [guide, setGuide] = useState(true);
  const [failed, setFailed] = useState(false);
  const [spotId, setSpotId] = useState(null);
  const [picked, setPicked] = useState({});
  const [mode, setMode] = useState("clip");
  const [point, setPoint] = useState(null);
  const [controls, setControls] = useState({ rotate: 0, tilt: 0, depth: 15, gain: 100 });
  const simulating = mode === "sim";
  const spot = POCUS_SPOTS.find((entry) => entry.id === spotId);
  const clip = spot && EDUS2_CLIPS.find((entry) => entry.id === (picked[spot.id] ?? spot.clips[0]));

  const goTo = (id) => {
    if (sceneRef.current && !failed) sceneRef.current.goTo(id);
    else setSpotId(id);
  };

  useEffect(() => {
    try {
      sceneRef.current = createPocusScene(stageRef.current, { onError: () => setFailed(true), onSpot: setSpotId, onProbe: setPoint });
    } catch {
      setFailed(true);
    }
    return () => sceneRef.current?.dispose();
  }, []);

  useEffect(() => sceneRef.current?.setGuide(guide), [guide]);
  const { rotate, tilt } = controls;
  useEffect(() => sceneRef.current?.setAngles(simulating ? rotate : 0, simulating ? tilt : 0), [simulating, rotate, tilt]);

  return (
    <section className="hub-pocus-scanner" aria-label="Probe simulator">
      <div className="hub-pocus-pane">
        <div className="hub-pocus-pane-head">
          <span className="hub-pocus-label">PATIENT · SUPINE</span>
          <div className="hub-pocus-pane-tools">
            <button type="button" className="hub-pocus-preset" aria-pressed={guide} onClick={() => setGuide(!guide)}>Guide</button>
            <button type="button" className="hub-pocus-preset" onClick={() => sceneRef.current?.reset()}>Reset view</button>
          </div>
        </div>
        <div className="hub-pocus-stage" ref={stageRef}>
          {failed && <p className="hub-pocus-stage-error">3D view needs WebGL and could not start. Recordings remain available below.</p>}
        </div>
        <p className="hub-pocus-hint">Drag on the body to slide the probe · drag beside it to rotate · scroll to zoom</p>
      </div>
      <div className="hub-pocus-pane">
        <div className="hub-pocus-pane-head">
          <span className="hub-pocus-label" aria-live="polite">ULTRASOUND{spot ? ` · ${spot.label}` : ""}</span>
          <div className="hub-pocus-pane-tools" role="group" aria-label="Image source">
            <button type="button" className="hub-pocus-preset" aria-pressed={!simulating} onClick={() => setMode("clip")}>Recording</button>
            <button type="button" className="hub-pocus-preset" aria-pressed={simulating} onClick={() => setMode("sim")}>Simulation</button>
          </div>
        </div>
        <div className="hub-pocus-screen">
          {simulating ? (
            <PocusSimView point={point} {...controls} />
          ) : clip ? (
            <video key={clip.id} src={clip.src} poster={clip.poster} autoPlay loop muted playsInline controls aria-label={`Probe view, ${clip.title}`} />
          ) : (
            <p className="hub-pocus-screen-empty">NO SIGNAL — place the probe on a scan window</p>
          )}
        </div>
        {simulating ? (
          <div className="hub-pocus-sliders">
            {SLIDERS.map(([key, label, min, max, unit]) => (
              <label key={key} className="hub-pocus-label">
                {label} {controls[key]}{unit}
                <input type="range" min={min} max={max} value={controls[key]} onChange={(event) => setControls({ ...controls, [key]: Number(event.target.value) })} />
              </label>
            ))}
            <p className="hub-pocus-hint">Simulated from a CT scan, not a real ultrasound: no movement, approximate anatomy match, not for diagnosis. CT: TotalSegmentator example (Apache-2.0).</p>
          </div>
        ) : (
          <div className="hub-pocus-variants">
            {clip && <span className="hub-pocus-label hub-pocus-clip-now">{clip.title}</span>}
            {spot?.clips.length > 1 && spot.clips.map((id) => (
              <button key={id} type="button" className="hub-pocus-preset" aria-pressed={clip.id === id} onClick={() => setPicked({ ...picked, [spot.id]: id })}>
                {EDUS2_CLIPS.find((entry) => entry.id === id).title}
              </button>
            ))}
            <p className="hub-pocus-hint">{EDUS2_SOURCE.title} · {EDUS2_SOURCE.license} · educational use, not for diagnosis</p>
          </div>
        )}
      </div>
      <div className="hub-pocus-windows" role="group" aria-label="Jump to scan window">
        {POCUS_SPOTS.map((entry) => (
          <button key={entry.id} type="button" className="hub-pocus-preset" aria-pressed={spotId === entry.id} onClick={() => goTo(entry.id)}>{entry.label}</button>
        ))}
      </div>
    </section>
  );
}
