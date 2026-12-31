/* OriginalSoft — منطق واجهة المتجر */
(function () {
  "use strict";

  const cfg = window.SHOP_CONFIG || {};
  const state = { products: [], kind: "all", query: "" };
  const $ = (selector) => document.querySelector(selector);

  const PLACEHOLDER_ICONS = {
    product:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    service:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  };

  function escapeHtml(value) {
    return Store.escapeHtml(value);
  }

  function setText(selector, value) {
    const el = $(selector);
    if (el) el.textContent = value == null ? "" : String(value);
  }

  function hydrateConfig() {
    const demoBanner = $("#demoBanner");
    if (demoBanner) demoBanner.hidden = Store.isConfigured();

    const defaultMsg = "أهلاً OriginalSoft، عايز أستفسر عن خدماتكم";
    const waHref = Store.waLink(defaultMsg);
    ["#headerWa", "#heroWa", "#waFloat"].forEach((selector) => {
      const el = $(selector);
      if (el) el.href = waHref;
    });

    const contactWa = $("#contactWa");
    if (contactWa) contactWa.href = Store.waLink("أهلاً OriginalSoft، عندي استفسار");
    const headerWa = $("#headerWa");
    if (headerWa) headerWa.href = Store.waLink("أهلاً OriginalSoft، عايز أستفسر عن منتج");

    const phone = String(cfg.phone || "").trim();
    const telHref = "tel:" + phone.replace(/\s+/g, "");
    const phoneLink = $("#phoneLink");
    if (phoneLink) {
      phoneLink.textContent = phone || "—";
      phoneLink.href = telHref;
    }
    const contactCall = $("#contactCall");
    if (contactCall) contactCall.href = telHref;

    setText("#instapayHandle", cfg.instapay || "—");
    setText(
      "#deliveryText",
      cfg.deliveryNote || "التوصيل متاح لجميع المناطق — تواصل معنا لمعرفة التفاصيل."
    );
    setText("#addressText", cfg.address || "—");
    setText("#footerAddress", cfg.address || "—");
    setText("#hoursText", cfg.workingHours || "—");
    setText("#footerHours", cfg.workingHours || "—");
    setText("#year", String(new Date().getFullYear()));
  }

  function bindCopyButton() {
    const copyBtn = $("#copyInstapay");
    if (!copyBtn) return;
    copyBtn.addEventListener("click", async () => {
      const value = String(cfg.instapay || "").trim();
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
      } catch (err) {
        const range = document.createRange();
        const target = $("#instapayHandle");
        if (target) {
          range.selectNodeContents(target);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        try {
          document.execCommand("copy");
        } catch (err2) {
          /* تجاهل */
        }
      }
      const original = copyBtn.textContent;
      copyBtn.textContent = "تم النسخ";
      setTimeout(() => {
        copyBtn.textContent = original;
      }, 1600);
    });
  }

  function bindNav() {
    const nav = $("#mainNav");
    const toggle = $("#navToggle");
    if (!nav || !toggle) return;
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  function bindFilters() {
    const tabs = $("#kindTabs");
    if (tabs) {
      tabs.addEventListener("click", (event) => {
        const btn = event.target.closest(".tab");
        if (!btn) return;
        state.kind = btn.dataset.kind || "all";
        tabs.querySelectorAll(".tab").forEach((tab) => {
          const active = tab === btn;
          tab.classList.toggle("active", active);
          tab.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderCatalog();
      });
    }
    const search = $("#searchInput");
    if (search) {
      search.addEventListener("input", () => {
        state.query = search.value || "";
        renderCatalog();
      });
    }
  }

  /* ===== الكتالوج ===== */
  function renderSkeleton() {
    const grid = $("#productGrid");
    const status = $("#catalogStatus");
    const empty = $("#emptyState");
    if (status) status.innerHTML = "";
    if (empty) empty.hidden = true;
    if (!grid) return;
    grid.innerHTML = Array.from({ length: 6 })
      .map(
        () =>
          '<div class="card skeleton-card" aria-hidden="true">' +
          '<div class="sk-media"></div>' +
          '<div class="sk-body"><div class="sk-line w60"></div><div class="sk-line"></div><div class="sk-line w80"></div></div>' +
          "</div>"
      )
      .join("");
  }

  function showCatalogError(message) {
    const grid = $("#productGrid");
    const status = $("#catalogStatus");
    const empty = $("#emptyState");
    if (grid) grid.innerHTML = "";
    if (empty) empty.hidden = true;
    if (!status) return;
    status.innerHTML =
      '<div class="catalog-error"><p>تعذر تحميل المنتجات: ' +
      escapeHtml(message) +
      '</p><button class="btn btn-primary btn-sm" id="retryBtn" type="button">إعادة المحاولة</button></div>';
    const retry = $("#retryBtn");
    if (retry) retry.addEventListener("click", loadProducts);
  }

  function productCard(p) {
    const isService = p.kind === "service";
    const available = p.available !== false;
    const priceText = Store.formatPrice(p.price);
    const orderMsg = isService
      ? "أهلاً OriginalSoft، عايز أحجز: " + p.name + " — " + priceText
      : "أهلاً OriginalSoft، عايز أطلب: " + p.name + " — " + priceText;

    const img = p.image_url
      ? '<img src="' +
        escapeHtml(p.image_url) +
        '" alt="' +
        escapeHtml(p.name) +
        '" loading="lazy" onerror="this.remove()" />'
      : "";

    const action = available
      ? '<a class="btn btn-primary btn-block order-btn" href="' +
        escapeHtml(Store.waLink(orderMsg)) +
        '" target="_blank" rel="noopener">' +
        (isService ? "احجز الخدمة" : "اطلب عبر واتساب") +
        "</a>"
      : '<span class="btn btn-disabled btn-block">غير متاح حالياً</span>';

    return (
      '<article class="card product-card">' +
      '<div class="card-media">' +
      img +
      PLACEHOLDER_ICONS[isService ? "service" : "product"] +
      '<span class="kind-badge ' +
      (isService ? "service" : "product") +
      '">' +
      (isService ? "خدمة" : "منتج") +
      "</span>" +
      "</div>" +
      '<div class="card-body">' +
      '<h3 class="card-title">' +
      escapeHtml(p.name) +
      "</h3>" +
      '<p class="card-desc">' +
      escapeHtml(p.description || "") +
      "</p>" +
      '<div class="card-bottom">' +
      '<span class="price">' +
      escapeHtml(priceText) +
      "</span>" +
      action +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function renderCatalog() {
    const grid = $("#productGrid");
    const empty = $("#emptyState");
    if (!grid) return;

    const q = state.query.trim().toLowerCase();
    const list = state.products.filter((p) => {
      if (state.kind !== "all" && p.kind !== state.kind) return false;
      if (!q) return true;
      const haystack = String(p.name || "") + " " + String(p.description || "");
      return haystack.toLowerCase().includes(q);
    });

    grid.innerHTML = list.map(productCard).join("");

    if (empty) {
      if (list.length === 0) {
        empty.textContent =
          state.products.length === 0
            ? "لسه مفيش حاجة معروضة — قريب جداً."
            : "لا توجد نتائج مطابقة — جرّب كلمة تانية أو غيّر الفلتر.";
        empty.hidden = false;
      } else {
        empty.hidden = true;
      }
    }
  }

  async function loadProducts() {
    renderSkeleton();
    try {
      const data = await Store.listProducts();
      state.products = Array.isArray(data) ? data : [];
      renderCatalog();
    } catch (err) {
      console.error(err);
      showCatalogError((err && err.message) || "خطأ غير معروف");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    hydrateConfig();
    bindCopyButton();
    bindNav();
    bindFilters();
    loadProducts();
  });
})();
