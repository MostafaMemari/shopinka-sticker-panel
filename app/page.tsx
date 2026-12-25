"use client";
import { useEffect, useRef, useState } from "react";
import { FONTS, FONT_BASE, VARIANTS, SIZES_CM, priceFor } from "../lib/config";

type FontState = { id: string; label: string; aspect: number; selected: boolean; sizes: number[]; key: string };

async function drawImage(text: string, fontKey: string, label: string): Promise<{ blob: Blob; aspect: number }> {
  const family = fontKey.replace("font/","").replace(/\.[^.]+$/,"");
  const font = new FontFace(family, `url(/api/font?key=${encodeURIComponent(fontKey)})`);
  await font.load();
  document.fonts.add(font);
  const shabnam = new FontFace("Shabnam", `url(${FONT_BASE}Shabnam.woff2)`);
  await shabnam.load();
  document.fonts.add(shabnam);

  const c = document.createElement("canvas");
  c.width = 800; c.height = 800;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 800, 800);

  // برچسب اسم فونت بالا
  x.font = "24px Shabnam";
  const lt = `فونت ${label}`;
  const pw = x.measureText(lt).width + 36;
  x.fillStyle = "#b41e28";
  x.beginPath(); x.roundRect((800 - pw) / 2, 34, pw, 46, 23); x.fill();
  x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(lt, 400, 58);

  // نوشته اصلی
  let size = 200;
  x.font = `${size}px "${family}"`;
  let w = x.measureText(text).width;
  const m = x.measureText(text); const th = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || size * 0.55; const aspect = w / th;
  const scale = Math.min(700 / w, 460 / th);
  size = Math.floor(size * scale);
  x.font = `${size}px "${family}"`;
  x.fillStyle = "#141414";
  x.fillText(text, 400, 400);

  // ردیف پایین: فقط اسم و آدرس سایت، بدون واترمارک، وسط چین
  const shopName = "فروشگاه اینترنتی شاپینکا";
  const shopUrl = "shopinka.ir";
  x.font = "23px Shabnam";
  const nameW = x.measureText(shopName).width;
  x.font = "21px Shabnam";
  const urlW = x.measureText(shopUrl).width;
  const footerW = urlW + 28 + nameW;
  const footerX = 400 - footerW / 2;
  x.textAlign = "left";
  x.font = "21px Shabnam"; x.fillStyle = "#96969c";
  x.fillText(shopUrl, footerX, 754);
  x.fillStyle = "#96969c";
  x.beginPath(); x.arc(footerX + urlW + 14, 754, 3, 0, Math.PI * 2); x.fill();
  x.font = "23px Shabnam"; x.fillStyle = "#5a5a60";
  x.fillText(shopName, footerX + urlW + 28, 754);

  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/webp", 0.92));
  return { blob, aspect };
}

