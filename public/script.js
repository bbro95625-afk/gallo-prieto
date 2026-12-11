const menuGrid = document.querySelector("#menu-grid");
const filtersContainer = document.querySelector("#menu-filters");
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
const menuModal = document.querySelector("#menu-modal");
const galleryModal = document.querySelector("#gallery-modal");
const reviewForm = document.querySelector("#review-form");
const reviewStatus = document.querySelector("#review-status");
const reviewList = document.querySelector("#review-list");
const reviewSummary = document.querySelector("#review-summary");
const reviewCount = document.querySelector("#review-count");
const reviewModeNote = document.querySelector("#review-mode-note");
const businessStatus = document.querySelector("#business-status");
const selectedRating = { value: 0 };
const reviewStorageKey = "gallo-prieto-preview-reviews";
const isLocalPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const supabaseConfig = window.GALLO_SUPABASE_CONFIG;
const supabaseClient = window.supabase && supabaseConfig?.url && supabaseConfig?.anonKey
  ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey)
  : null;
const menuCategories = [
  "Entradas",
  "Platos principales",
  "Carnes y pollo",
  "Especialidades",
  "Bebidas",
  "Cubetazos",
  "Shots",
  "Vinos",
  "Otros platos"
];

let menuItems = [];
let reviewBackend = null;
let approvedReviews = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function updateBusinessStatus() {
  if (!businessStatus) return;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Santo_Domingo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  const currentMinutes = hour * 60 + minute;
  const isOpen = currentMinutes >= 15 * 60 + 30 || currentMinutes < 2 * 60;
  businessStatus.textContent = isOpen ? "Abierto ahora" : "Cerrado";
  businessStatus.classList.toggle("is-open", isOpen);
  businessStatus.classList.toggle("is-closed", !isOpen);
}

async function loadMenu() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from("menu_items")
      .select("category,name,description,price,image_url,image_note")
      .eq("is_published", true)
      .order("position", { ascending: true });

    if (!error && data?.length) {
      menuItems = data.map((item) => ({
        ...item,
        image: item.image_url,
        imageNote: item.image_note
      }));
      document.querySelector("#menu-data-note").hidden = true;
      renderFilters();
      renderMenu("Todos");
      return;
    }

    if (error) {
      console.error("No se pudo cargar el menú desde Supabase:", error.message);
      showMenuDataNote("La base de datos aún no está lista; mostramos el catálogo local de prueba.");
    } else {
      showMenuDataNote("Todavía no hay productos publicados en Supabase; mostramos el catálogo local de prueba.");
    }
  }

  try {
    let response;
    if (isLocalPreview) response = await fetch("/api/menu");
    if (!response || !response.ok) response = await fetch("./data/menu.json");
    if (!response.ok) response = await fetch("../data/menu.json");
    if (!response.ok) throw new Error(`No se pudo cargar el menú (${response.status})`);
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error("El formato del menú no es válido");
    menuItems = items;
    if (isLocalPreview && !supabaseClient) {
      showMenuDataNote("Catálogo local de vista previa.");
    }
    renderFilters();
    renderMenu("Todos");
  } catch (error) {
    console.error("Error cargando la carta:", error);
    menuGrid.innerHTML = '<p class="menu-message">No pudimos cargar la carta. Inténtalo de nuevo más tarde.</p>';
  }
}

function showMenuDataNote(message) {
  const note = document.querySelector("#menu-data-note");
  note.textContent = message;
  note.hidden = false;
}

