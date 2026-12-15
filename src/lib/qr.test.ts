import assert from "node:assert/strict";
import { test } from "node:test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import QRCode from "qrcode";
import { ENQUIRY_QR_OPTIONS } from "./qr.ts";

test("the enquiry QR is ink on white and still decodes to the form URL", async () => {
  const url = "https://sos.leptron.in/e/leptron-shutters";
  const dataUrl = await QRCode.toDataURL(url, { ...ENQUIRY_QR_OPTIONS, color: { ...ENQUIRY_QR_OPTIONS.color } });
  const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
  const colours = new Set<string>();
  for (let i = 0; i < png.data.length; i += 4) colours.add(`${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`);
  assert.deepEqual([...colours].sort(), ["255,255,255", "27,23,19"], "only white and ink (#1B1713)");
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.equal(decoded?.data, url);
});
