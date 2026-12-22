// Ultrasound-like images cut from a CT volume (built by scripts/pocus-volume.py).
// Volume axes: x = patient right, y = anterior, z = superior.
export const SOFT = 0, BONE = 1, GAS = 2, OUTSIDE = 3, FLUID = 4;
const VOXEL_MM = 3;
export const SECTOR_HALF_ANGLE = (35 * Math.PI) / 180;
export const PROBE_RADIUS_MM = 45;
export const LINES = 180;
export const SAMPLES = 300;

// shortcut: mannequin and CT are different bodies, matched on two heights (xiphoid, pubis) only.
const XIPHOID = { model: 3.4, ct: 100 };
const PUBIS = { model: 0.2, ct: 8 };

export function parseVolume(buffer) {
  const size = [...new Int32Array(buffer, 0, 3)];
  const count = size[0] * size[1] * size[2];
  if (buffer.byteLength !== 12 + count * 2) throw new Error("Bad CT volume");
  return { size, echo: new Uint8Array(buffer, 12, count), material: new Uint8Array(buffer, 12 + count, count) };
}

export async function loadVolume(url = "/pocus/sim/ct.bin.gz") {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`CT volume ${response.status}`);
  let buffer = await response.arrayBuffer();
  // Some servers already decode .gz; only inflate when the gzip magic is still there.
  if (new Uint16Array(buffer, 0, 1)[0] === 0x8b1f) {
    buffer = await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  return parseVolume(buffer);
}

function indexOf({ size: [nx, ny, nz] }, x, y, z) {
  const i = Math.round(x), j = Math.round(y), k = Math.round(z);
  return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : i + nx * (j + ny * k);
}

const materialAt = (volume, p) => {
  const index = indexOf(volume, p[0], p[1], p[2]);
  return index < 0 ? OUTSIDE : volume.material[index];
};

function echoAt({ size: [nx, ny, nz], echo }, x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return 0;
  const a = x - i, b = y - j, c = z - k, at = i + nx * (j + ny * k), slab = nx * ny;
  const row = (s) => echo[s] + (echo[s + 1] - echo[s]) * a;
  const face = (s) => row(s) + (row(s + nx) - row(s)) * b;
  return face(at) + (face(at + slab) - face(at)) * c;
}

/**
 * Skin entry point and inward beam for a probe position on the mannequin ({x,y,z}, decimetres).
 * Returns null above or below the scanned part of the body.
 */
export function probePose(volume, point) {
  const [nx, ny, nz] = volume.size;
  const t = (point.y - PUBIS.model) / (XIPHOID.model - PUBIS.model);
  const z = Math.round(PUBIS.ct + t * (XIPHOID.ct - PUBIS.ct));
  if (z < 0 || z > nz - 1) return null;
  let sumX = 0, sumY = 0, count = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (volume.material[i + nx * (j + ny * z)] !== OUTSIDE) { sumX += i; sumY += j; count++; }
    }
  }
  if (!count) return null;
  const angle = Math.atan2(point.x, point.z - 0.3); // model -x is the patient's right
  const out = [-Math.sin(angle), Math.cos(angle), 0];
  let skin = [sumX / count, sumY / count, z];
  for (let step = 0; step < nx + ny; step++) {
    const next = [skin[0] + out[0] * 0.5, skin[1] + out[1] * 0.5, z];
    if (materialAt(volume, next) === OUTSIDE) break;
    skin = next;
  }
  return { origin: skin, beam: [-out[0], -out[1], 0] };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, angle) => a.map((value, n) => value * Math.cos(angle) + b[n] * Math.sin(angle));

/** Image plane: `marker` is the screen-left direction. rotate 0 = marker to the head; 90° = to the patient's right. */
export function probeAxes(beam, rotate = 0, tilt = 0) {
  const head = [0, 0, 1];
  const marker = mix(head, cross(head, beam), rotate);
  return { marker, beam: mix(beam, cross(beam, marker), tilt) };
}

