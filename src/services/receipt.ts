import { displayOrderNumber } from "./orderNumber";
// ASCII PDF keeps byte offsets identical to JS string lengths.
export function receipt(o: {
  id: string;
  orderNumber?: unknown;
  orderNo?: unknown;
  orderCode?: unknown;
  orderId?: unknown;
  total: number;
  status: string;
  items?: Record<string, unknown>[];
}) {
  const lines = [
    "G BOSS   /   ORDER RECEIPT",
    "Order " + displayOrderNumber(o),
    "Status: " + o.status,
    "",
    ...(o.items ?? []).flatMap((p) => [
      String(p.name || p.productName || p.id).slice(0, 72),
      "Size " +
        p.size +
        "    Qty " +
        p.quantity +
        "    Unit INR " +
        (p.price ?? "-"),
    ]),
    "",
    "Order total INR " + o.total,
    "Order summary only. Not a tax invoice or proof of payment.",
  ];
  const pages = Math.ceil(lines.length / 36);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count " +
      pages +
      " /Kids [" +
      Array.from({ length: pages }, (_, i) => 4 + i * 2 + " 0 R").join(" ") +
      "] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (let i = 0; i < pages; i++) {
    const stream =
      "BT /F1 12 Tf 42 792 Td 20 TL\n" +
      lines
        .slice(i * 36, i * 36 + 36)
        .map(
          (l) =>
            "(" +
            l.replace(/[^ -~]/g, "?").replace(/[()\\]/g, "\\$&") +
            ") Tj T*",
        )
        .join("\n") +
      "\nET\n";
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        (5 + i * 2) +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
    );
  }
  let pdf = "%PDF-1.4\n",
    xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  objects.forEach((v, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + v + "\nendobj\n";
  });
  return (
    pdf +
    xref +
    "trailer\n<< /Size " +
    (objects.length + 1) +
    " /Root 1 0 R >>\nstartxref\n" +
    pdf.length +
    "\n%%EOF\n"
  );
}
