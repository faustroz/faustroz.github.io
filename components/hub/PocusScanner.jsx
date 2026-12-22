"use client";

import { useEffect, useRef, useState } from "react";
import { createPocusScene } from "@/lib/hub/pocus-scene.mjs";

export default function PocusScanner() {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [guide, setGuide] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      sceneRef.current = createPocusScene(stageRef.current, { onError: () => setFailed(true) });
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
          <span className="hub-pocus-label">ULTRASOUND</span>
        </div>
        <div className="hub-pocus-screen">
          <p className="hub-pocus-screen-empty">NO SIGNAL — place the probe on a scan window</p>
        </div>
      </div>
    </section>
  );
}
