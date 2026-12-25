import { createZip } from "./anki-export.mjs";
import { generateQuestionCsv } from "./question-bank.mjs";

export const EXPORT_FIELDS = Object.freeze([
  { key: "exam_type", label: "Exam Type" },
  { key: "block", label: "Block" },
  { key: "subject", label: "Subject" },
  { key: "topic", label: "Topic" },
  { key: "question_type", label: "Format" },
]);

const fieldValue = (question, key) => (key === "question_type" ? question.question_type || "mcq" : question[key] || "");

/** selection: { [field]: string[] | null }. null or missing means every value, blanks included. */
export function selectForExport(questions = [], selection = {}) {
  return questions.filter((question) => EXPORT_FIELDS.every(({ key }) => !selection[key] || selection[key].includes(fieldValue(question, key))));
}

/** Values offered per field. Topics narrow to the chosen exam types, blocks and subjects. */
export function exportOptions(questions = [], selection = {}) {
  return Object.fromEntries(EXPORT_FIELDS.map(({ key }) => {
    const pool = key === "topic" ? selectForExport(questions, { ...selection, topic: null, question_type: null }) : questions;
    const values = [...new Set(pool.map((question) => fieldValue(question, key)).filter(Boolean))];
    return [key, values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))];
  }));
}

/**
 * ZIP with questions.csv and images/. In the CSV, image_path becomes the bare file name,
 * so the CSV plus the picked images can be imported again as-is.
 * loadImage(path) resolves to the file bytes and must throw when it cannot.
 */
export async function buildQuestionZip(questions, loadImage) {
  const names = new Map();
  for (const { image_path: path } of questions) {
    if (!path || names.has(path)) continue;
    const base = path.split("/").pop();
    const taken = [...names.values()].includes(base);
    names.set(path, taken ? `${names.size + 1}-${base}` : base);
  }
  const rows = questions.map((question) => (question.image_path ? { ...question, image_path: names.get(question.image_path) } : question));
  const images = await Promise.all([...names].map(async ([path, name]) => ({ name: `images/${name}`, data: await loadImage(path) })));
  return createZip([{ name: "questions.csv", data: generateQuestionCsv(rows) }, ...images]);
}
