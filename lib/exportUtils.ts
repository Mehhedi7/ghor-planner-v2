import { jsPDF } from "jspdf";
import { DesignData, DesignRecord } from "./types";
import { formatFeetInches } from "./units";

export function exportJsonDesign(design: DesignRecord, data: DesignData) {
  const blob = new Blob(
    [JSON.stringify({ ...design, data }, null, 2)],
    { type: "application/json" }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${design.name.replace(/[^a-z0-9-_]+/gi, "_") || "ghor-plan-v2"}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPng3D(canvasId = "ghor-3d-canvas", fileName = "ghor-3d-v2") {
  const container = document.getElementById(canvasId);
  const canvas =
    container instanceof HTMLCanvasElement
      ? container
      : container?.querySelector("canvas");
  if (!canvas) return false;

  const dataUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${fileName.replace(/[^a-z0-9-_]+/gi, "_")}.png`;
  a.click();
  return true;
}

export function exportPdfPlans(design: DesignRecord, data: DesignData) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const plotW = Number(design.plotWidth) || 30;
  const plotL = Number(design.plotLength) || 40;

  data.floors.forEach((floor, idx) => {
    if (idx > 0) doc.addPage();

    doc.setFontSize(14);
    doc.text(`${design.name} — ${floor.name}`, 14, 14);
    doc.setFontSize(9);
    doc.text(
      `Plot: ${plotW}' x ${plotL}' (${Math.round(plotW * plotL)} sq ft) | Floor Height: ${design.floorHeight}' | Wall: ${design.wallThickness}"`,
      14,
      20
    );

    const drawAreaW = pageW - 28;
    const drawAreaH = pageH - 42;
    const scale = Math.min(drawAreaW / plotW, drawAreaH / plotL);
    const ox = (pageW - plotW * scale) / 2;
    const oy = 26 + (drawAreaH - plotL * scale) / 2;

    doc.setDrawColor(140);
    doc.rect(ox, oy, plotW * scale, plotL * scale);

    doc.setDrawColor(10);
    floor.rooms.forEach((r) => {
      const rx = ox + r.x * scale;
      const ry = oy + r.y * scale;
      const rw = r.width * scale;
      const rl = r.length * scale;
      doc.rect(rx, ry, rw, rl);
      doc.setFontSize(8);
      doc.text(r.name, rx + rw / 2, ry + rl / 2 - 1, { align: "center" });
      doc.setFontSize(7);
      doc.text(
        `${formatFeetInches(r.width)} x ${formatFeetInches(r.length)}`,
        rx + rw / 2,
        ry + rl / 2 + 3,
        { align: "center" }
      );
    });

    doc.setFontSize(7);
    doc.setTextColor(110);
    doc.text(
      "This is a planning aid and not a legal or structural drawing. Consult a licensed architect and engineer.",
      14,
      pageH - 7
    );
    doc.setTextColor(0);
  });

  doc.save(`${design.name.replace(/[^a-z0-9-_]+/gi, "_") || "ghor-plan-v2"}.pdf`);
}
