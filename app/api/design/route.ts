import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { VARIANTS, ATTRS, COLORS } from "../../../lib/config";
const SHOP = "https://shopinka.ir/api/v1";
async function shop(path: string, method: string, body?: unknown) {
  const res = await fetch(`${SHOP}${path}`, { method, headers: { "X-API-KEY": process.env.SHOPINKA_API_KEY!, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return res.json();
}
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    if (form.get("password") !== process.env.PANEL_PASSWORD) return Response.json({ ok: false, error: "رمز پنل اشتباه است" }, { status: 401 });
    const title = String(form.get("title") || "").trim();
    const sizes = JSON.parse(String(form.get("sizes") || "[]")) as { w: number; h: number; price: number }[];
    const file = form.get("image") as File;
    if (!title || !sizes.length || !file) return Response.json({ ok: false, error: "عنوان، سایز یا عکس انتخاب نشده" }, { status: 400 });
    const s3 = new S3Client({ region: "ir-central1", endpoint: "https://s3.ir-central1.arvanstorage.ir", credentials: { accessKeyId: (process.env.ARVAN_ACCESS_KEY || "").trim(), secretAccessKey: (process.env.ARVAN_SECRET_KEY || "").trim() } });
    const key = `products/${title.replace(/\s+/g, "-")}.webp`;
    await s3.send(new PutObjectCommand({ Bucket: process.env.ARVAN_BUCKET || "shopinka", Key: key, Body: Buffer.from(await file.arrayBuffer()), ContentType: "image/webp", ACL: "public-read" }));
    const created = await shop("/products/create", "POST", {
      user_id: 1, category_id: 1, sub_categories: [4], title,
      content: `<p>${title} برای شیشه عقب و بدنه خودرو مناسب است و جلوه ای متفاوت به خودرو می دهد. این طرح بدون پس زمینه برش خورده تا فقط خود طرح روی سطح دیده شود.</p><p>این استیکر از وینیل ضد آب ساخته شده و نصب آن با چسب انتقال آسان است و ماندگاری چند ساله دارد.</p>`,
      seo_title: `خرید ${title} | شاپینکا`,
      seo_description: `${title} بدون پس زمینه، مناسب شیشه و بدنه خودرو. وینیل ضد آب با ماندگاری چند ساله و نصب آسان.`,
      attrs: ATTRS,
      images: [{ src: `https://${process.env.ARVAN_BUCKET || "shopinka"}.s3.ir-central1.arvanstorage.ir/${encodeURIComponent(key)}`, alt: `استیکر شیشه ماشین ${title.replace("برچسب ماشین ", "")} برچسب ماشین` }],
      price_model: [{ type: "color", name: "رنگ", active: "true" }, { type: "text", name: "سایز", active: "true" }, { type: "text", name: "جنس", active: "true" }],
      status: "draft",
    });
    try { await s3.send(new DeleteObjectCommand({ Bucket: process.env.ARVAN_BUCKET || "shopinka", Key: key })); } catch {}
    if (!created.success) return Response.json({ ok: false, error: created.message || "ساخت محصول ناموفق بود" }, { status: 502 });
    const uuid = created.product_uuid;
    const det = await shop(`/products/show/${uuid}?user_id=1`, "GET");
    const ids: Record<string, string> = {};
    for (const [k, v] of Object.entries(det.response.variables as Record<string, { name: string }>)) ids[v.name] = k;
    const order = ["رنگ", "سایز", "جنس"];
    let count = 0;
    for (const s of sizes) for (const variant of VARIANTS.filter((v) => v.active)) {
      const values: Record<string, unknown> = { "سایز": `${s.w} * ${s.h} سانتی متر`, "رنگ": { label: variant.color, color: COLORS.find((c) => c.label === variant.color)!.hex }, "جنس": variant.finish };
      const variables: Record<string, unknown> = {};
      order.forEach((name, i) => { variables[ids[name]] = { child: i ? ids[order[i - 1]] : "0", name, type: name === "رنگ" ? "color" : "text", value: values[name] }; });
      const inv = await shop(`/inventories/product/${uuid}/create`, "POST", { user_id: 1, storage_uuid: "storage-1941259", price: s.price, count: 100, weight: 30, send_time: "2 روز کاری", variables });
      if (inv.success) count++;
    }
    return Response.json({ ok: true, product_uuid: uuid, inventories: count });
  } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 500 }); }
}
