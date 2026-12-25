import assert from "node:assert/strict";
import test from "node:test";
import { buildQuestionZip, exportOptions, selectForExport } from "../../lib/hub/question-export.mjs";

const questions = [
  { block: "Kardio", topic: "Anatomi", question_type: "mcq", image_path: "u1/a.png" },
  { block: "Kardio", topic: "Aritmia", question_type: "essay", image_path: "u1/a.png" },
  { block: "Respi", topic: "Asma", image_path: "u2/a.png" },
  { block: "", topic: "" },
];

test("selection: null keeps all, arrays filter, several values allowed", () => {
  assert.equal(selectForExport(questions, {}).length, 4);
  assert.equal(selectForExport(questions, { block: ["Kardio", "Respi"] }).length, 3);
  assert.equal(selectForExport(questions, { question_type: ["mcq"] }).length, 3);
  assert.equal(selectForExport(questions, { block: [] }).length, 0);
  assert.deepEqual(exportOptions(questions, { block: ["Respi"] }).topic, ["Asma"]);
});

test("zip holds the CSV plus each image once, with unique bare names", async () => {
  const loaded = [];
  const zip = await buildQuestionZip(questions, async (path) => { loaded.push(path); return new Uint8Array([1]); });
  const text = new TextDecoder().decode(zip);
  assert.deepEqual(loaded, ["u1/a.png", "u2/a.png"]);
  for (const part of ["questions.csv", "images/a.png", "images/2-a.png", '"2-a.png"']) assert.ok(text.includes(part), part);
  assert.ok(!text.includes("u1/a.png"));
});

test("a failed image download fails the export", async () => {
  await assert.rejects(buildQuestionZip(questions, async () => { throw new Error("offline"); }), /offline/);
});
