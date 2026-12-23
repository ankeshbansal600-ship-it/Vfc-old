import type { OrderRecord, StoreSettings } from "@/types/vfc";

export function buildInvoiceHtml(
  order: OrderRecord,
  settings?: Partial<StoreSettings> | null
): string {
  const bizName = settings?.businessName || "VFC – Vivek Food Centre";
  const tagline = settings?.tagline || "Fresh Food. Easy Ordering. Happy Moments.";
  const phone = settings?.contactPhone || "+91 98260 12345";
  const address =
    settings?.businessAddress || "Shop 4, Main Station Road, Vivek Food Centre";
  const dateStr = new Date(order.createdAt).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const rowsHtml = (order.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e7e5e4;">${idx + 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e7e5e4;">
          <strong>${escapeHtml(item.productName)}</strong>
          <span style="font-size:11px;color:${item.isVeg ? "#059669" : "#dc2626"};">[${
        item.isVeg ? "VEG" : "NON-VEG"
      }]</span>
          ${
            item.specialInstructions
              ? `<div style="font-size:11px;color:#78716c;margin-top:2px;">Note: ${escapeHtml(
                  item.specialInstructions
                )}</div>`
              : ""
          }
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e7e5e4;text-align:center;">${
          item.quantity
        }</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e7e5e4;text-align:right;">₹${item.unitPrice.toFixed(
          2
        )}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e7e5e4;text-align:right;font-weight:600;">₹${item.lineTotal.toFixed(
          2
        )}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.orderNumber)} - ${escapeHtml(bizName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1c1917; margin: 0; padding: 24px; background: #fafaf9; }
    .card { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #e7e5e4; border-radius: 16px; padding: 28px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f97316; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; color: #ea580c; }
    .tagline { font-size: 12px; color: #57534e; margin-top: 2px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 16px; }
    th { background: #fff7ed; color: #9a3412; text-align: left; padding: 10px 8px; border-bottom: 2px solid #fed7aa; }
    .totals { margin-top: 18px; margin-left: auto; width: 280px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { font-size: 17px; font-weight: 800; color: #ea580c; border-top: 2px solid #1c1917; padding-top: 8px; margin-top: 6px; }
    @media print { body { background: #fff; padding: 0; } .card { border: none; box-shadow: none; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(bizName)}</div>
        <div class="tagline">${escapeHtml(tagline)}</div>
        <div style="font-size:12px;color:#57534e;margin-top:6px;">${escapeHtml(address)}</div>
        <div style="font-size:12px;color:#57534e;">Phone: ${escapeHtml(phone)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:800;">ORDER INVOICE</div>
        <div style="font-size:13px;font-weight:700;color:#ea580c;margin-top:4px;">#${escapeHtml(
          order.orderNumber
        )}</div>
        <div style="font-size:12px;color:#78716c;margin-top:2px;">${escapeHtml(dateStr)}</div>
        <div style="margin-top:6px;"><span class="badge">${escapeHtml(order.status)}</span></div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;font-size:13px;background:#fafaf9;padding:14px;border-radius:10px;">
      <div>
        <div style="font-weight:700;color:#78716c;font-size:11px;text-transform:uppercase;">Deliver To</div>
        <div style="font-weight:700;margin-top:3px;">${escapeHtml(order.customerName)}</div>
        <div>Mobile: +91 ${escapeHtml(order.customerMobile)}</div>
        <div>${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.villageArea)}</div>
        ${order.landmark ? `<div>Landmark: ${escapeHtml(order.landmark)}</div>` : ""}
        <div>PIN: ${escapeHtml(order.pinCode)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;color:#78716c;font-size:11px;text-transform:uppercase;">Payment Info</div>
        <div style="font-weight:700;margin-top:3px;">Method: ${escapeHtml(order.paymentMethod)}</div>
        <div>Payment Status: <strong>${escapeHtml(order.paymentStatus)}</strong></div>
        ${
          order.paymentReference
            ? `<div>Ref: ${escapeHtml(order.paymentReference)}</div>`
            : ""
        }
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;">#</th>
          <th>Item Description</th>
          <th style="text-align:center;width:60px;">Qty</th>
          <th style="text-align:right;width:90px;">Price</th>
          <th style="text-align:right;width:100px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Items Subtotal</span><span>₹${order.subtotal.toFixed(2)}</span></div>
      ${
        order.couponDiscount > 0
          ? `<div class="totals-row" style="color:#059669;"><span>Coupon (${escapeHtml(
              order.couponCode || "PROMO"
            )})</span><span>-₹${order.couponDiscount.toFixed(2)}</span></div>`
          : ""
      }
      <div class="totals-row"><span>Delivery Charge</span><span>${
        order.deliveryCharge === 0 ? "FREE" : `₹${order.deliveryCharge.toFixed(2)}`
      }</span></div>
      <div class="totals-row grand"><span>Grand Total</span><span>₹${order.totalAmount.toFixed(
        2
      )}</span></div>
    </div>

    <div style="margin-top:24px;padding-top:14px;border-top:1px dashed #d6d3d1;text-align:center;font-size:12px;color:#78716c;">
      Thank you for ordering from <strong>${escapeHtml(bizName)}</strong>! Fresh Food. Easy Ordering. Happy Moments.
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadOrderInvoice(
  order: OrderRecord,
  settings?: Partial<StoreSettings> | null
) {
  const html = buildInvoiceHtml(order, settings);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Invoice-${order.orderNumber}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function printOrderInvoice(
  order: OrderRecord,
  settings?: Partial<StoreSettings> | null
) {
  const html = buildInvoiceHtml(order, settings);
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) {
    downloadOrderInvoice(order, settings);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 350);
}

export function playOrderNotificationSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 1046.5]; // D5 -> G5 -> C6 pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.35);
    });
  } catch {
    // Browser blocked audio prior to interaction
  }
}
