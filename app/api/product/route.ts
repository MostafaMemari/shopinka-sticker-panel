export async function GET(req: Request) {
  const uuid = new URL(req.url).searchParams.get("uuid") || "";
  const res = await fetch(`https://shopinka.ir/api/v1/products/show/${uuid}?user_id=1`, { headers: { "X-API-KEY": process.env.SHOPINKA_API_KEY! } });
  const d = await res.json();
  if (!d.success) return Response.json({ ok: false, error: "محصول پیدا نشد" });
  return Response.json({ ok: true, title: d.response.title, status: d.response.status, images: (d.response.images || []).length });
}
