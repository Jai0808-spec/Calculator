import ExcelJS from "exceljs";
import type { LedgerEntry, SimulationResult, StrategyConfig } from "../engine/types";

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
const HEADER_FONT: Partial<ExcelJS.Font> = { color: { argb: "FFFFFFFF" }, bold: true };

function styleHeaderRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
  });
}

function strategyNameById(strategies: StrategyConfig[]): (id: string | null) => string {
  const map = new Map(strategies.map((s) => [s.id, s.name]));
  return (id) => (id ? (map.get(id) ?? id) : "Client Level");
}

/** Registers a workbook-level defined name pointing at a single cell, so
 * downstream sheets can reference it by name instead of a brittle row/col guess. */
function defineName(wb: ExcelJS.Workbook, sheetName: string, cellRef: string, name: string) {
  const quoted = /\s/.test(sheetName) ? `'${sheetName}'` : sheetName;
  wb.definedNames.add(`${quoted}!$${cellRef.replace("$", "").replace(/([A-Z]+)(\d+)/, "$1$$$2")}`, name);
}

function buildAssumptionsSheet(wb: ExcelJS.Workbook, result: SimulationResult) {
  const ws = wb.addWorksheet("Assumptions");
  ws.columns = [{ width: 30 }, { width: 24 }];
  ws.addRow(["Portfolio Assumptions", ""]).font = { bold: true, size: 13 };
  ws.addRow([]);

  const capitalRow = ws.addRow(["Initial Capital", result.config.initialCapital]);
  capitalRow.getCell(2).numFmt = "#,##0.00";
  const startRow = ws.addRow(["Start Date", result.config.startDate]);
  startRow.getCell(2).numFmt = "dd-mmm-yyyy";
  const endRow = ws.addRow(["End Date", result.config.endDate]);
  endRow.getCell(2).numFmt = "dd-mmm-yyyy";
  const cycleLenRow = ws.addRow(["Cycle Length (days)", result.config.cycle.cycleLengthDays]);
  const activeDaysRow = ws.addRow(["Active Days per Cycle", result.config.cycle.activeDaysPerCycle]);
  const idleRow = ws.addRow(["Idle-day Return %", result.config.cycle.idleReturnPct]);
  idleRow.getCell(2).numFmt = "0.00%";
  const cyclesPerYearRow = ws.addRow(["Cycles Per Year", result.config.cycle.cyclesPerYear]);

  defineName(wb, "Assumptions", `B${capitalRow.number}`, "InitialCapital");
  defineName(wb, "Assumptions", `B${startRow.number}`, "PortfolioStartDate");
  defineName(wb, "Assumptions", `B${endRow.number}`, "PortfolioEndDate");
  void cycleLenRow;
  void activeDaysRow;
  void cyclesPerYearRow;
}

