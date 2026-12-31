/* OriginalSoft — لوحة التحكم */
(function () {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const escapeHtml = (value) => Store.escapeHtml(value);

  const THUMB_ICONS = {
    product:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    service:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  };

  let rows = [];
  let editingId = null;
  let currentImageUrl = "";
  let pendingFile = null;

  /* ===== توست ===== */
  let toastTimer = null;
  function toast(message, type) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.className = "toast" + (type === "error" ? " error" : "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3400);
  }

  function setBanner(message, type) {
    const el = $("#noticeBanner");
    if (!el) return;
    if (!message) {
      el.hidden = true;
      return;
    }
    el.textContent = message;
    el.className = "banner " + (type || "warn");
    el.hidden = false;
  }

  /* ===== الشاشات ===== */
  function showLogin() {
    $("#loginView").hidden = false;
    $("#dashboardView").hidden = true;
    const logout = $("#logoutBtn");
    if (logout) logout.hidden = true;
  }

  async function showDashboard() {
    $("#loginView").hidden = true;
    $("#dashboardView").hidden = false;
    const logout = $("#logoutBtn");
    if (logout) logout.hidden = !Store.isConfigured();
    await refresh();
  }

  function translateAuthError(message) {
    const text = String(message || "");
    if (/invalid login credentials/i.test(text)) {
      return "بيانات الدخول غير صحيحة — راجع الإيميل وكلمة السر.";
    }
    if (/email not confirmed/i.test(text)) {
      return "الإيميل مش متأكد — فعّله من Supabase أو استخدم Add user مع Auto Confirm.";
    }
    if (/failed to fetch|network/i.test(text)) {
      return "تعذر الاتصال بالسيرفر — اتأكد من الإنترنت وحاول تاني.";
    }
    return text || "حصل خطأ غير معروف";
  }

  /* ===== قائمة المعروض ===== */
  function rowHtml(p) {
    const isService = p.kind === "service";
    const available = p.available !== false;
    const thumb = p.image_url
      ? '<img src="' + escapeHtml(p.image_url) + '" alt="" loading="lazy" onerror="this.remove()" />'
      : THUMB_ICONS[isService ? "service" : "product"];

    return (
      '<div class="admin-item' + (available ? "" : " is-off") + '" data-id="' + escapeHtml(p.id) + '">' +
      '<div class="admin-thumb">' + thumb + "</div>" +
      '<div class="admin-item-info">' +
      '<div class="admin-item-name">' + escapeHtml(p.name) + "</div>" +
      '<div class="admin-item-meta">' +
      '<span class="pill ' + (isService ? "service" : "product") + '">' + (isService ? "خدمة" : "منتج") + "</span>" +
      "<span>" + escapeHtml(Store.formatPrice(p.price)) + "</span>" +
      (available ? "" : '<span class="pill off">غير متاح</span>') +
      "</div>" +
      "</div>" +
      '<div class="admin-item-actions">' +
      '<button type="button" class="mini-btn" data-action="edit">تعديل</button>' +
      '<button type="button" class="mini-btn" data-action="toggle">' + (available ? "إيقاف" : "تفعيل") + "</button>" +
      '<button type="button" class="mini-btn danger" data-action="delete">حذف</button>' +
      "</div>" +
      "</div>"
    );
  }

  function renderAdminList() {
    const list = $("#adminList");
    if (!list) return;
    if (!rows.length) {
      list.innerHTML = '<div class="admin-empty">لسه مفيش حاجة مضافة — ضيف أول منتج أو خدمة من الفورم.</div>';
      return;
    }
    list.innerHTML = rows.map(rowHtml).join("");
  }

  function updateStats() {
    const products = rows.filter((p) => p.kind !== "service").length;
    const services = rows.filter((p) => p.kind === "service").length;
    const statP = $("#statProducts");
    const statS = $("#statServices");
    if (statP) statP.textContent = String(products);
    if (statS) statS.textContent = String(services);
  }

  async function refresh() {
    try {
      rows = await Store.listProducts();
      renderAdminList();
      updateStats();
    } catch (err) {
      console.error(err);
      toast("تعذر تحميل المعروض: " + (err.message || "خطأ"), "error");
    }
  }

  /* ===== الفورم ===== */
  function setPreview(url) {
    const wrap = $("#imagePreviewWrap");
    const img = $("#imagePreview");
    if (!wrap || !img) return;
    if (url) {
      img.src = url;
      wrap.hidden = false;
    } else {
      img.removeAttribute("src");
      wrap.hidden = true;
    }
  }

  function resetForm() {
    editingId = null;
    currentImageUrl = "";
    pendingFile = null;
    const form = $("#productForm");
    if (form) form.reset();
    const kind = $("#fieldKind");
    if (kind) kind.value = "product";
    const price = $("#fieldPrice");
    if (price) price.value = "0";
    const available = $("#fieldAvailable");
    if (available) available.checked = true;
    setPreview("");
    const title = $("#formTitle");
    if (title) title.textContent = "إضافة منتج / خدمة";
    const save = $("#saveBtn");
    if (save) {
      save.textContent = "إضافة";
      save.disabled = false;
    }
    const cancel = $("#cancelEditBtn");
    if (cancel) cancel.hidden = true;
  }

  function startEdit(product) {
    editingId = product.id;
    currentImageUrl = product.image_url || "";
    pendingFile = null;
    $("#fieldName").value = product.name || "";
    $("#fieldKind").value = product.kind === "service" ? "service" : "product";
    $("#fieldPrice").value = Number(product.price) || 0;
    $("#fieldDesc").value = product.description || "";
    $("#fieldAvailable").checked = product.available !== false;
    $("#fieldImage").value = "";
    setPreview(currentImageUrl);
    $("#formTitle").textContent = "تعديل: " + (product.name || "");
    $("#saveBtn").textContent = "حفظ التعديلات";
    $("#cancelEditBtn").hidden = false;
    const form = $("#productForm");
    if (form) form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const saveBtn = $("#saveBtn");
    const name = $("#fieldName").value.trim();
    if (!name) {
      toast("اكتب اسم المنتج أو الخدمة", "error");
      return;
    }
    const priceValue = $("#fieldPrice").value;
    const price = Math.max(0, Number(priceValue) || 0);

    saveBtn.disabled = true;
    const previousLabel = saveBtn.textContent;
    saveBtn.textContent = "جاري الحفظ…";

    try {
      let imageUrl = currentImageUrl;
      if (pendingFile) {
        imageUrl = await Store.uploadImage(pendingFile);
      }
      const payload = {
        name: name,
        kind: $("#fieldKind").value === "service" ? "service" : "product",
        price: price,
        description: $("#fieldDesc").value.trim(),
        image_url: imageUrl,
        available: $("#fieldAvailable").checked,
      };

      if (editingId) {
        await Store.updateProduct(editingId, payload);
        toast("تم حفظ التعديلات");
      } else {
        await Store.addProduct(payload);
        toast("تمت الإضافة بنجاح");
      }
      resetForm();
      await refresh();
    } catch (err) {
      console.error(err);
      toast("حصل خطأ: " + (err.message || "حاول تاني"), "error");
    } finally {
      saveBtn.disabled = false;
      if (saveBtn.textContent === "جاري الحفظ…") saveBtn.textContent = previousLabel;
    }
  }

  function bindForm() {
    const form = $("#productForm");
    if (form) form.addEventListener("submit", handleSubmit);

    const cancel = $("#cancelEditBtn");
    if (cancel) cancel.addEventListener("click", resetForm);

    const fileInput = $("#fieldImage");
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
          pendingFile = null;
          setPreview(currentImageUrl);
          return;
        }
        pendingFile = file;
        setPreview(URL.createObjectURL(file));
      });
    }

    const clearBtn = $("#clearImageBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        pendingFile = null;
        currentImageUrl = "";
        const input = $("#fieldImage");
        if (input) input.value = "";
        setPreview("");
      });
    }
  }

  /* ===== أحداث القائمة ===== */
  function bindList() {
    const list = $("#adminList");
    if (!list) return;
    list.addEventListener("click", async (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const item = btn.closest("[data-id]");
      if (!item) return;
      const id = item.dataset.id;
      const product = rows.find((p) => p.id === id);
      if (!product) return;

      const action = btn.dataset.action;

      if (action === "edit") {
        startEdit(product);
        return;
      }

      if (action === "toggle") {
        btn.disabled = true;
        try {
          const updated = Object.assign({}, product, { available: !(product.available !== false) });
          await Store.updateProduct(id, updated);
          toast(updated.available ? "تم تفعيل المنتج" : "تم إيقاف المنتج");
          await refresh();
        } catch (err) {
          console.error(err);
          toast("تعذر التحديث: " + (err.message || "خطأ"), "error");
          btn.disabled = false;
        }
        return;
      }

      if (action === "delete") {
        if (!window.confirm('حذف "' + product.name + '" نهائياً؟')) return;
        btn.disabled = true;
        try {
          await Store.deleteProduct(id);
          if (editingId === id) resetForm();
          toast("تم الحذف");
          await refresh();
        } catch (err) {
          console.error(err);
          toast("تعذر الحذف: " + (err.message || "خطأ"), "error");
          btn.disabled = false;
        }
      }
    });
  }

  /* ===== الدخول ===== */
  function bindLogin() {
    const form = $("#loginForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const errorEl = $("#loginError");
      const loginBtn = $("#loginBtn");
      if (errorEl) errorEl.hidden = true;
      loginBtn.disabled = true;
      loginBtn.textContent = "جاري الدخول…";
      try {
        await Store.signIn($("#loginEmail").value.trim(), $("#loginPass").value);
        $("#loginPass").value = "";
        await showDashboard();
      } catch (err) {
        console.error(err);
        if (errorEl) {
          errorEl.textContent = translateAuthError(err.message);
          errorEl.hidden = false;
        }
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "دخول";
      }
    });

    const logout = $("#logoutBtn");
    if (logout) {
      logout.addEventListener("click", async () => {
        logout.disabled = true;
        try {
          await Store.signOut();
          resetForm();
          showLogin();
        } catch (err) {
          console.error(err);
          toast("تعذر تسجيل الخروج", "error");
        } finally {
          logout.disabled = false;
        }
      });
    }
  }

  /* ===== بدء التشغيل ===== */
  async function init() {
    bindForm();
    bindList();
    bindLogin();

    if (!Store.isConfigured()) {
      if (Store.hasConfig()) {
        setBanner(
          "الإعدادات موجودة بس تعذر تحميل مكتبة Supabase — اتأكد من اتصال الإنترنت وأعد تحميل الصفحة.",
          "error"
        );
        return;
      }
      setBanner(
        "وضع تجريبي: المنتجات بتتحفظ على المتصفح ده بس (مش هتظهر لزوار الموقع). عشان الحفظ الحقيقي، اربط Supabase وحط المفاتيح في js/config.js.",
        "warn"
      );
      $("#dashboardView").hidden = false;
      await refresh();
      return;
    }

    Store.onAuthChange((event) => {
      if (event === "SIGNED_OUT") showLogin();
    });

    const session = await Store.getSession();
    if (session) {
      await showDashboard();
    } else {
      showLogin();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
