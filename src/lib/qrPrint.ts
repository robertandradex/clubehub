/**
 * qrPrint.ts
 * Generates a professional PDV (Point-of-Sale) print layout for QR Codes.
 * Produces two pages in the same document: A4 (full) and A5 (half, with cut guides).
 */

export interface QRPrintTarget {
  nome: string;
  device_id: string;
}

/**
 * Opens a print window with a professional A4 + A5 PDV layout.
 * @param svgEl   - The <svg> DOM element from react-qr-code
 * @param target  - Expositor name and device_id
 */
export function printQRCodePDV(svgEl: SVGElement, target: QRPrintTarget): void {
  // Serialize the SVG and strip fixed dimensions so CSS can control size
  const raw = new XMLSerializer().serializeToString(svgEl);
  // Replace width/height attrs with viewBox only — lets CSS scale freely
  const svgData = raw
    .replace(/width="\d+"/, 'width="100%"')
    .replace(/height="\d+"/, 'height="100%"');

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>QR Code PDV – ${target.nome}</title>
  <style>
    @page { margin: 0; size: A4 portrait; }

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
      background: #fff;
    }

    /* ── Shared gradient card ─────────────────────────── */
    .pdv-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      background: linear-gradient(145deg, #1e3a8a 0%, #3730a3 45%, #6d28d9 100%);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      color: #fff;
      text-align: center;
      padding: 40px 32px;
    }

    /* ── A4 – full page ───────────────────────────────── */
    .page-a4 {
      width: 100vw;
      height: 100vh;
      break-after: page;
    }

    .page-a4 .headline   { font-size: 5.5rem; font-weight: 900; letter-spacing: -3px; line-height: 1; }
    .page-a4 .subline    { font-size: 1.75rem; font-weight: 400; opacity: 0.88; margin-top: 10px; }
    .page-a4 .qr-wrap    { margin: 36px auto; background: #fff; border-radius: 20px; padding: 20px; width: 300px; height: 300px; }
    .page-a4 .qr-wrap svg{ display: block; width: 260px; height: 260px; }
    .page-a4 .machine    { font-size: 1.4rem; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; opacity: 0.9; margin-top: 4px; }
    .page-a4 .tagline    { font-size: 0.85rem; opacity: 0.6; margin-top: 8px; letter-spacing: 1px; }

    /* ── A5 – half page with cut guide ───────────────── */
    .page-a5 {
      width: calc(100vw - 32px);
      height: calc(50vh - 32px);
      margin: 16px;
      border: 3px dashed rgba(99, 102, 241, 0.6);
      border-radius: 16px;
      overflow: hidden;
    }

    .page-a5 .headline   { font-size: 3rem; font-weight: 900; letter-spacing: -2px; line-height: 1; }
    .page-a5 .subline    { font-size: 1rem; font-weight: 400; opacity: 0.88; margin-top: 6px; }
    .page-a5 .qr-wrap    { margin: 20px auto; background: #fff; border-radius: 14px; padding: 14px; width: 168px; height: 168px; }
    .page-a5 .qr-wrap svg{ display: block; width: 140px; height: 140px; }
    .page-a5 .machine    { font-size: 0.85rem; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; opacity: 0.9; margin-top: 4px; }
    .page-a5 .tagline    { font-size: 0.7rem; opacity: 0.55; margin-top: 6px; letter-spacing: 1px; }

    /* ── A5 label wrapper ─────────────────────────────── */
    .a5-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-top: 8px;
    }
    .cut-label {
      font-size: 0.65rem;
      color: #6366f1;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-bottom: 4px;
      opacity: 0.7;
    }

    /* Screen-only: hide from non-print */
    @media screen {
      body { background: #f1f5f9; display: flex; flex-direction: column; gap: 24px; padding: 24px; }
      .page-a4 { border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.25); max-height: 600px; }
    }
  </style>
</head>
<body>

  <!-- ── PAGE 1: A4 Full ─────────────────────────────── -->
  <div class="pdv-card page-a4">
    <p class="headline">COMPRE AQUI!</p>
    <p class="subline">📱 Escaneie para abrir a porta</p>
    <div class="qr-wrap">${svgData}</div>
    <p class="machine">${target.nome}</p>
    <p class="tagline">ID: ${target.device_id}</p>
  </div>

  <!-- ── PAGE 2: A5 Half (with cut guides) ──────────── -->
  <div class="a5-wrapper">
    <p class="cut-label">✂ linha de corte ✂</p>
    <div class="pdv-card page-a5">
      <p class="headline">COMPRE AQUI!</p>
      <p class="subline">📱 Escaneie para abrir a porta</p>
      <div class="qr-wrap">${svgData}</div>
      <p class="machine">${target.nome}</p>
      <p class="tagline">ID: ${target.device_id}</p>
    </div>
  </div>

  <script>
    window.onload = function () {
      window.print();
      // Close only after print dialog is dismissed
      window.addEventListener('afterprint', function () { window.close(); });
    };
  </script>
</body>
</html>`);

  printWindow.document.close();
}
