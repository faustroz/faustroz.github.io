import { analyzeEcg } from "./ecg-analysis.mjs";

// Systematic reading in twelve items (FDJ through gelombang U). Each step has one right answer derived
// from the generated trace; the how-to and normal values live only in `hint`, shown on request.

const opt = (id, label) => ({ id, label });

export function axisClass(deg) {
  if (deg === null || deg === undefined) return "cant";
  if (deg >= -30 && deg <= 90) return "normal";
  if (deg < -30 && deg >= -90) return "lad";
  if (deg > 90 && deg <= 180) return "rad";
  return "extreme";
}

const detik = (ms) => (ms / 1000).toFixed(2).replace(".", ",");

export function buildSystematicSteps(gen, caseDef) {
  const p = gen.params;
  const { rate, axisDeg } = analyzeEcg(gen, caseDef);
  const vf = p.rhythm === "vf";
  const vt = !p.bbb && p.qrsWidth >= 120 && !vf;
  const noP = vf || p.rhythm === "afib" || p.pPresent === false;
  const qtc = p.qtc;

  const step = (id, title, prompt, hint, options, correct, explain) => ({
    id, title, prompt, hint, options: options.map(([value, label]) => opt(value, label)), correct, explain,
  });
  const CANT = ["cant", "Tidak bisa dinilai"];

  return [
    step("rate", "FDJ", "Bagaimana frekuensi denyut jantungnya?",
      "Normal 60–100x/menit. Hitung 300 ÷ jumlah kotak besar R–R, atau jumlah QRS dalam 10 detik × 6.",
      [["slow", "Bradikardia"], ["normal", "Normal"], ["fast", "Takikardia"], CANT],
      rate === null ? "cant" : rate < 60 ? "slow" : rate > 100 ? "fast" : "normal",
      rate === null ? "Tidak ada kompleks QRS yang bisa dihitung." : `FDJ ≈ ${rate}x/menit${p.rhythm === "chb" ? " (ventrikel, irama escape)" : ""}.`),
    step("rhythm", "IRAMA", "Apakah iramanya sinus?",
      "Sinus: tiap QRS didahului gelombang P yang sama, P tegak di II dan terbalik di aVR.",
      [["sinus", "Sinus"], ["nonsinus", "Bukan sinus"]],
      noP || p.rhythm === "chb" ? "nonsinus" : "sinus",
      noP ? "Tidak ada gelombang P sinus yang mendahului QRS." : p.rhythm === "chb" ? "P dan QRS berjalan sendiri-sendiri (disosiasi AV)." : "Gelombang P sinus mendahului QRS yang dikonduksikan."),
    step("p", "GELOMBANG P", "Bagaimana gelombang P-nya?",
      "Normal: tinggi < 2,5 mm dan lebar < 0,12 detik. Lihat di lead II dan V1.",
      [["normal", "Normal"], ["abnormal", "Tinggi / lebar"], ["absent", "Tidak tampak"]],
      noP ? "absent" : "normal",
      noP ? "Tidak ada gelombang P yang jelas." : `Lebar P ≈ ${detik(p.pWidth)} detik dengan tinggi di bawah 2,5 mm.`),
    step("pr", "INTERVAL PR", "Bagaimana interval PR-nya?",
      "Normal 0,12–0,20 detik (3–5 kotak kecil), diukur dari awal P sampai awal QRS.",
      [["short", "Memendek"], ["normal", "Normal"], ["long", "Memanjang"], ["varies", "Berubah / tidak bisa diukur"]],
      noP || p.rhythm === "chb" || p.avBlock === "mobitz1" ? "varies" : p.pr < 120 ? "short" : p.pr > 200 ? "long" : "normal",
      p.avBlock === "mobitz1" ? "PR makin panjang tiap denyut sampai satu P tidak dikonduksikan." : noP || p.rhythm === "chb" ? "Tidak ada hubungan P–QRS yang bisa diukur." : `PR ${detik(p.pr)} detik.`),
    step("q", "GELOMBANG Q", "Bagaimana gelombang Q-nya?",
      "Normal: lebar < 0,04 detik dan dalam < 25% tinggi R. Di V1–V3 seharusnya tidak ada Q.",
      [["normal", "Normal"], ["pathologic", "Patologis"], CANT],
      vf || vt ? "cant" : p.stemi?.territory === "anterior" ? "pathologic" : "normal",
      vf || vt ? "Gelombang Q tidak bisa dipisahkan dari kompleks ini." : p.stemi?.territory === "anterior" ? "Q dalam di V1–V3, melebihi 25% R." : "Tidak ada Q yang lebar atau dalam."),
    step("qrs", "INTERVAL QRS", "Bagaimana durasi QRS-nya?",
      "Normal < 0,10 detik (kurang dari 2,5 kotak kecil).",
      [["narrow", "Normal"], ["wide", "Melebar"], CANT],
      vf ? "cant" : p.qrsWidth >= 100 ? "wide" : "narrow",
      vf ? "Tidak ada QRS yang bisa diukur." : `QRS ${detik(p.qrsWidth)} detik.`),
    step("shape", "KONFIGURASI QRS", "Bagaimana bentuk kompleks QRS-nya?",
      "Normal: sempit dan tajam, R makin tinggi dari V1 ke V5. Cari rsR' (V1), R bertakik (I, V6), atau bentuk lebar monomorfik.",
      [["normal", "Normal"], ["abnormal", "Tidak normal"], CANT],
      vf ? "cant" : p.bbb || vt ? "abnormal" : "normal",
      vf ? "Aktivitas kacau tanpa bentuk QRS." : p.bbb === "RBBB" ? "Pola rsR' di V1: RBBB." : p.bbb === "LBBB" ? "R lebar bertakik di lead lateral: LBBB." : vt ? "Kompleks lebar monomorfik dari ventrikel." : "Bentuk QRS normal."),
    step("axis", "AXIS QRS", "Bagaimana axis QRS-nya?",
      "Normal −30° s/d +90°. Lihat defleksi neto di lead I dan aVF, lalu cek lead II bila aVF negatif.",
      [["normal", "Normal"], ["lad", "Deviasi ke kiri"], ["rad", "Deviasi ke kanan"], ["extreme", "Ekstrem"], CANT],
      axisClass(axisDeg),
      axisDeg === null ? "Tanpa QRS tidak ada axis." : `Axis ≈ ${axisDeg}°.`),
    step("st", "SEGMEN ST", "Bagaimana segmen ST-nya?",
      "Normal −0,5 s/d +2 mm dari garis isoelektrik (segmen antara T dan P berikutnya).",
      [["normal", "Normal"], ["elevation", "Elevasi"], ["depression", "Depresi"], CANT],
      vf || vt ? "cant" : p.stemi ? "elevation" : p.stDepression ? "depression" : "normal",
      vf || vt ? "ST tidak bisa dipisahkan dari QRS." : p.stemi ? "ST elevasi > 2 mm dengan depresi resiprokal di lead lain." : p.stDepression ? "ST depresi lebih dari 0,5 mm di II, aVF, V4–V6 dengan elevasi ringan di aVR." : "ST dalam batas normal."),
    step("qt", "INTERVAL QT", "Bagaimana interval QT-nya?",
      "Normal < 0,44 detik setelah dikoreksi: QTc = QT ÷ √(R–R dalam detik). Ukur dari awal QRS sampai akhir T.",
      [["normal", "Normal"], ["long", "Memanjang"], CANT],
      vf || vt ? "cant" : qtc >= 440 ? "long" : "normal",
      vf || vt ? "QT tidak bermakna untuk irama ini." : `QTc ≈ ${detik(qtc)} detik.`),
    step("t", "GELOMBANG T", "Bagaimana gelombang T-nya?",
      "Tegak atau terbalik tergantung lead: normalnya tegak di I, II, V3–V6, terbalik di aVR, boleh terbalik di V1.",
      [["normal", "Sesuai lead"], ["abnormal", "Tidak sesuai"], CANT],
      vf ? "cant" : vt || p.stemi || p.bbb === "LBBB" || p.uAmp ? "abnormal" : "normal",
      vf ? "Gelombang T tidak bisa dikenali." : p.stemi ? "T berubah mengikuti daerah iskemia." : p.uAmp ? "T mendatar di lead yang seharusnya tegak." : vt || p.bbb === "LBBB" ? "T berlawanan arah dengan QRS (diskordan)." : "T sesuai dengan lead-nya."),
    step("u", "GELOMBANG U", "Bagaimana gelombang U-nya?",
      "Normal: U lebih kecil dari T, sering tidak tampak. Cari setelah T, paling jelas di V2–V3.",
      [["normal", "Normal / tidak tampak"], ["prominent", "U lebih besar dari T"], CANT],
      vf ? "cant" : p.uAmp ? "prominent" : "normal",
      vf ? "Tidak bisa dinilai pada VF." : p.uAmp ? "Setelah T yang mendatar ada gelombang U yang lebih besar, paling jelas di V2–V3." : "Tidak ada gelombang U yang menonjol pada rekaman ini."),
  ];
}
