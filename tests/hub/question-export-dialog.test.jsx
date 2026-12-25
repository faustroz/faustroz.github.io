import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import QuestionExportDialog from "@/components/hub/QuestionExportDialog";

vi.mock("@/lib/supabase/client", () => ({ requireSupabase: vi.fn() }));

describe("QuestionExportDialog", () => {
  it("counts the chosen questions and blocks an empty export", () => {
    render(<QuestionExportDialog questions={[{ block: "Kardio" }, { block: "Respi" }]} onClose={() => {}} />);
    const block = within(screen.getByRole("group", { name: "Block" }));
    expect(screen.getByText("2 soal · 0 gambar")).toBeTruthy();
    fireEvent.click(block.getByLabelText("Respi"));
    expect(screen.getByText("1 soal · 0 gambar")).toBeTruthy();
    fireEvent.click(block.getByLabelText("Semua"));
    fireEvent.click(block.getByLabelText("Semua"));
    expect(screen.getByRole("button", { name: /download csv/i }).disabled).toBe(true);
  });
});
