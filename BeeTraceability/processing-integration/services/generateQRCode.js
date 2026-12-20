import QRCode from "qrcode";
export async function generateQRCode(id) {
  const url = new URL(
    "/customer/traceability.html",
    process.env.PUBLIC_URL || "http://127.0.0.1:4102"
  );
  url.searchParams.set("product", id);
  return QRCode.toBuffer(url.href, { width: 320, margin: 2 });
}