function buildStrategyInputsSheet(wb: ExcelJS.Workbook, strategies: StrategyConfig[]) {
  const ws = wb.addWorksheet("Strategy Inputs");
  ws.columns = [
    { width: 26 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  ws.addTable({
    name: "StrategyInputs",
    ref: "A1",
    headerRow: true,
    style: { theme: "TableStyleMedium2", showRowStripes: true },
    columns: [
      { name: "Strategy" },
      { name: "Annual Return %" },
      { name: "Daily Rate Method" },
      { name: "Accrual Method" },
      { name: "Asset Class" },
      { name: "Investment Days" },
      { name: "Fee %" },
      { name: "Tax %" },
    ],
    rows: strategies.map((s) => [
      s.name,
      s.annualReturnPct,
      s.dailyRateMethod,
      s.accrualMethod,
      s.assetClass,
      s.investmentDays,
      s.feePct ?? 0,
      s.taxPct ?? 0,
    ]),
  });

  strategies.forEach((_s, i) => {
    const r = i + 2;
    ws.getCell(`B${r}`).numFmt = "0.00%";
    ws.getCell(`G${r}`).numFmt = "0.00%";
    ws.getCell(`H${r}`).numFmt = "0.00%";
    ws.getCell(`C${r}`).dataValidation = { type: "list", formulae: ['"simple,compounded"'] };
    ws.getCell(`D${r}`).dataValidation = { type: "list", formulae: ['"simple,compound"'] };
    ws.getCell(`E${r}`).dataValidation = { type: "list", formulae: ['"liquid,equity,bonds,pms,aif,selfCompound"'] };
  });
}

function buildInvestmentScheduleSheet(wb: ExcelJS.Workbook, config: SimulationResult["config"]) {
  const ws = wb.addWorksheet("Investment Schedule");
  const headerRow = ws.addRow(["Order", "Strategy", "Role", "Nominal Duration (days)", "Notes"]);
  styleHeaderRow(headerRow);
  ws.columns = [{ width: 8 }, { width: 26 }, { width: 22 }, { width: 20 }, { width: 60 }];

  const strategyById = new Map(config.strategies.map((s) => [s.id, s]));
  const principal = strategyById.get(config.reinvestment.principalStrategyId);
  if (principal) {
    ws.addRow([
      0,
      principal.name,
      "Base / Principal Anchor",
      principal.investmentDays,
      `Recurring cycle: ${config.cycle.activeDaysPerCycle} active day(s) of a ${config.cycle.cycleLengthDays}-day cycle; principal never leaves this strategy, only that cycle's profit moves on.`,
    ]);
  }
  const allocations = config.reinvestment.growthAllocations ?? [];
  if (allocations.length === 0) {
    ws.addRow([1, "(none)", "No reinvestment", "-", "Each cycle's profit is paid straight out to the client instead."]);
  }
  allocations.forEach((alloc, i) => {
    const dest = strategyById.get(alloc.strategyId);
    if (!dest) return;
    ws.addRow([
      i + 1,
      dest.name,
      "Growth Destination",
      `${(alloc.splitPct * 100).toFixed(0)}% of every cycle's profit`,
      "This share of every cycle's profit tranche is swept directly here (no intermediate legs) and held, simple interest, from the day it's generated through to the horizon's end date.",
    ]);
  });
}

function buildTransactionLedgerSheet(
  wb: ExcelJS.Workbook,
  ledger: LedgerEntry[],
  strategies: StrategyConfig[],
): LedgerEntry[] {
  const ws = wb.addWorksheet("Transaction Ledger");
  const nameOf = strategyNameById(strategies);
  const sorted = [...ledger].sort((a, b) => a.date.getTime() - b.date.getTime());

  ws.columns = [
    { width: 14 },
    { width: 50 },
    { width: 22 },
    { width: 12 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 12 },
    { width: 12 },
    { width: 16 },
  ];

  ws.addTable({
    name: "TransactionLedger",
    ref: "A1",
    headerRow: true,
    style: { theme: "TableStyleMedium9", showRowStripes: true },
    columns: [
      { name: "Date" },
      { name: "Description" },
      { name: "Strategy" },
      { name: "Tag" },
      { name: "Investment" },
      { name: "Withdrawal" },
      { name: "Profit" },
      { name: "Fee" },
      { name: "Tax" },
      { name: "Net Cash Flow" },
    ],
    rows: sorted.map((e) => [
      e.date,
      e.description,
      nameOf(e.strategyId),
      e.tag,
      e.investment ?? 0,
      e.withdrawal ?? 0,
      e.profit ?? 0,
      e.fee ?? 0,
      e.tax ?? 0,
      e.cashFlow ?? e.netCashFlow,
    ]),
  });

  for (let r = 2; r <= sorted.length + 1; r++) {
    ws.getCell(`A${r}`).numFmt = "dd-mmm-yyyy";
    ["E", "F", "G", "H", "I", "J"].forEach((col) => {
      ws.getCell(`${col}${r}`).numFmt = "#,##0.00";
    });
  }

  return sorted;
}

function buildDailyCashFlowSheet(wb: ExcelJS.Workbook, sortedLedger: LedgerEntry[]) {
  const ws = wb.addWorksheet("Daily Cash Flow");
  const headerRow = ws.addRow(["Date", "Net Cash Flow (SUMIFS)", "Cumulative Portfolio Value"]);
  styleHeaderRow(headerRow);
  ws.columns = [{ width: 16 }, { width: 24 }, { width: 26 }];

  const uniqueDates = [...new Set(sortedLedger.map((e) => e.date.getTime()))].sort((a, b) => a - b);

  uniqueDates.forEach((t, i) => {
    const r = i + 2;
    const row = ws.addRow([
      new Date(t),
      { formula: `SUMIFS(TransactionLedger[Net Cash Flow],TransactionLedger[Date],A${r})` },
      i === 0
        ? { formula: `B${r}` }
        : { formula: `C${r - 1}+B${r}` },
    ]);
    row.getCell(1).numFmt = "dd-mmm-yyyy";
    row.getCell(2).numFmt = "#,##0.00";
    row.getCell(3).numFmt = "#,##0.00";
  });

  ws.getCell("E1").value =
    "Net Cash Flow here sums ALL ledger entries per date (internal + external) — it is a full activity trace, not the client-level XIRR series. See 'IRR-XIRR Calculation' for the external-only series used in XIRR.";
  ws.getCell("E1").alignment = { wrapText: true };
  ws.getColumn(5).width = 60;
}

function buildStrategyWiseReturnsSheet(wb: ExcelJS.Workbook, strategies: StrategyConfig[]) {
  const ws = wb.addWorksheet("Strategy-wise Returns");
  const headerRow = ws.addRow([
    "Strategy",
    "Capital Deployed",
    "Profit",
    "Return on Deployed Capital",
    "Contribution to Total Profit",
  ]);
  styleHeaderRow(headerRow);
  ws.columns = [{ width: 26 }, { width: 20 }, { width: 20 }, { width: 22 }, { width: 22 }];

  strategies.forEach((s, i) => {
    const r = i + 2;
    const row = ws.addRow([
      s.name,
      { formula: `SUMIFS(TransactionLedger[Investment],TransactionLedger[Strategy],A${r})` },
      { formula: `SUMIFS(TransactionLedger[Profit],TransactionLedger[Strategy],A${r})` },
      { formula: `IF(B${r}=0,"",C${r}/B${r})` },
      { formula: `IF(TotalProfitGenerated=0,"",C${r}/TotalProfitGenerated)` },
    ]);
    row.getCell(2).numFmt = "#,##0.00";
    row.getCell(3).numFmt = "#,##0.00";
    row.getCell(4).numFmt = "0.00%";
    row.getCell(5).numFmt = "0.00%";
  });
}

function buildPortfolioReturnsSheet(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet("Portfolio Returns");
  ws.columns = [{ width: 30 }, { width: 22 }];
  ws.addRow(["Portfolio Returns", ""]).font = { bold: true, size: 13 };
  ws.addRow([]);

  const totalCapitalRow = ws.addRow(["Total Capital Invested", { formula: "InitialCapital" }]);
  totalCapitalRow.getCell(2).numFmt = "#,##0.00";

  const finalValueRow = ws.addRow([
    "Final Portfolio Value",
    { formula: 'SUMIFS(TransactionLedger[Net Cash Flow],TransactionLedger[Tag],"external",TransactionLedger[Net Cash Flow],">0")' },
  ]);
  finalValueRow.getCell(2).numFmt = "#,##0.00";

  const profitRow = ws.addRow(["Total Profit Generated", { formula: `B${finalValueRow.number}-B${totalCapitalRow.number}` }]);
  profitRow.getCell(2).numFmt = "#,##0.00";

  const absReturnRow = ws.addRow(["Absolute Return %", { formula: `IF(B${totalCapitalRow.number}=0,"",B${profitRow.number}/B${totalCapitalRow.number})` }]);
  absReturnRow.getCell(2).numFmt = "0.00%";

  defineName(wb, "Portfolio Returns", `B${totalCapitalRow.number}`, "TotalCapitalInvested");
  defineName(wb, "Portfolio Returns", `B${finalValueRow.number}`, "FinalPortfolioValue");
  defineName(wb, "Portfolio Returns", `B${profitRow.number}`, "TotalProfitGenerated");
}

function buildCagrSheet(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet("CAGR Calculation");
  ws.columns = [{ width: 30 }, { width: 22 }];
  ws.addRow(["CAGR Calculation", ""]).font = { bold: true, size: 13 };
  ws.addRow([]);
  const initialRow = ws.addRow(["Initial Value", { formula: "TotalCapitalInvested" }]);
  initialRow.getCell(2).numFmt = "#,##0.00";
  const finalRow = ws.addRow(["Final Value", { formula: "FinalPortfolioValue" }]);
  finalRow.getCell(2).numFmt = "#,##0.00";
  const daysRow = ws.addRow(["Days", { formula: "PortfolioEndDate-PortfolioStartDate" }]);
  const cagrRow = ws.addRow([
    "CAGR",
    { formula: `(B${finalRow.number}/B${initialRow.number})^(365/B${daysRow.number})-1` },
  ]);
  cagrRow.getCell(2).numFmt = "0.00%";
  ws.addRow([]);
  ws.addRow([
    "CAGR = (Final Value / Initial Value)^(365/Days) - 1. Only valid with a single initial outlay and single final value — no interim cash flows. Equals XIRR exactly when that holds.",
  ]).getCell(1).alignment = { wrapText: true };
  ws.getRow(ws.rowCount).height = 40;

  defineName(wb, "CAGR Calculation", `B${cagrRow.number}`, "CAGRValue");
}

function buildIrrXirrSheet(wb: ExcelJS.Workbook, sortedLedger: LedgerEntry[]) {
  const ws = wb.addWorksheet("IRR-XIRR Calculation");
  ws.columns = [{ width: 20 }, { width: 20 }, { width: 6 }, { width: 45 }];

  const headerRow = ws.addRow(["External Date", "External Cash Flow"]);
  styleHeaderRow(headerRow);

  const externalRows: number[] = [];
  sortedLedger.forEach((e, i) => {
    if (e.tag !== "external") return;
    const ledgerRow = i + 2; // Transaction Ledger sheet row for this entry
    const r = externalRows.length + 2;
    ws.getCell(`A${r}`).value = { formula: `'Transaction Ledger'!A${ledgerRow}` } as ExcelJS.CellFormulaValue;
    ws.getCell(`A${r}`).numFmt = "dd-mmm-yyyy";
    ws.getCell(`B${r}`).value = { formula: `'Transaction Ledger'!J${ledgerRow}` } as ExcelJS.CellFormulaValue;
    ws.getCell(`B${r}`).numFmt = "#,##0.00";
    externalRows.push(r);
  });

  const lastRow = externalRows[externalRows.length - 1] ?? 2;

  ws.getCell("D1").value = "XIRR (client-level, external cash flows only)";
  ws.getCell("D1").font = { bold: true };
  const xirrRow = ws.getCell("D2");
  xirrRow.value = { formula: `XIRR(B2:B${lastRow},A2:A${lastRow})` } as ExcelJS.CellFormulaValue;
  xirrRow.numFmt = "0.00%";

  ws.getCell("D4").value =
    "This list is built by direct reference to each 'external'-tagged row in the Transaction Ledger — internal strategy-to-strategy transfers are excluded by construction, which is what keeps XIRR from being inflated by internal transfers. If you retag a row's Tag column, update this list's row references to match.";
  ws.getCell("D4").alignment = { wrapText: true };
  ws.getRow(4).height = 60;

  ws.getCell("D7").value =
    "IRR: a regular-period IRR (Excel IRR()) is not meaningful here because real cash flow dates are irregular (5/10/30/90-day legs) — bucketing them into fixed periods introduces approximation error. XIRR above is the methodologically correct, and the one that should be shown to the client as the true annualised return.";
  ws.getCell("D7").alignment = { wrapText: true };
  ws.getRow(7).height = 60;

  defineName(wb, "IRR-XIRR Calculation", "D2", "XIRRValue");
}

function buildDashboardSheet(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet("Dashboard", { properties: { tabColor: { argb: "FF1D4ED8" } } });
  ws.columns = [{ width: 32 }, { width: 22 }];
  ws.addRow(["Multi-Strategy Investment Return Calculator", ""]).font = { bold: true, size: 15 };
  ws.addRow([]);

  const rows: [string, ExcelJS.CellValue, string][] = [
    ["Initial Capital", { formula: "InitialCapital" }, "#,##0.00"],
    ["Total Capital Invested", { formula: "TotalCapitalInvested" }, "#,##0.00"],
    ["Final Portfolio Value", { formula: "FinalPortfolioValue" }, "#,##0.00"],
    ["Total Profit Generated", { formula: "TotalProfitGenerated" }, "#,##0.00"],
    ["Absolute Return %", { formula: "IF(TotalCapitalInvested=0,\"\",TotalProfitGenerated/TotalCapitalInvested)" }, "0.00%"],
    ["CAGR", { formula: "CAGRValue" }, "0.00%"],
    ["XIRR (client's true annualised return)", { formula: "XIRRValue" }, "0.00%"],
  ];
  rows.forEach(([label, value, fmt]) => {
    const row = ws.addRow([label, value]);
    row.getCell(2).numFmt = fmt;
    row.getCell(1).font = { bold: true };
    row.getCell(2).font = { size: 13 };
  });

  ws.addRow([]);
  ws.addRow([
    "CAGR assumes a single initial outlay and final value with no interim cash flows. XIRR is the correct metric for irregular dated external cash flows and is what should be shown to the client. Internal strategy-to-strategy transfers are excluded from both by construction.",
  ]).getCell(1).alignment = { wrapText: true };
  ws.getRow(ws.rowCount).height = 45;
}

export async function generateWorkbook(result: SimulationResult): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Multi-Strategy Investment Return Calculator";
  wb.created = new Date();

  buildAssumptionsSheet(wb, result);
  buildStrategyInputsSheet(wb, result.config.strategies);
  buildInvestmentScheduleSheet(wb, result.config);
  const sortedLedger = buildTransactionLedgerSheet(wb, result.ledger, result.config.strategies);
  buildDailyCashFlowSheet(wb, sortedLedger);
  buildStrategyWiseReturnsSheet(wb, result.config.strategies);
  buildPortfolioReturnsSheet(wb);
  buildCagrSheet(wb);
  buildIrrXirrSheet(wb, sortedLedger);
  buildDashboardSheet(wb);

  const buffer = await wb.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}
