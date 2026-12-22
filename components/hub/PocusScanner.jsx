"use client";

import { useEffect, useRef, useState } from "react";
import { createPocusScene } from "@/lib/hub/pocus-scene.mjs";
import { EDUS2_CLIPS, EDUS2_SOURCE } from "@/lib/hub/pocus-library.mjs";
import { POCUS_SPOTS } from "@/lib/hub/pocus-spots.mjs";

export default function PocusScanner() {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [guide, setGuide] = useState(true);
  const [failed, setFailed] = useState(false);
  const [spotId, setSpotId] = useState(null);
  const [picked, setPicked] = useState({});
  const spot = POCUS_SPOTS.find((entry) => entry.id === spotId);
  const clip = spot && EDUS2_CLIPS.find((entry) => entry.id === (picked[spot.id] ?? spot.clips[0]));

  const goTo = (id) => {
    if (sceneRef.current && !failed) sceneRef.current.goTo(id);
    else setSpotId(id);
  };

  useEffect(() => {
    try {
      sceneRef.current = createPocusScene(stageRef.current, { onError: () => setFailed(true), onSpot: setSpotId });
    } catch {
      setFailed(true);
    }
    return () => sceneRef.current?.dispose();
  }, []);

  useEffect(() => sceneRef.current?.setGuide(guide), [guide]);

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
          {clip && <span className="hub-pocus-label">{clip.title}</span>}
        </div>
        <div className="hub-pocus-screen">
          {clip ? (
            <video key={clip.id} src={clip.src} poster={clip.poster} autoPlay loop muted playsInline controls aria-label={`Probe view, ${clip.title}`} />
          ) : (
            <p className="hub-pocus-screen-empty">NO SIGNAL — place the probe on a scan window</p>
          )}
        </div>
        <div className="hub-pocus-variants">
          {spot?.clips.length > 1 && spot.clips.map((id) => (
            <button key={id} type="button" className="hub-pocus-preset" aria-pressed={clip.id === id} onClick={() => setPicked({ ...picked, [spot.id]: id })}>
              {EDUS2_CLIPS.find((entry) => entry.id === id).title}
            </button>
          ))}
          <p className="hub-pocus-hint">{EDUS2_SOURCE.title} · {EDUS2_SOURCE.license} · educational use, not for diagnosis</p>
        </div>
      </div>
      <div className="hub-pocus-windows" role="group" aria-label="Jump to scan window">
        {POCUS_SPOTS.map((entry) => (
          <button key={entry.id} type="button" className="hub-pocus-preset" aria-pressed={spotId === entry.id} onClick={() => goTo(entry.id)}>{entry.label}</button>
        ))}
      </div>
    </section>
  );
}
