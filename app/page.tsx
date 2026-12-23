"use client";
import { useEffect, useRef, useState } from "react";
import { FONTS, FONT_BASE, VARIANTS, SIZES_CM, priceFor } from "../lib/config";

type FontState = { id: string; label: string; aspect: number; selected: boolean };

async function drawImage(text: string, fontFile: string, label: string): Promise<{ blob: Blob; aspect: number }> {
  const font = new FontFace(fontFile, `url(${FONT_BASE}${fontFile}.woff2)`);
  await font.load();
  document.fonts.add(font);
  const shabnam = new FontFace("Shabnam", `url(${FONT_BASE}Shabnam.woff2)`);
  await shabnam.load();
  document.fonts.add(shabnam);

  const c = document.createElement("canvas");
  c.width = 800; c.height = 800;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 800, 800);

  const logo = new Image();
  logo.crossOrigin = "anonymous";
  logo.src = "/watermark.png";
  await new Promise((r) => { logo.onload = r; logo.onerror = r; });
  x.globalAlpha = 0.08;
  x.drawImage(logo, 60, 20, 680, 680);
  x.globalAlpha = 1;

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
  x.font = `${size}px ${fontFile}`;
  let w = x.measureText(text).width;
  const m = x.measureText(text); const th = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || size * 0.55; const aspect = w / th;
  const scale = Math.min(700 / w, 460 / th);
  size = Math.floor(size * scale);
  x.font = `${size}px ${fontFile}`;
  x.fillStyle = "#141414";
  x.fillText(text, 400, 400);

  // ردیف پایین: آیکن و اسم و آدرس سایت
  x.globalAlpha = 0.55;
  x.drawImage(logo, 400 - 190, 732, 42, 42);
  x.globalAlpha = 1;
  x.font = "23px Shabnam"; x.fillStyle = "#5a5a60"; x.textAlign = "right";
  x.fillText("فروشگاه اینترنتی شاپینکا", 400 + 60, 754);
  x.fillStyle = "#b41e28";
  x.beginPath(); x.arc(400 + 78, 754, 3, 0, Math.PI * 2); x.fill();
  x.font = "21px Shabnam"; x.fillStyle = "#96969c"; x.textAlign = "left";
  x.fillText("shopinka.ir", 400 + 92, 754);

  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));
  return { blob, aspect };
}

export default function Home() {
  const [text, setText] = useState("همون سفید معروف");
  const [fonts, setFonts] = useState<FontState[]>(FONTS.map((f) => ({ id: f.id, label: f.label, aspect: 4, selected: true })));
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const blobs = useRef<Record<string, Blob>>({});

  async function renderAll() {
    const next: Record<string, string> = {};
    const updated = [...fonts];
    for (const f of FONTS) {
      const { blob, aspect } = await drawImage(text, f.file, f.label);
      blobs.current[f.id] = blob;
      next[f.id] = URL.createObjectURL(blob);
      const i = updated.findIndex((u) => u.id === f.id);
      updated[i] = { ...updated[i], aspect };
    }
    setFonts(updated);
    setPreviews(next);
  }

  useEffect(() => { renderAll(); }, []);

  async function register() {
    setStatus("در حال ثبت محصول...");
    const form = new FormData();
    form.set("text", text);
    form.set("password", password);
    const chosen = fonts.filter((f) => f.selected);
    form.set("fonts", JSON.stringify(chosen.map((f) => ({ id: f.id, label: f.label, aspect: f.aspect }))));
    for (const f of chosen) form.set(`image-${f.id}`, blobs.current[f.id], `${f.id}.jpg`);
    const res = await fetch("/api/register", { method: "POST", body: form });
    const data = await res.json();
    setStatus(data.ok ? `ثبت شد. شناسه محصول: ${data.product_uuid} و ${data.inventories} موجودی ساخته شد.` : `خطا: ${data.error}`);
  }

  return (
    <main dir="rtl" style={{ fontFamily: "Shabnam, Tahoma", maxWidth: 1100, margin: "0 auto", padding: 24, background: "#fafafa", minHeight: "100vh" }}>
      <style>{FONTS.map((f) => `@font-face{font-family:${f.file};src:url(${FONT_BASE}${f.file}.woff2)}`).join("")}</style>
      <h1 style={{ color: "#b41e28", marginBottom: 4 }}>پنل برچسب شاپینکا</h1><p style={{ color: "#666", marginTop: 0 }}>متن نوشته را بنویسید، فونت ها را انتخاب کنید و محصول را در سایت ثبت کنید.</p>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} style={{ flex: 1, padding: 10, fontSize: 18 }} placeholder="متن نوشته پشت ماشین" />
        <button onClick={renderAll} style={{ padding: "10px 20px" }}>پیش نمایش</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 16 }}>
        {fonts.map((f) => (
          <label key={f.id} style={{ border: f.selected ? "2px solid #b41e28" : "1px solid #ddd", borderRadius: 12, padding: 8, cursor: "pointer" }}>
            {previews[f.id] && <img src={previews[f.id]} alt={f.label} style={{ width: "100%", borderRadius: 8 }} />}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
              <span><input type="checkbox" checked={f.selected} onChange={(e) => setFonts(fonts.map((u) => u.id === f.id ? { ...u, selected: e.target.checked } : u))} /> فونت {f.label}</span>
              <span>{SIZES_CM.map((s) => `${s} * ${Math.round(s / f.aspect)}`).join(" و ")} سانتی متر</span>
            </div>
            <div style={{ color: "#666", fontSize: 13 }}>{SIZES_CM.map((s) => priceFor(s, f.aspect).toLocaleString("fa-IR")).join(" و ")} تومان</div>
          </label>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز پنل" style={{ padding: 10 }} />
        <button onClick={register} style={{ padding: "10px 24px", background: "#b41e28", color: "#fff", border: 0, borderRadius: 8 }}>ثبت محصول در سایت</button>
      </div>
      {status && <p>{status}</p>}
      <p style={{ color: "#888", fontSize: 13 }}>ترکیب های فعال: {VARIANTS.filter((v) => v.active).map((v) => `${v.color} ${v.finish}`).join("، ")}</p>
    </main>
  );
}
