/*
 * OriginalSoft — طبقة البيانات المشتركة بين المتجر ولوحة التحكم.
 * وضع حقيقي: Supabase (قراءة عامة / كتابة بعد تسجيل الدخول).
 * وضع تجريبي: localStorage (للمعاينة قبل ربط Supabase).
 */
(function () {
  "use strict";

  const cfg = window.SHOP_CONFIG || {};
  const DEMO_KEY = "originalsoft_demo_products_v1";
  const BUCKET = "product-images";
  const hasKeys = Boolean(
    String(cfg.supabaseUrl || "").trim() && String(cfg.supabaseKey || "").trim()
  );

  let client = null;
  if (hasKeys && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    } catch (err) {
      console.error("Supabase init failed:", err);
    }
  }

  /* ===== منتجات تجريبية (تظهر فقط قبل ربط Supabase) ===== */
  const DEMO_PRODUCTS = [
    {
      id: "demo-1",
      kind: "service",
      name: "صيانة كمبيوتر أو لابتوب (تنظيف + معجون حراري)",
      price: 150,
      description: "تنظيف شامل داخلي وتغيير المعجون الحراري لحل مشاكل السخونة والصوت العالي.",
      image_url: "",
      available: true,
      created_at: "2026-12-24T10:00:00Z",
    },
    {
      id: "demo-2",
      kind: "product",
      name: "لابتوب Dell Latitude 7490 — Core i5 / 8GB / SSD 256GB",
      price: 9800,
      description: "لابتوب أعمال خفيف واستعمال ممتاز، مناسب للشغل والدراسة، مع شاحن أصلي.",
      image_url: "",
      available: true,
      created_at: "2026-12-23T10:00:00Z",
    },
    {
      id: "demo-3",
      kind: "product",
      name: "هارد SSD Kingston 480GB",
      price: 1350,
      description: "ترقية سريعة للكمبيوتر أو اللابتوب، سرعة قراءة وكتابة عالية.",
      image_url: "",
      available: true,
      created_at: "2026-12-22T10:00:00Z",
    },
    {
      id: "demo-4",
      kind: "product",
      name: "رامات DDR4 8GB — 3200MHz",
      price: 950,
      description: "رامة 8 جيجا سرعة 3200MHz، متوافقة مع أغلب الأجهزة الحديثة.",
      image_url: "",
      available: true,
      created_at: "2026-12-21T10:00:00Z",
    },
    {
      id: "demo-5",
      kind: "product",
      name: "ماوس لاسلكي Logitech M185",
      price: 480,
      description: "ماوس لاسلكي عملي وخفيف، بطارية تدوم طويلاً.",
      image_url: "",
      available: true,
      created_at: "2026-12-20T10:00:00Z",
    },
    {
      id: "demo-6",
      kind: "product",
      name: "شاشة Samsung 22 بوصة — Full HD",
      price: 3200,
      description: "شاشة Full HD بحالة ممتازة، مناسبة للمكتب أو المذاكرة.",
      image_url: "",
      available: true,
      created_at: "2026-12-19T10:00:00Z",
    },
    {
      id: "demo-7",
      kind: "product",
      name: "كاميرا مراقبة Hikvision 2MP",
      price: 850,
      description: "كاميرا داخلية بدقة Full HD مع رؤية ليلية، تشمل كابل ووصلة.",
      image_url: "",
      available: true,
      created_at: "2026-12-18T10:00:00Z",
    },
    {
      id: "demo-8",
      kind: "service",
      name: "تركيب وتشغيل تكييف",
      price: 0,
      description: "تركيب كافة أنواع التكييفات، والأسعار حسب نوع الجهاز ومكان التركيب — كلمنا للمعاينة.",
      image_url: "",
      available: true,
      created_at: "2026-12-17T10:00:00Z",
    },
    {
      id: "demo-9",
      kind: "service",
      name: "توريد وتركيب كاميرات مراقبة",
      price: 0,
      description: "أنظمة كاميرات مراقبة للمنازل والمحلات — السعر حسب عدد الكاميرات والمساحة.",
      image_url: "",
      available: true,
      created_at: "2026-12-16T10:00:00Z",
    },
  ];

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  /* ===== التخزين المحلي (وضع تجريبي) ===== */
  function readDemo() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch (err) {
      console.warn("demo read failed:", err);
    }
    const seeded = DEMO_PRODUCTS.map((p) => Object.assign({}, p));
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(seeded));
    } catch (err) {
      /* التخزين المحلي مش متاح — نرجع البيانات من الذاكرة */
    }
    return seeded;
  }

  function writeDemo(list) {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    } catch (err) {
      throw new Error("مساحة التخزين التجريبية ممتلئة — قلل الصور أو اربط Supabase.");
    }
  }

  function sanitizeProduct(item) {
    return {
      name: String(item.name || "").trim(),
      kind: item.kind === "service" ? "service" : "product",
      price: Number(item.price) > 0 ? Number(item.price) : 0,
      description: String(item.description || "").trim(),
      image_url: String(item.image_url || "").trim(),
      available: item.available !== false,
    };
  }

  /* ===== CRUD ===== */
  async function listProducts() {
    if (client) {
      const { data, error } = await client
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }
    return readDemo()
      .slice()
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }

  async function addProduct(item) {
    const clean = sanitizeProduct(item);
    if (!clean.name) throw new Error("اسم المنتج مطلوب");
    if (client) {
      const { data, error } = await client
        .from("products")
        .insert(clean)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const list = readDemo();
    const row = Object.assign({}, clean, { id: uid(), created_at: nowIso() });
    list.unshift(row);
    writeDemo(list);
    return row;
  }

  async function updateProduct(id, item) {
    const clean = sanitizeProduct(item);
    if (!clean.name) throw new Error("اسم المنتج مطلوب");
    if (client) {
      const { data, error } = await client
        .from("products")
        .update(clean)
        .eq("id", id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const list = readDemo();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) throw new Error("المنتج غير موجود");
    list[index] = Object.assign({}, list[index], clean);
    writeDemo(list);
    return list[index];
  }

  async function deleteProduct(id) {
    if (client) {
      const { error } = await client.from("products").delete().eq("id", id);
      if (error) throw new Error(error.message);
      return;
    }
    const list = readDemo().filter((p) => p.id !== id);
    writeDemo(list);
  }

  /* ===== الصور ===== */
  function compressImage(file, maxSide = 1200, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        /* خلفية بيضاء عشان الصور الشفافة (PNG) متطلعش سودة */
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("تعذر تجهيز الصورة"))),
          "image/jpeg",
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("ملف الصورة غير صالح"));
      };
      img.src = url;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("تعذر قراءة الصورة"));
      reader.readAsDataURL(blob);
    });
  }

  async function uploadImage(file) {
    if (!file) return "";
    if (!String(file.type || "").startsWith("image/")) {
      throw new Error("الملف لازم يكون صورة");
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new Error("الصورة كبيرة جداً (الحد الأقصى 8 ميجا)");
    }
    const blob = await compressImage(file);
    if (client) {
      const path = "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
      const { error } = await client.storage
        .from(BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) throw new Error("فشل رفع الصورة: " + error.message);
      const { data } = client.storage.from(BUCKET).getPublicUrl(path);
      return data.publicUrl;
    }
    return blobToDataUrl(blob);
  }

  /* ===== المصادقة ===== */
  function isConfigured() {
    return Boolean(client);
  }

  function hasConfig() {
    return hasKeys;
  }

  async function signIn(email, password) {
    if (!client) throw new Error("Supabase مش متظبط — راجع js/config.js");
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || ""),
    });
    if (error) throw new Error(error.message);
    return data.session;
  }

  async function signOut() {
    if (client) await client.auth.signOut();
  }

  async function getSession() {
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session || null;
  }

  function onAuthChange(callback) {
    if (!client) return;
    client.auth.onAuthStateChange((event, session) => callback(event, session));
  }

  /* ===== مساعدات مشتركة ===== */
  function formatPrice(price) {
    const n = Number(price) || 0;
    if (n <= 0) return "حسب الطلب";
    return n.toLocaleString("en-US") + " ج.م";
  }

  function waLink(text) {
    const digits = String(cfg.whatsapp || "").replace(/\D/g, "");
    return (
      "https://wa.me/" +
      digits +
      (text ? "?text=" + encodeURIComponent(text) : "")
    );
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  window.Store = {
    listProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    uploadImage,
    signIn,
    signOut,
    getSession,
    onAuthChange,
    isConfigured,
    hasConfig,
    formatPrice,
    waLink,
    escapeHtml,
  };
})();
