import { useState } from "react";
import { generateWorkbook } from "../excel/generateWorkbook";
import type { SimulationResult } from "../engine/types";

interface ExportExcelButtonProps {
  result: SimulationResult;
}

export function ExportExcelButton({ result }: ExportExcelButtonProps) {
  const [status, setStatus] = useState<"idle" | "generating" | "error">("idle");

  const handleExport = async () => {
    setStatus("generating");
    try {
      const buffer = await generateWorkbook(result);
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `investment-return-model-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus("idle");
    } catch (err) {
      console.error("Excel export failed", err);
      setStatus("error");
    }
  };

  return (
    <button type="button" className="export-btn" onClick={handleExport} disabled={status === "generating"}>
      {status === "generating" ? "Generating workbook…" : status === "error" ? "Export failed — retry" : "Export to Excel"}
    </button>
  );
}
