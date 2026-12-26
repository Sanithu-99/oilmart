import { describe, expect, it } from "vitest";
import { detailRows, humanize } from "@/lib/admin/labels";

describe("admin labels", () => {
  it("turns stored codes into plain words", () => {
    expect(humanize("PENDING_APPROVAL")).toBe("Pending approval");
    expect(humanize("preferredBrand")).toBe("Preferred brand");
  });
  it("lists stored details and skips empty ones", () => {
    expect(detailRows({ packSize: "4 L", brand: "", urgent: true, note: null })).toEqual([["Pack size", "4 L"], ["Urgent", "Yes"]]);
    expect(detailRows(null)).toEqual([]);
  });
});
