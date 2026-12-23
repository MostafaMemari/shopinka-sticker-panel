import { ListObjectsV2Command, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { s3, BUCKET, publicUrl } from "../../../lib/s3";
import { FONTS } from "../../../lib/config";

const LABELS: Record<string, string> = Object.fromEntries(FONTS.map((f) => [f.file, f.label]));
const CONFIG_KEY = "panel-config.json";

async function readConfig(): Promise<{ hiddenFonts: string[]; labels: Record<string, string> }> {
  try {
    const r = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: CONFIG_KEY }));
    const j = JSON.parse(await r.Body!.transformToString());
    return { hiddenFonts: j.hiddenFonts || [], labels: j.labels || {} };
  } catch { return { hiddenFonts: [], labels: {} }; }
}
async function writeConfig(c: { hiddenFonts: string[]; labels: Record<string, string> }) {
  await s3().send(new PutObjectCommand({ Bucket: BUCKET, Key: CONFIG_KEY, Body: JSON.stringify(c), ContentType: "application/json" }));
}
async function list(prefix: string) {
  const out: { key: string; size: number; url: string }[] = [];
  let token: string | undefined;
  do {
    const r = await s3().send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }));
    for (const o of r.Contents || []) if (o.Key && !o.Key.endsWith("/")) out.push({ key: o.Key, size: o.Size || 0, url: publicUrl(o.Key) });
    token = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (token);
  return out;
}

export async function GET() {
  try {
    const [fonts, imgs1, imgs2, cfg] = await Promise.all([list("font/"), list("products/"), list("product/"), readConfig()]);
    return Response.json({
      ok: true,
      fonts: fonts.filter((f) => /\.(woff2|woff|ttf|otf)$/i.test(f.key)).map((f) => {
        const file = f.key.replace("font/", "").replace(/\.[^.]+$/, "");
        return { ...f, file, label: cfg.labels[file] || LABELS[file] || file, hidden: cfg.hiddenFonts.includes(file) };
      }),
      images: [...imgs1, ...imgs2],
    });
  } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 500 }); }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    if (form.get("password") !== process.env.PANEL_PASSWORD) return Response.json({ ok: false, error: "رمز پنل اشتباه است" }, { status: 401 });
    const action = String(form.get("action"));
    if (action === "upload-font") {
      const file = form.get("file") as File;
      const label = String(form.get("label") || "").trim();
      if (!file || !label) return Response.json({ ok: false, error: "فایل فونت و نام فارسی لازم است" }, { status: 400 });
      const name = file.name.replace(/\s+/g, "-");
      await s3().send(new PutObjectCommand({ Bucket: BUCKET, Key: `font/${name}`, Body: Buffer.from(await file.arrayBuffer()), ACL: "public-read" }));
      const cfg = await readConfig();
      cfg.labels[name.replace(/\.[^.]+$/, "")] = label;
      await writeConfig(cfg);
      return Response.json({ ok: true });
    }
    if (action === "delete") {
      const key = String(form.get("key"));
      if (!/^(font|products|product)\//.test(key)) return Response.json({ ok: false, error: "مسیر مجاز نیست" }, { status: 400 });
      await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
      return Response.json({ ok: true });
    }
    if (action === "toggle-hide") {
      const file = String(form.get("file"));
      const cfg = await readConfig();
      cfg.hiddenFonts = cfg.hiddenFonts.includes(file) ? cfg.hiddenFonts.filter((h) => h !== file) : [...cfg.hiddenFonts, file];
      await writeConfig(cfg);
      return Response.json({ ok: true, hidden: cfg.hiddenFonts });
    }
    return Response.json({ ok: false, error: "اکشن نامعتبر" }, { status: 400 });
  } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 500 }); }
}