async function loadEvents() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from("events")
    .select("id,title,starts_at,description,image_url,status,artists(name,image_url)")
    .in("status", ["published", "completed"])
    .order("starts_at", { ascending: true });

  if (error) {
    console.error("No se pudieron cargar los eventos desde Supabase:", error.message);
    return;
  }
  if (!data?.length) return;

  const now = Date.now();
  document.querySelector("#event-empty").hidden = true;
  document.querySelector("#event-grid").innerHTML = data.map((event) => {
    const startsAt = new Date(event.starts_at);
    const weekAhead = now + 7 * 24 * 60 * 60 * 1000;
    const status = event.status === "completed" || startsAt.getTime() < now
      ? "Evento realizado"
      : startsAt.getTime() <= weekAhead ? "Esta semana" : "Próximamente";
    const artist = event.artists?.name || "Artista por confirmar";
    const imageUrl = event.image_url || event.artists?.image_url;
    const image = imageUrl
      ? `<img src="${escapeHTML(imageUrl)}" alt="Foto oficial de ${escapeHTML(artist)}" loading="lazy">`
      : '<span class="event-card-placeholder" aria-hidden="true">♫</span>';

    return `
      <article class="event-card reveal is-visible">
        <div class="event-card-image">${image}<span class="event-status">${status}</span></div>
        <div class="event-card-content">
          <p class="eyebrow">${startsAt.toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h3>${escapeHTML(event.title)}</h3>
          <p class="event-artist">${escapeHTML(artist)}</p>
          <p>${escapeHTML(event.description || "Más información pronto.")}</p>
          <span class="event-time">${startsAt.toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" })}</span>
        </div>
      </article>
    `;
  }).join("");
}

async function loadGallery() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from("gallery_items")
    .select("category,image_url,alt_text,is_illustrative")
    .eq("is_published", true)
    .order("position", { ascending: true });

  if (error) {
    console.error("No se pudo cargar la galería desde Supabase:", error.message);
    return;
  }
  if (!data?.length) return;

  document.querySelector(".gallery-grid").innerHTML = data.map((item, index) => {
    const label = item.is_illustrative ? "Imagen ilustrativa" : escapeHTML(item.category);
    return `
      <button class="gallery-item${index === 0 ? " gallery-item-large" : ""} reveal is-visible" type="button"
        data-image="${escapeHTML(item.image_url)}" data-alt="${escapeHTML(item.alt_text)}">
        <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.alt_text)}" loading="lazy">
        ${item.is_illustrative ? `<span>${label}</span>` : ""}
      </button>
    `;
  }).join("");
}

function renderFilters() {
  const categories = [...new Set([...menuCategories, ...menuItems.map((item) => item.category).filter(Boolean)])];
  filtersContainer.innerHTML = ["Todos", ...categories].map((category, index) => `
    <button class="filter${index === 0 ? " active" : ""}" type="button" data-category="${escapeHTML(category)}" aria-pressed="${index === 0}">
      ${escapeHTML(category === "Todos" ? "Todo" : category)}
    </button>
  `).join("");
}

