// QR codes drawn synchronously into the main canvas. No image decoding or temporary canvas.
import QRCode from "qrcode";

export type QrCodeData = ReturnType<typeof QRCode.create>;

export function createQr(value: string): QrCodeData | null {
  try {
    return QRCode.create(value, { errorCorrectionLevel: "M" });
  } catch {
    return null;
  }
}

export function drawQr(ctx: CanvasRenderingContext2D, qr: QrCodeData | null, x: number, y: number, size: number) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, size, size);
  if (!qr) {
    ctx.fillStyle = "#5a4a6e";
    ctx.font = "24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QR indisponível", x + size / 2, y + size / 2);
    ctx.restore();
    return;
  }
  const quiet = 4;
  const count = qr.modules.size + quiet * 2;
  const cell = size / count;
  ctx.fillStyle = "#12051f";
  for (let row = 0; row < qr.modules.size; row++) {
    for (let col = 0; col < qr.modules.size; col++) {
      if (!qr.modules.get(row, col)) continue;
      // Integer boundaries avoid hairline gaps on low-resolution TV scalers.
      const px = Math.floor(x + (col + quiet) * cell);
      const py = Math.floor(y + (row + quiet) * cell);
      const right = Math.ceil(x + (col + quiet + 1) * cell);
      const bottom = Math.ceil(y + (row + quiet + 1) * cell);
      ctx.fillRect(px, py, right - px, bottom - py);
    }
  }
  ctx.restore();
}