export default function Home() {
  const [text, setText] = useState("همون سفید معروف");
  const [fonts, setFonts] = useState<FontState[]>([]);
  const [tab, setTab] = useState<"studio" | "admin" | "addfont" | "design">("studio");
  const [admin, setAdmin] = useState<any>(null);
  const [newLabel, setNewLabel] = useState("");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [password, setPassword] = useState("");
  const [productUuid, setProductUuid] = useState("");
  const [productInfo, setProductInfo] = useState("");
  const [designTitle, setDesignTitle] = useState("");
  const [designPreview, setDesignPreview] = useState("");
  const [designAspect, setDesignAspect] = useState(1);
  const [designSizes, setDesignSizes] = useState<number[]>([]);
  const designBlob = useRef<Blob | null>(null);
  const [status, setStatus] = useState("");
  const blobs = useRef<Record<string, Blob>>({});

  async function renderAll(list?: FontState[]) {
    setStatus("در حال ساخت پیش نمایش...");
    try {
    const src = list || fonts;
    const next: Record<string, string> = {};
    const updated = [...src];
    for (const f of src) {
      const { blob, aspect } = await drawImage(text, f.key, f.label);
      blobs.current[f.id] = blob;
      next[f.id] = URL.createObjectURL(blob);
      const i = updated.findIndex((u) => u.id === f.id);
      updated[i] = { ...updated[i], aspect };
    }
    setFonts(updated);
    setPreviews(next);
    setStatus("");
    } catch (e) { setStatus("خطا در ساخت پیش نمایش: " + String(e)); }
  }

  async function loadAdmin() {
    const r = await fetch("/api/admin"); const d = await r.json(); setAdmin(d); return d;
  }
  useEffect(() => { (async () => {
    const d = await loadAdmin();
    const list: FontState[] = (d.fonts || []).filter((f: any) => !f.hidden).map((f: any) => ({ id: f.file, label: f.label, aspect: 4, selected: false, sizes: [], key: f.key }));
    setFonts(list); renderAll(list);
  })(); }, []);

  async function register() {
    setStatus("در حال ثبت محصول...");
    const form = new FormData();
    form.set("text", text);
    form.set("password", password);
    const chosen = fonts.filter((f) => f.selected);
    form.set("fonts", JSON.stringify(chosen.map((f) => ({ id: f.id, label: f.label, aspect: f.aspect, sizes: f.sizes }))));
    for (const f of chosen) form.set(`image-${f.id}`, blobs.current[f.id], `${f.id}.webp`);
    const res = await fetch("/api/register", { method: "POST", body: form });
    const data = await res.json();
    setStatus(data.ok ? `ثبت شد. شناسه محصول: ${data.product_uuid} و ${data.inventories} موجودی ساخته شد.` : `خطا: ${data.error}`);
  }

  async function checkProduct() {
    setProductInfo("در حال بررسی...");
    const r = await fetch(`/api/product?uuid=${encodeURIComponent(productUuid.trim())}`);
    const d = await r.json();
    setProductInfo(d.ok ? `محصول پیدا شد: ${d.title} (${d.status === "publish" ? "منتشر شده" : "پیش نویس"}، ${d.images} عکس)` : "محصول پیدا نشد، شناسه را بررسی کنید.");
  }
  async function addFont() {
    setStatus("در حال افزودن فونت به محصول...");
    const form = new FormData();
    form.set("text", text); form.set("password", password); form.set("uuid", productUuid.trim());
    const chosen = fonts.filter((f) => f.selected);
    form.set("fonts", JSON.stringify(chosen.map((f) => ({ id: f.id, label: f.label, aspect: f.aspect, sizes: f.sizes }))));
    for (const f of chosen) form.set(`image-${f.id}`, blobs.current[f.id], `${f.id}.webp`);
    const res = await fetch("/api/add-font", { method: "POST", body: form });
    const data = await res.json();
    setStatus(data.ok ? `فونت اضافه شد و ${data.inventories} موجودی ساخته شد.` : `خطا: ${data.error}`);
  }
  async function onDesignFile(file?: File) {
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    const aspect = img.naturalWidth / img.naturalHeight;
    setDesignAspect(aspect);
    const c = document.createElement("canvas"); c.width = 800; c.height = 800;
    const x = c.getContext("2d")!;
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, 800, 800);
    const w = Math.min(620, 620 * aspect), h = w / aspect;
    x.drawImage(img, (800 - w) / 2, Math.max(40, (700 - h) / 2), w, h);
    const shabnam = new FontFace("Shabnam", `url(${FONT_BASE}Shabnam.woff2)`);
    await shabnam.load(); document.fonts.add(shabnam);
    const shopName = "فروشگاه اینترنتی شاپینکا", shopUrl = "shopinka.ir";
    x.font = "23px Shabnam"; const nameW = x.measureText(shopName).width;
    x.font = "21px Shabnam"; const urlW = x.measureText(shopUrl).width;
    const fx = 400 - (urlW + 28 + nameW) / 2;
    x.textAlign = "left"; x.textBaseline = "middle";
    x.font = "21px Shabnam"; x.fillStyle = "#96969c"; x.fillText(shopUrl, fx, 754);
    x.beginPath(); x.arc(fx + urlW + 14, 754, 3, 0, Math.PI * 2); x.fill();
    x.font = "23px Shabnam"; x.fillStyle = "#5a5a60"; x.fillText(shopName, fx + urlW + 28, 754);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/webp", 0.98));
    designBlob.current = blob;
    setDesignPreview(URL.createObjectURL(blob));
  }
  const designPrice = (w: number) => Math.round((170000 / 380) * w * Math.round(w / designAspect) / 5000) * 5000;
  async function registerDesign() {
    if (!designBlob.current) { setStatus("اول عکس طرح را انتخاب کنید."); return; }
    setStatus("در حال ثبت محصول طرح...");
    const form = new FormData();
    form.set("password", password); form.set("title", designTitle.trim());
    form.set("sizes", JSON.stringify(designSizes.map((w) => ({ w, h: Math.round(w / designAspect), price: designPrice(w) }))));
    form.set("image", designBlob.current, "design.webp");
    const res = await fetch("/api/design", { method: "POST", body: form });
    const data = await res.json();
    setStatus(data.ok ? `ثبت شد. شناسه محصول: ${data.product_uuid} و ${data.inventories} موجودی ساخته شد.` : `خطا: ${data.error}`);
  }
  async function adminAction(fields: Record<string, string>) {
    const form = new FormData(); form.set("password", password);
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    const r = await fetch("/api/admin", { method: "POST", body: form }); const d = await r.json();
    setStatus(d.ok ? "انجام شد. برای اعمال روی پیش نمایش صفحه را رفرش کنید." : `خطا: ${d.error}`);
    loadAdmin();
  }
  async function uploadFont(file?: File) {
    if (!file) return;
    const form = new FormData(); form.set("password", password); form.set("action", "upload-font");
    form.set("label", newLabel); form.set("file", file);
    const r = await fetch("/api/admin", { method: "POST", body: form }); const d = await r.json();
    setStatus(d.ok ? "فونت آپلود شد. صفحه را رفرش کنید تا در پیش نمایش بیاید." : `خطا: ${d.error}`);
    loadAdmin();
  }
  const toggle = (id: string) => setFonts(fonts.map((f) => f.id === id ? { ...f, selected: !f.selected } : f));
  const busy = status.startsWith("در حال");

  return (
    <main dir="rtl" className="wrap">
      <style>{css}</style>
      <header className="hero">
        <div>
          <h1>پنل برچسب شاپینکا</h1>
          <p>متن نوشته را بنویسید، فونت ها را انتخاب کنید و محصول آماده فروش را در سایت ثبت کنید.</p>
        </div>
        <span className="badge">shopinka.ir</span>
      </header>

      <nav className="tabs">
        <button className={tab === "studio" ? "on" : ""} onClick={() => setTab("studio")}>ثبت محصول</button>
        <button className={tab === "admin" ? "on" : ""} onClick={() => { setTab("admin"); loadAdmin(); }}>مدیریت فونت و عکس</button>
        <button className={tab === "addfont" ? "on" : ""} onClick={() => setTab("addfont")}>افزودن فونت به محصول</button>
        <button className={tab === "design" ? "on" : ""} onClick={() => setTab("design")}>ثبت طرح</button>
      </nav>

      {tab === "design" && (
        <section className="card">
          <label className="label">عکس طرح (PNG)</label>
          <div className="row">
            <label className="btn primary" style={{ cursor: "pointer" }}>انتخاب عکس طرح<input type="file" accept="image/png,image/webp,image/jpeg" style={{ display: "none" }} onChange={(e) => onDesignFile(e.target.files?.[0])} /></label>
            <input className="input" value={designTitle} onChange={(e) => setDesignTitle(e.target.value)} placeholder="عنوان محصول، مثلا برچسب ماشین طرح ..." />
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز پنل" style={{ maxWidth: 220 }} />
          </div>
          {designPreview && <img src={designPreview} alt="پیش نمایش طرح" style={{ width: 360, maxWidth: "100%", marginTop: 16, borderRadius: 12 }} />}
          {designPreview && (
            <div className="sizes" style={{ marginTop: 16 }}>
              {[15, 20, 25, 30].map((w) => (
                <button key={w} className={"chip" + (designSizes.includes(w) ? " on" : "")} onClick={() => setDesignSizes(designSizes.includes(w) ? designSizes.filter((v) => v !== w) : [...designSizes, w].sort((a, b) => a - b))}>
                  {w} * {Math.round(w / designAspect)} سانتی متر
                  <b>{designPrice(w).toLocaleString("fa-IR")} تومان</b>
                </button>
              ))}
            </div>
          )}
          <button className="btn primary big" style={{ marginTop: 16 }} onClick={registerDesign} disabled={busy}>ثبت محصول طرح در سایت</button>
        </section>
      )}

      {tab === "admin" && (
        <section className="card">
          <label className="label">فونت های داخل باکت ({admin?.fonts?.length ?? 0})</label>
          <div className="admin-list">
            {(admin?.fonts || []).map((f: any) => (
              <div key={f.key} className="admin-row">
                <span>{f.label} <small dir="ltr">{f.key}</small>{f.hidden ? " (مخفی)" : ""}</span>
                <span className="admin-btns">
                  <button onClick={() => adminAction({ action: "toggle-hide", file: f.file })}>{f.hidden ? "نمایش" : "مخفی کن"}</button>
                  <button className="danger" onClick={() => { if (confirm(`فونت ${f.label} از باکت حذف شود؟`)) adminAction({ action: "delete", key: f.key }); }}>حذف از باکت</button>
                </span>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <input className="input" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="نام فارسی فونت جدید" style={{ maxWidth: 220 }} />
            <label className="btn primary" style={{ cursor: "pointer" }}>ثبت فونت جدید<input type="file" accept=".woff2,.woff,.ttf,.otf" style={{ display: "none" }} onChange={(e) => uploadFont(e.target.files?.[0])} /></label>
          </div>
          <label className="label" style={{ marginTop: 26 }}>عکس های محصول داخل باکت ({admin?.images?.length ?? 0})</label>
          <div className="img-grid">
            {(admin?.images || []).map((im: any) => (
              <figure key={im.key}>
                <img src={im.url} alt={im.key} loading="lazy" />
                <figcaption dir="ltr">{im.key}</figcaption>
                <button className="danger" onClick={() => { if (confirm("این عکس از باکت حذف شود؟")) adminAction({ action: "delete", key: im.key }); }}>حذف عکس</button>
              </figure>
            ))}
          </div>
        </section>
      )}

      {(tab === "studio" || tab === "addfont") && (<>
      <section className="card">
        <label className="label">متن نوشته</label>
        <div className="row">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="مثلا همون سفید معروف" />
          <button className="btn primary" onClick={() => renderAll()}>پیش نمایش</button>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز پنل" style={{ maxWidth: 220 }} />
          <span className="hint">ترکیب های فعال: {VARIANTS.filter((v) => v.active).map((v) => `${v.color} ${v.finish}`).join("، ")}</span>
        </div>
      </section>

      {tab === "addfont" && (
      <section className="card">
        <label className="label">شناسه محصول موجود</label>
        <div className="row">
          <input className="input" value={productUuid} onChange={(e) => setProductUuid(e.target.value)} placeholder="مثلا p-12345678" dir="ltr" />
          <button className="btn primary" onClick={checkProduct}>بررسی محصول</button>
        </div>
        {productInfo && <p className="hint">{productInfo}</p>}
        <p className="hint">نوشته را بالا بنویسید، پیش نمایش بگیرید، فونت های جدید را انتخاب کنید و دکمه افزودن را بزنید تا عکس و موجودی همان فونت ها به محصول اضافه شود.</p>
      </section>
      )}
      <section className="grid">
        {fonts.map((f) => (
          <article key={f.id} className={"font-card" + (f.selected ? " on" : "")} onClick={() => toggle(f.id)}>
            <div className="font-head">
              <strong>فونت {f.label}</strong>
              <span className="check">{f.selected ? "✓" : ""}</span>
            </div>
            {previews[f.id] ? <img src={previews[f.id]} alt={f.label} /> : <div className="skeleton" />}
            <div className="sizes" onClick={(e) => e.stopPropagation()}>
              {SIZES_CM.map((len) => (
                <button key={len} className={"chip" + (f.sizes.includes(len) ? " on" : "")}
                  onClick={() => setFonts(fonts.map((x) => x.id === f.id ? { ...x, sizes: x.sizes.includes(len) ? x.sizes.filter((v) => v !== len) : [...x.sizes, len].sort() } : x))}>
                  {len} * {Math.round(len / f.aspect)} سانتی متر
                  <b>{priceFor(len, f.aspect).toLocaleString("fa-IR")} تومان</b>
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>

      </>)}
      {(tab === "studio" || tab === "addfont") && (
      <div className="actionbar">
        <span>{fonts.filter((f) => f.selected).length} فونت انتخاب شده</span>
        <button className="btn primary big" onClick={tab === "addfont" ? addFont : register} disabled={busy}>
          {busy ? "در حال انجام..." : tab === "addfont" ? "افزودن فونت به محصول" : "ثبت محصول در سایت"}
        </button>
      </div>

      )}
      {status && !busy && <div className="toast">{status}</div>}
    </main>
  );
}

const css = `
  * { box-sizing: border-box; }
  body { margin: 0; background: linear-gradient(160deg, #fff5f5 0%, #fafafa 40%, #f3f4f6 100%); }
  .wrap { font-family: Shabnam, Tahoma, sans-serif; max-width: 1150px; margin: 0 auto; padding: 28px 20px 110px; color: #1f2430; }
  .hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 22px; }
  .hero h1 { margin: 0 0 6px; font-size: 30px; color: #b41e28; letter-spacing: -.5px; }
  .hero p { margin: 0; color: #6b7280; font-size: 15px; }
  .badge { background: #111827; color: #fff; padding: 6px 14px; border-radius: 999px; font-size: 13px; direction: ltr; }
  .card { background: #fff; border: 1px solid #ececf1; border-radius: 20px; padding: 20px; box-shadow: 0 10px 30px rgba(16,24,40,.06); margin-bottom: 22px; }
  .label { display: block; font-weight: 700; margin-bottom: 10px; }
  .row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  .input { flex: 1; min-width: 220px; padding: 13px 16px; border: 1.5px solid #e5e7eb; border-radius: 14px; font-size: 16px; font-family: inherit; outline: none; transition: border-color .15s, box-shadow .15s; }
  .input:focus { border-color: #e11d2e; box-shadow: 0 0 0 4px rgba(225,29,46,.12); }
  .hint { color: #9ca3af; font-size: 13px; }
  .btn { border: 0; cursor: pointer; font-family: inherit; font-weight: 700; border-radius: 14px; padding: 13px 26px; font-size: 15px; transition: transform .1s, box-shadow .15s, opacity .15s; }
  .btn.primary { background: linear-gradient(135deg, #e11d2e, #b41e28); color: #fff; box-shadow: 0 8px 20px rgba(225,29,46,.3); }
  .btn.primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 12px 26px rgba(225,29,46,.38); }
  .btn:disabled { opacity: .55; cursor: wait; }
  .btn.big { padding: 15px 34px; font-size: 16px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 18px; }
  .font-card { background: #fff; border: 2px solid #ececf1; border-radius: 20px; padding: 14px; cursor: pointer; transition: border-color .15s, transform .15s, box-shadow .15s; opacity: .55; }
  .font-card:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(16,24,40,.1); }
  .font-card.on { border-color: #e11d2e; opacity: 1; box-shadow: 0 12px 28px rgba(225,29,46,.14); }
  .font-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .check { width: 24px; height: 24px; border-radius: 50%; border: 2px solid #d1d5db; display: grid; place-items: center; color: #fff; font-size: 14px; font-weight: 800; }
  .font-card.on .check { background: #e11d2e; border-color: #e11d2e; }
  .font-card img { width: 100%; border-radius: 14px; display: block; background: #fff; }
  .meta, .prices { display: flex; justify-content: space-between; margin-top: 10px; font-size: 13px; color: #6b7280; }
  .prices { color: #111827; font-weight: 700; font-size: 14px; }
  .actionbar { position: fixed; bottom: 18px; right: 50%; transform: translateX(50%); width: min(720px, calc(100% - 32px)); background: rgba(17,24,39,.94); color: #fff; border-radius: 20px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; gap: 14px; box-shadow: 0 20px 44px rgba(0,0,0,.3); backdrop-filter: blur(8px); }
  .toast { margin-top: 20px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; border-radius: 14px; padding: 14px 18px; font-size: 15px; word-break: break-all; }
  .tabs { display: flex; gap: 8px; margin-bottom: 18px; }
  .tabs button { border: 1.5px solid #e5e7eb; background: #fff; padding: 10px 22px; border-radius: 999px; font-family: inherit; font-weight: 700; cursor: pointer; }
  .tabs button.on { background: #111827; color: #fff; border-color: #111827; }
  .sizes { display: flex; gap: 8px; margin-top: 12px; }
  .chip { flex: 1; border: 1.5px solid #e5e7eb; background: #fafafa; border-radius: 12px; padding: 9px 6px; font-family: inherit; font-size: 13px; cursor: pointer; color: #9ca3af; display: flex; flex-direction: column; gap: 3px; }
  .chip b { font-size: 14px; }
  .chip.on { border-color: #e11d2e; background: #fff1f2; color: #111827; }
  .admin-list { display: flex; flex-direction: column; gap: 8px; }
  .admin-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; border: 1px solid #ececf1; border-radius: 14px; padding: 12px 16px; flex-wrap: wrap; }
  .admin-row small { color: #9ca3af; }
  .admin-btns { display: flex; gap: 8px; }
  .admin-btns button, .img-grid button { border: 1.5px solid #e5e7eb; background: #fff; border-radius: 10px; padding: 7px 14px; font-family: inherit; cursor: pointer; font-weight: 600; }
  button.danger { color: #b41e28; border-color: #fecdd3; }
  .img-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px; }
  .img-grid figure { margin: 0; border: 1px solid #ececf1; border-radius: 14px; padding: 10px; text-align: center; }
  .img-grid img { width: 100%; border-radius: 10px; }
  .img-grid figcaption { font-size: 11px; color: #9ca3af; word-break: break-all; margin: 8px 0; }
  .skeleton { aspect-ratio: 1; background: #f3f4f6; border-radius: 14px; }
  @media (max-width: 640px) { .hero h1 { font-size: 24px; } .badge { display: none; } }
`;
