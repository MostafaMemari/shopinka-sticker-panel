import { GetObjectCommand } from "@aws-sdk/client-s3";
import { s3, BUCKET } from "../../../lib/s3";
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") || "";
  if (!key.startsWith("font/")) return new Response("bad key", { status: 400 });
  try {
    const r = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const buf = Buffer.from(await r.Body!.transformToByteArray());
    return new Response(buf, { headers: { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=86400" } });
  } catch { return new Response("not found", { status: 404 }); }
}