const noise = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Brightness per scan line and depth, LINES × SAMPLES, line 0 on the marker side. */
export function scanPolar(volume, pose, { rotate = 0, tilt = 0, depth = 150, gain = 1 } = {}) {
  const { marker, beam } = probeAxes(pose.beam, rotate, tilt);
  const polar = new Float32Array(LINES * SAMPLES);
  const step = depth / SAMPLES;
  for (let line = 0; line < LINES; line++) {
    const angle = SECTOR_HALF_ANGLE * (1 - (2 * line) / (LINES - 1));
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let through = 1, previous = null, shadowedBy = null, behind = 0;
    for (let s = 0; s < SAMPLES; s++) {
      const radius = PROBE_RADIUS_MM + s * step;
      // millimetres from the skin, along the beam and toward the marker
      const along = radius * cos - PROBE_RADIUS_MM, across = radius * sin;
      const p = [0, 1, 2].map((n) => pose.origin[n] + (beam[n] * (along + 4) + marker[n] * across) / VOXEL_MM);
      const material = materialAt(volume, p);
      const echo = echoAt(volume, p[0], p[1], p[2]);
      const grain = 0.5 + 1.0 * noise(Math.floor(p[0] * 2.5), Math.floor(p[1] * 2.5), Math.floor(p[2] * 2.5));
      let value;
      if (shadowedBy !== null) {
        behind += step;
        // Gas leaves a hazy, reverberating shadow; bone a clean dark one.
        value = shadowedBy === GAS ? 55 * Math.exp(-behind / 45) * grain * (0.8 + 0.2 * Math.cos(behind)) : 9 * grain;
      } else {
        const edge = previous === null ? 0 : Math.abs(echo - previous);
        value = (echo * grain + edge * 2.6) * through;
        if (material === BONE || material === GAS) {
          shadowedBy = material;
          value = 240;
        } else if (material !== FLUID) {
          through *= Math.exp(-step / 2500); // left over after time-gain compensation
        } else {
          through *= Math.exp(step / 300); // posterior enhancement behind fluid
        }
      }
      previous = echo;
      polar[line * SAMPLES + s] = Math.min(255, value * gain);
    }
  }
  return smear(polar);
}

// Real speckle is wider across the beam than along it, so blur neighbouring lines.
function smear(polar) {
  const soft = new Float32Array(polar.length);
  for (let at = 0; at < polar.length; at++) {
    const left = polar[at - SAMPLES] ?? polar[at], right = polar[at + SAMPLES] ?? polar[at];
    const far = (polar[at - 2 * SAMPLES] ?? left) + (polar[at + 2 * SAMPLES] ?? right);
    const near = polar[at - 1] ?? polar[at], next = polar[at + 1] ?? polar[at];
    const value = (polar[at] * 4 + (left + right) * 2 + far + near * 1.5 + next * 1.5) / 13;
    soft[at] = 255 * (value / 255) ** 1.35; // display curve: deeper blacks
  }
  return soft;
}

/** Paint a polar scan as a curvilinear sector into RGBA pixels. */
export function drawSector(polar, pixels, width, height, depth = 150) {
  const top = PROBE_RADIUS_MM * Math.cos(SECTOR_HALF_ANGLE);
  const far = PROBE_RADIUS_MM + depth;
  const scale = Math.min(width / (2 * far * Math.sin(SECTOR_HALF_ANGLE)), height / (far - top));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = (x - width / 2) / scale;
      const down = y / scale + top;
      const s = Math.floor(((Math.hypot(across, down) - PROBE_RADIUS_MM) / depth) * SAMPLES);
      const line = Math.round(((Math.atan2(across, down) / SECTOR_HALF_ANGLE + 1) / 2) * (LINES - 1));
      let value = 0;
      if (s >= 0 && s < SAMPLES && line >= 0 && line < LINES) {
        value = polar[line * SAMPLES + s];
      }
      const o = (y * width + x) * 4;
      pixels[o] = pixels[o + 1] = pixels[o + 2] = value;
      pixels[o + 3] = 255;
    }
  }
}
