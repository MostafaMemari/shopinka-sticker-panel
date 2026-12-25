import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { VARIANTS, SIZES_CM, priceFor, COLORS } from "../../../lib/config";
const SHOP = "https://shopinka.ir/api/v1";
async function shop(path: string, method: string, body?: unknown) {
  const res = await fetch(`${SHOP}${path}`, { method, headers: { "X-API-KEY": process.env.SHOPINKA_API_KEY!, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return res.json();
}
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    if (form.get("password") !== process.env.PANEL_PASSWORD) return Response.json({ ok: false, error: "رمز پنل اشتباه است" }, { status: 401 });
    const uuid = String(form.get("uuid") || "").trim();
    const text = String(form.get("text") || "").trim();
    const fonts = JSON.parse(String(form.get("fonts") || "[]")) as { id: string; label: string; aspect: number; sizes?: number[] }[];
    if (!uuid || !text || !fonts.length) return Response.json({ ok: false, error: "شناسه محصول، نوشته یا فونت انتخاب نشده" }, { status: 400 });
    const det = await shop(`/products/show/${uuid}?user_id=1`, "GET");
    if (!det.success) return Response.json({ ok: false, error: "محصول پیدا نشد" }, { status: 404 });
    const p = det.response;
    const ids: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.variables as Record<string, { name: string }>)) ids[v.name] = k;
    if (!ids["فونت"]) return Response.json({ ok: false, error: "این محصول محور فونت ندارد" }, { status: 400 });
    const s3 = new S3Client({ region: "ir-central1", endpoint: "https://s3.ir-central1.arvanstorage.ir", credentials: { accessKeyId: (process.env.ARVAN_ACCESS_KEY || "").trim(), secretAccessKey: (process.env.ARVAN_SECRET_KEY || "").trim() } });
    const slug = text.replace(/\s+/g, "-");
    const images = (p.images || []).map((i: any) => ({ src: i.link, alt: i.alt }));
    for (const f of fonts) {
      const file = form.get(`image-${f.id}`) as File;
      const key = `products/${slug}-${f.id}.webp`;
      await s3.send(new PutObjectCommand({ Bucket: process.env.ARVAN_BUCKET || "shopinka", Key: key, Body: Buffer.from(await file.arrayBuffer()), ContentType: "image/webp", ACL: "public-read" }));
      images.push({ src: `https://${process.env.ARVAN_BUCKET || "shopinka"}.s3.ir-central1.arvanstorage.ir/${encodeURIComponent(key)}`, alt: `برچسب نوشته ماشین ${text} فونت ${f.label}` });
    }
    const upd = await shop(`/products/update/${uuid}`, "PUT", { user_id: 1, category_id: p.category_id || 1, sub_categories: [3], title: p.title, status: p.status, content: p.content, seo_title: p.seo_title, seo_description: p.seo_description, attrs: p.attrs, images });
    for (const f of fonts) { try { await s3.send(new DeleteObjectCommand({ Bucket: process.env.ARVAN_BUCKET || "shopinka", Key: `products/${slug}-${f.id}.webp` })); } catch {} }
    if (!upd.success) return Response.json({ ok: false, error: upd.message || "به روزرسانی عکس ناموفق بود" }, { status: 502 });
    const order = ["رنگ", "فونت", "سایز", "جنس"];
    let count = 0;
    for (const f of fonts) for (const size of (f.sizes?.length ? f.sizes : SIZES_CM)) for (const variant of VARIANTS.filter((v) => v.active)) {
      const values: Record<string, unknown> = { "فونت": f.label, "سایز": `${size} * ${Math.round(size / f.aspect)} سانتی متر`, "رنگ": { label: variant.color, color: COLORS.find((c) => c.label === variant.color)!.hex }, "جنس": variant.finish };
      const variables: Record<string, unknown> = {};
      order.forEach((name, i) => { variables[ids[name]] = { child: i ? ids[order[i - 1]] : "0", name, type: name === "رنگ" ? "color" : "text", value: values[name] }; });
      const inv = await shop(`/inventories/product/${uuid}/create`, "POST", { user_id: 1, storage_uuid: "storage-1941259", price: priceFor(size, f.aspect, variant.coefficient), count: 100, weight: 30, send_time: "2 روز کاری", variables });
      if (inv.success) count++;
    }
    return Response.json({ ok: true, inventories: count });
  } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 500 }); }
}
