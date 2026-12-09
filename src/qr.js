import qrcode from 'qrcode-generator';

// Draws the smallest QR code that holds `prefix + payload`: lowest error correction, the version
// picked automatically, and the payload stored in alphanumeric mode. Returns modules per side.
export function drawQr(canvas, prefix, payload, px = 8) {
  const qr = qrcode(0, 'L');
  qr.addData(prefix, 'Byte');
  if (payload) qr.addData(payload, 'Alphanumeric');
  qr.make();
  const n = qr.getModuleCount(), quiet = 4;
  canvas.width = canvas.height = (n + quiet * 2) * px;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * px, (r + quiet) * px, px, px);
  return n;
}
