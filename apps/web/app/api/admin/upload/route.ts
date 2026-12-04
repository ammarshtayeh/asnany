import { NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

const bucket = "asnany-media";
const maxFileSize = 6 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured) {
      return NextResponse.json({ error: "Supabase غير مهيأ" }, { status: 503 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "admin").replace(/[^a-zA-Z0-9-_]/g, "") || "admin";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "الملف مطلوب" }, { status: 400 });
    }

    const mime = String(file.type || "").toLowerCase();
    const ext = ALLOWED_TYPES[mime];
    if (!ext) {
      return NextResponse.json(
        { error: "يسمح برفع JPEG/PNG/WebP/GIF فقط (لا SVG أو ملفات أخرى)" },
        { status: 400 },
      );
    }

    if (file.size > maxFileSize) {
      return NextResponse.json({ error: "حجم الصورة يجب أن يكون أقل من 6MB" }, { status: 400 });
    }

    const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const buffer = await file.arrayBuffer();

    const { error } = await supabaseAdmin.storage.from(bucket).upload(path, buffer, {
      contentType: mime,
      upsert: false,
    });

    if (error) throw error;

    const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(path);
    return NextResponse.json({ success: true, url: data.publicUrl, path });
  } catch (err: any) {
    console.error("Admin upload error:", err);
    return NextResponse.json({ error: err.message || "تعذر رفع الصورة" }, { status: 500 });
  }
}
