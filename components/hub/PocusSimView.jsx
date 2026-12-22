"use client";

import { useEffect, useRef, useState } from "react";
import { drawSector, loadVolume, probePose, scanPolar } from "@/lib/hub/pocus-sim.mjs";

const WIDTH = 560;
const HEIGHT = 400;

export default function PocusSimView({ point, rotate, tilt, depth, gain }) {
  const canvasRef = useRef(null);
  const [volume, setVolume] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pose, setPose] = useState(null);

  useEffect(() => {
    let live = true;
    loadVolume().then((loaded) => live && setVolume(loaded), () => live && setFailed(true));
    return () => { live = false; };
  }, []);

  useEffect(() => setPose(volume && point ? probePose(volume, point) : null), [volume, point]);

  useEffect(() => {
    if (!pose) return undefined;
    // One render per frame, so dragging never queues up stale images.
    const frame = requestAnimationFrame(() => {
      const context = canvasRef.current?.getContext("2d");
      if (!context) return;
      const image = context.createImageData(WIDTH, HEIGHT);
      const angles = { rotate: (rotate * Math.PI) / 180, tilt: (tilt * Math.PI) / 180 };
      drawSector(scanPolar(volume, pose, { ...angles, depth: depth * 10, gain: gain / 100 }), image.data, WIDTH, HEIGHT, depth * 10);
      context.putImageData(image, 0, 0);
      context.fillStyle = "#4ade80";
      context.fillRect(12, 12, 10, 10); // orientation marker, screen left
      context.fillStyle = "#a1a1aa";
      context.font = "14px monospace";
      context.fillText(`${depth} cm`, WIDTH - 56, HEIGHT - 12);
    });
    return () => cancelAnimationFrame(frame);
  }, [volume, pose, rotate, tilt, depth, gain]);

  const message = failed ? "Simulation data could not be loaded" : !volume ? "Loading anatomy…" : !point ? "Place the probe on the abdomen" : !pose ? "Outside the simulated area (abdomen only)" : null;

  return (
    <>
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} hidden={Boolean(message)} role="img" aria-label="Simulated ultrasound image" />
      {message && <p className="hub-pocus-screen-empty">{message}</p>}
    </>
  );
}
