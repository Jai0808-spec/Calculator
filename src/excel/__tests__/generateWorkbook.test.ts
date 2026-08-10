import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkedExampleConfig } from "../../engine/__tests__/fixtures";
import { simulate } from "../../engine/simulator";
import { generateWorkbook } from "../generateWorkbook";

describe("generateWorkbook", () => {
  it("produces a valid, loadable workbook with all expected sheets and live formulas", async () => {
    const config = buildWorkedExampleConfig();
    const result = simulate(config);

    const buffer = await generateWorkbook(result);
    expect(buffer.byteLength).toBeGreaterThan(0);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as ArrayBuffer);

    const sheetNames = wb.worksheets.map((s) => s.name);
    expect(sheetNames).toEqual(
      expect.arrayContaining([
        "Dashboard",
        "Assumptions",
        "Strategy Inputs",
        "Investment Schedule",
        "Transaction Ledger",
        "Daily Cash Flow",
        "Strategy-wise Returns",
        "Portfolio Returns",
        "CAGR Calculation",
        "IRR-XIRR Calculation",
      ]),
    );

    const dashboard = wb.getWorksheet("Dashboard")!;
    const labels = dashboard.getColumn(1).values as unknown[];
    const xirrRowIndex = labels.findIndex((v) => typeof v === "string" && v.includes("XIRR"));
    expect(xirrRowIndex).toBeGreaterThan(0);
    const xirrCell = dashboard.getCell(`B${xirrRowIndex}`);
    expect(String(xirrCell.formula ?? xirrCell.value)).toContain("XIRRValue");

    const ledgerSheet = wb.getWorksheet("Transaction Ledger")!;
    expect(ledgerSheet.rowCount).toBeGreaterThan(10);

    const irrSheet = wb.getWorksheet("IRR-XIRR Calculation")!;
    const xirrFormulaCell = irrSheet.getCell("D2");
    expect(String(xirrFormulaCell.formula)).toMatch(/^XIRR\(/);
  });
});
