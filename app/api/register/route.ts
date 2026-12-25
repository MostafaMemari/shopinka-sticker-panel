import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { VARIANTS, SIZES_CM, priceFor, ATTRS, COLORS } from "../../../lib/config";

const SHOP = "https://shopinka.ir/api/v1";

async function shop(path: string, method: string, body?: unknown) {
  const res = await fetch(`${SHOP}${path}`, {
    method,
    headers: { "X-API-KEY": process.env.SHOPINKA_API_KEY!, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

export async function POST(req: Request) {
  try { return await handle(req); } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 500 }); }
}
async function handle(req: Request) {
  const form = await req.formData();
  if (form.get("password") !== process.env.PANEL_PASSWORD) {
    return Response.json({ ok: false, error: "رمز پنل اشتباه است" }, { status: 401 });
  }
  const text = String(form.get("text") || "").trim();
  const fonts = JSON.parse(String(form.get("fonts") || "[]")) as { id: string; label: string; aspect: number; sizes?: number[] }[];
  if (!text || !fonts.length) return Response.json({ ok: false, error: "متن یا فونت انتخاب نشده" }, { status: 400 });

  const s3 = new S3Client({
    region: "ir-central1",
    endpoint: "https://s3.ir-central1.arvanstorage.ir",
    credentials: { accessKeyId: (process.env.ARVAN_ACCESS_KEY || "").trim(), secretAccessKey: (process.env.ARVAN_SECRET_KEY || "").trim() },
  });

  const slug = text.replace(/\s+/g, "-");
  const images: { src: string; alt: string }[] = [];
  for (const f of fonts) {
    const file = form.get(`image-${f.id}`) as File;
    const key = `products/${slug}-${f.id}.webp`;
    await s3.send(new PutObjectCommand({
      Bucket: process.env.ARVAN_BUCKET || "shopinka",
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: "image/webp",
      ACL: "public-read",
    }));
    images.push({
      src: `https://${process.env.ARVAN_BUCKET || "shopinka"}.s3.ir-central1.arvanstorage.ir/${encodeURIComponent(key)}`,
      alt: `برچسب نوشته ماشین ${text} فونت ${f.label}`,
    });
  }

  const created = await shop("/products/create", "POST", {
    user_id: 1, category_id: 1, sub_categories: [3],
    title: `برچسب نوشته ماشین ${text}`,
    content: `برچسب نوشته پشت ماشین با متن «${text}» برای شیشه عقب خودرو. این استیکر ماشین با کاتر پلاتر برش خورده و بدون پس زمینه است؛ فقط حروف روی شیشه می نشینند. فونت نوشته را انتخاب کنید و پیش نمایش همان فونت را ببینید. در سایز های ۲۰ و ۳۰ سانتی متر و رنگ های سفید و مشکی با جنس براق و مات قابل سفارش است. مناسب انواع خودرو های سواری، نصب آسان روی شیشه عقب و بدنه، مقاوم در برابر شستشو و نور خورشید.`,
    seo_title: `خرید برچسب نوشته ماشین ${text} | نوشته پشت ماشین`,
    seo_description: `خرید برچسب نوشته پشت ماشین «${text}» با انتخاب فونت، سایز ۲۰ و ۳۰ سانتی متر، رنگ سفید و مشکی براق و مات. استیکر شیشه عقب خودرو با برش کاتر پلاتر و ارسال سریع.`,
    attrs: ATTRS,
    images,
    price_model: [
      { type: "color", name: "رنگ", active: "true" },
      { type: "text", name: "فونت", active: "true" },
      { type: "text", name: "سایز", active: "true" },
      { type: "text", name: "جنس", active: "true" },
    ],
    status: "draft",
  });
  // سایت عکس ها را داخل مدیای خودش کپی می کند؛ نسخه باکت بعد از ثبت پاک می شود
  if (created.success) for (const f of fonts) { try { await s3.send(new DeleteObjectCommand({ Bucket: process.env.ARVAN_BUCKET || "shopinka", Key: `products/${slug}-${f.id}.webp` })); } catch {} }
  if (!created.success) return Response.json({ ok: false, error: created.message || "ساخت محصول ناموفق بود" }, { status: 502 });

  const uuid = created.product_uuid;
  const det = await shop(`/products/show/${uuid}?user_id=1`, "GET");
  const ids: Record<string, string> = {};
  for (const [k, v] of Object.entries(det.response.variables as Record<string, { name: string }>)) ids[v.name] = k;
  const order = ["رنگ", "فونت", "سایز", "جنس"];
  let count = 0;
  for (const f of fonts) {
    for (const size of (f.sizes?.length ? f.sizes : SIZES_CM)) {
      for (const variant of VARIANTS.filter((v) => v.active)) {
        const height = Math.round(size / f.aspect);
        const values: Record<string, unknown> = {
          "فونت": f.label,
          "سایز": `${size} * ${height} سانتی متر`,
          "رنگ": { label: variant.color, color: COLORS.find((c) => c.label === variant.color)!.hex },
          "جنس": variant.finish,
        };
        const variables: Record<string, unknown> = {};
        order.forEach((name, i) => {
          variables[ids[name]] = { child: i ? ids[order[i - 1]] : "0", name, type: name === "رنگ" ? "color" : "text", value: values[name] };
        });
        const inv = await shop(`/inventories/product/${uuid}/create`, "POST", {
          user_id: 1, storage_uuid: "storage-1941259",
          price: priceFor(size, f.aspect, variant.coefficient),
          count: 100, weight: 30, send_time: "2 روز کاری", variables,
        });
        if (inv.success) count++;
      }
    }
  }
  return Response.json({ ok: true, product_uuid: uuid, inventories: count });
}