function renderMenu(category) {
  const visibleItems = category === "Todos"
    ? menuItems
    : menuItems.filter((item) => item.category === category);

  if (!visibleItems.length) {
    menuGrid.innerHTML = '<p class="menu-message">Todavía no hay productos publicados en esta categoría.</p>';
    return;
  }

  menuGrid.innerHTML = visibleItems.map((item) => {
    const name = escapeHTML(item.name);
    const image = escapeHTML(item.image || getCategoryImage(item.category));
    const description = escapeHTML(item.description || "Descripción pendiente de confirmación.");
    const categoryName = escapeHTML(item.category || "Otros platos");
    const imageNote = escapeHTML(item.imageNote || "Foto ilustrativa");
    const price = item.price == null
      ? "Consultar"
      : `RD$ ${Number(item.price).toLocaleString("es-DO")}`;

    return `
      <article class="menu-card reveal is-visible">
        <button class="menu-photo-open" type="button" data-menu-name="${name}" aria-label="Ampliar foto ilustrativa de ${name}">
          <span class="menu-card-image">
            <img src="${image}" alt="${imageNote}: ${name}" loading="lazy">
            <span class="menu-category-tag">${categoryName}</span>
            <span class="image-note">${imageNote}</span>
          </span>
        </button>
        <div class="menu-card-content">
          <div>
            <button class="menu-item-open" type="button" data-menu-name="${name}" aria-label="Ver detalles de ${name}">
              <h3>${name}</h3>
            </button>
            <p>${description}</p>
            <span class="price-pending">${price}</span>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function openMenuModal(item) {
  const modalImage = document.querySelector("#menu-modal-image");
  modalImage.src = item.image || getCategoryImage(item.category);
  modalImage.alt = `${item.imageNote || "Foto ilustrativa"}: ${item.name}`;
  document.querySelector("#menu-modal-category").textContent = item.category || "";
  document.querySelector("#menu-modal-title").textContent = item.name;
  document.querySelector("#menu-modal-description").textContent =
    `${item.description || "Descripción pendiente de confirmación."} · ${item.price == null ? "Precio por confirmar." : `RD$ ${Number(item.price).toLocaleString("es-DO")}`}`;
  menuModal.showModal();
}

function getCategoryImage(category) {
  const categoryImages = {
    Entradas: "https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=900&q=85",
    "Platos principales": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
    "Carnes y pollo": "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=900&q=85",
    Especialidades: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
    Bebidas: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=85",
    Cubetazos: "https://images.unsplash.com/photo-1608270586620-248524c67de9?auto=format&fit=crop&w=900&q=85",
    Shots: "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=900&q=85",
    Vinos: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=900&q=85"
  };
  return categoryImages[category] || categoryImages["Platos principales"];
}

filtersContainer.addEventListener("click", (event) => {
  const button = event.target.closest(".filter");
  if (!button) return;

  filtersContainer.querySelectorAll(".filter").forEach((filter) => {
    const active = filter === button;
    filter.classList.toggle("active", active);
    filter.setAttribute("aria-pressed", String(active));
  });
  renderMenu(button.dataset.category);
});

menuGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".menu-item-open, .menu-photo-open");
  if (!button) return;
  const item = menuItems.find((menuItem) => menuItem.name === button.dataset.menuName);
  if (item) openMenuModal(item);
});

document.querySelectorAll(".menu-modal-close").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

[menuModal, galleryModal].forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

document.querySelector(".gallery-grid").addEventListener("click", (event) => {
  const button = event.target.closest(".gallery-item");
  if (!button) return;
  const image = document.querySelector("#gallery-modal-image");
  image.src = button.dataset.image;
  image.alt = button.dataset.alt;
  galleryModal.showModal();
});

menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.textContent = isOpen ? "×" : "☰";
});

nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});

function getPreviewReviews() {
  try {
    const stored = JSON.parse(localStorage.getItem(reviewStorageKey) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    console.error("No se pudieron leer las opiniones de vista previa:", error);
    return [];
  }
}

function renderReviews() {
  const isPreview = reviewBackend === "local";
  const reviews = isPreview ? getPreviewReviews() : approvedReviews;
  reviewCount.textContent = `${reviews.length} ${reviews.length === 1 ? "opinión" : "opiniones"}`;
  reviewSummary.textContent = reviews.length
    ? `${isPreview ? "Promedio de esta vista previa" : "Promedio de opiniones aprobadas"}: ${(reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)} de 5`
    : isPreview ? "Aún no hay opiniones en esta vista previa." : "Aún no hay opiniones aprobadas.";

  reviewList.innerHTML = reviews.map((review) => `
    <article class="review-card">
      <div class="review-card-heading">
        <strong>${escapeHTML(review.name)}</strong>
        <span class="review-stars" aria-label="${review.rating} de 5 estrellas">${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</span>
      </div>
      <p>${escapeHTML(review.comment)}</p>
      <time datetime="${escapeHTML(review.created_at || review.date)}">${new Date(review.created_at || review.date).toLocaleDateString("es-DO", { year: "numeric", month: "long", day: "numeric" })}</time>
      ${isPreview ? "<small>Vista previa local · Solo visible en este navegador</small>" : ""}
    </article>
  `).join("");
}

function resetReviewForm() {
  reviewForm.reset();
  selectedRating.value = 0;
  document.querySelectorAll(".star-button").forEach((star) => {
    star.classList.remove("selected");
    star.setAttribute("aria-pressed", "false");
  });
}

async function initializeReviews() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from("reviews")
      .select("name,rating,comment,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error) {
      reviewBackend = "supabase";
      approvedReviews = data || [];
      reviewModeNote.textContent = "Las opiniones enviadas pasan por moderación antes de publicarse.";
      reviewForm.querySelectorAll("input, textarea, button").forEach((control) => {
        control.disabled = false;
      });
      renderReviews();
      return;
    }

    console.error("No se pudieron cargar las opiniones desde Supabase:", error.message);
  }

  if (isLocalPreview) {
    reviewBackend = "local";
    reviewModeNote.textContent = "Modo de prueba local: las opiniones se guardan solo en este navegador y no se publican ni se envían al restaurante.";
    reviewModeNote.classList.add("is-preview");
    renderReviews();
    return;
  }

  reviewForm.querySelectorAll("input, textarea, button").forEach((control) => {
    control.disabled = true;
  });
  reviewModeNote.textContent = "El servicio seguro de opiniones aún no está disponible. Inténtalo más tarde.";
  renderReviews();
}

document.querySelectorAll(".star-button").forEach((button) => {
  button.addEventListener("click", () => {
    selectedRating.value = Number(button.dataset.rating);
    document.querySelectorAll(".star-button").forEach((star) => {
      const active = Number(star.dataset.rating) <= selectedRating.value;
      star.classList.toggle("selected", active);
      star.setAttribute("aria-pressed", String(active));
    });
  });
});

reviewForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (reviewBackend === "supabase") {
    const formData = new FormData(reviewForm);
    const payload = {
      name: String(formData.get("name") || "").trim(),
      comment: String(formData.get("comment") || "").trim(),
      rating: selectedRating.value
    };
    if (!payload.rating) {
      reviewStatus.textContent = "Selecciona una calificación de 1 a 5 estrellas.";
      return;
    }
    try {
      const { error } = await supabaseClient.functions.invoke("submit-review", { body: payload });
      if (error) throw error;
      resetReviewForm();
      reviewStatus.textContent = "Opinión recibida. Aparecerá después de la moderación.";
    } catch (error) {
      console.error("No se pudo enviar la opinión:", error);
      reviewStatus.textContent = "No se pudo enviar la opinión. Inténtalo más tarde.";
    }
    return;
  }
  if (reviewBackend !== "local") return;

  const formData = new FormData(reviewForm);
  const name = String(formData.get("name") || "").trim();
  const comment = String(formData.get("comment") || "").trim();
  if (!selectedRating.value) {
    reviewStatus.textContent = "Selecciona una calificación de 1 a 5 estrellas.";
    return;
  }
  if (name.length < 2 || comment.length < 10) {
    reviewStatus.textContent = "Escribe tu nombre y una opinión de al menos 10 caracteres.";
    return;
  }

  const reviews = getPreviewReviews();
  const recentDuplicate = reviews.some((review) =>
    review.name.toLowerCase() === name.toLowerCase()
      && review.comment.toLowerCase() === comment.toLowerCase()
  );
  if (recentDuplicate) {
    reviewStatus.textContent = "Esta misma opinión ya está guardada en la vista previa.";
    return;
  }

  reviews.unshift({ name, comment, rating: selectedRating.value, date: new Date().toISOString() });
  try {
    localStorage.setItem(reviewStorageKey, JSON.stringify(reviews.slice(0, 100)));
  } catch (error) {
    console.error("No se pudo guardar la opinión de vista previa:", error);
    reviewStatus.textContent = "No se pudo guardar la opinión en este navegador.";
    return;
  }
  resetReviewForm();
  reviewStatus.textContent = "Guardada solo en esta vista previa local.";
  renderReviews();
});

document.querySelector("#contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = String(formData.get("name") || "").trim();
  const message = String(formData.get("message") || "").trim();
  if (!name || !message) return;
  const text = `Hola, soy ${name}. ${message}`;
  const url = `https://wa.me/18493884239?text=${encodeURIComponent(text)}`;
  window.open(url, "_blank", "noopener,noreferrer");
  document.querySelector("#contact-status").textContent = "Se abrió WhatsApp con tu mensaje listo para enviar.";
});

document.documentElement.classList.add("js");
if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => revealObserver.observe(element));
} else {
  document.querySelectorAll(".reveal").forEach((element) => element.classList.add("is-visible"));
}

initializeReviews();
loadMenu();
loadEvents();
loadGallery();
updateBusinessStatus();
window.setInterval(updateBusinessStatus, 60_000);
