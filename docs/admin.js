const config = window.GALLO_SUPABASE_CONFIG;
const client = window.supabase && config?.url && config?.anonKey
  ? window.supabase.createClient(config.url, config.anonKey)
  : null;

const loginPanel = document.querySelector("#admin-login-panel");
const loginForm = document.querySelector("#admin-login-form");
const loginStatus = document.querySelector("#admin-login-status");
const dashboard = document.querySelector("#admin-dashboard");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setStatus(id, message) {
  document.querySelector(`#${id}`).textContent = message;
}

function setFormBusy(form, busy) {
  form.querySelectorAll("button[type=submit]").forEach((button) => {
    button.disabled = busy;
  });
}

function showAdminError(area, error) {
  console.error(`Error en administración (${area}):`, error);
  setStatus(`${area}-status`, "No se pudo completar la operación. Revisa la conexión y los permisos.");
}

async function checkAdminAccess(session) {
  if (!session) {
    dashboard.hidden = true;
    loginPanel.hidden = false;
    return false;
  }
  const { data, error } = await client
    .from("admin_users")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error("No se pudo validar la cuenta administrativa:", error.message);
    setStatus("admin-login-status", "No se pudo validar el acceso. Confirma que ejecutaste supabase/schema.sql.");
    dashboard.hidden = true;
    loginPanel.hidden = false;
    return false;
  }
  if (!data) {
    await client.auth.signOut();
    setStatus("admin-login-status", "Esta cuenta no tiene permisos de administrador.");
    dashboard.hidden = true;
    loginPanel.hidden = false;
    return false;
  }

  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#admin-welcome").textContent = `Sesión iniciada: ${session.user.email}`;
  await Promise.all([loadProducts(), loadArtists(), loadEvents(), loadGallery(), loadReviews()]);
  return true;
}

if (!client) {
  document.querySelector("#admin-setup-note").textContent = "No se pudo cargar Supabase. Revisa la configuración pública del proyecto y vuelve a cargar.";
  loginForm.querySelectorAll("input, button").forEach((control) => {
    control.disabled = true;
  });
} else {
  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("No se pudo leer la sesión administrativa:", error.message);
      setStatus("admin-login-status", "No se pudo comprobar la sesión. Inténtalo de nuevo.");
      return;
    }
    return checkAdminAccess(data.session);
  });
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) return;
  const email = document.querySelector("#admin-email").value.trim();
  const password = document.querySelector("#admin-password").value;
  setFormBusy(loginForm, true);
  setStatus("admin-login-status", "");
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  setFormBusy(loginForm, false);
  if (error) {
    console.error("No se pudo iniciar sesión:", error.message);
    setStatus(
      "admin-login-status",
      error.message === "Invalid login credentials"
        ? "Cuenta o contraseña incorrecta. Crea o confirma la cuenta en Supabase Authentication y vuelve a intentarlo."
        : "No se pudo iniciar sesión. Revisa la conexión y la configuración de Supabase."
    );
    return;
  }
  await checkAdminAccess(data.session);
});

document.querySelector("#admin-logout").addEventListener("click", async () => {
  const { error } = await client.auth.signOut();
  if (error) {
    console.error("No se pudo cerrar la sesión:", error.message);
    return;
  }
  dashboard.hidden = true;
  loginPanel.hidden = false;
  loginForm.reset();
  setStatus("admin-login-status", "Sesión cerrada.");
});

document.querySelector(".admin-tabs").addEventListener("click", (event) => {
  const button = event.target.closest(".admin-tab");
  if (!button) return;
  document.querySelectorAll(".admin-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
  document.querySelectorAll(".admin-panel").forEach((panel) => {
    const active = panel.id === `panel-${button.dataset.tab}`;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
});

async function uploadImage(file, folder) {
  if (!file) return null;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("La imagen debe ser JPG, PNG o WebP y pesar menos de 10 MB.");
  }
  const extension = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { data, error } = await client.storage.from("restaurant-media").upload(path, file, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw error;
  return client.storage.from("restaurant-media").getPublicUrl(data.path).data.publicUrl;
}

async function loadProducts() {
  const list = document.querySelector("#product-list");
  const { data, error } = await client.from("menu_items").select("*").order("position").order("name");
  if (error) {
    console.error("No se pudieron cargar los productos:", error.message);
    list.innerHTML = '<p class="admin-empty">No se cargó el catálogo. Verifica las tablas y políticas RLS.</p>';
    return;
  }
  list.innerHTML = data.length ? data.map((item) => `
    <article class="admin-list-row">
      <div><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.category)} · ${item.price == null ? "Precio pendiente" : `RD$ ${Number(item.price).toLocaleString("es-DO")}`} · ${item.is_published ? "Publicado" : "Borrador"}</p></div>
      <div class="admin-list-actions"><button type="button" data-action="edit-product" data-id="${item.id}">Editar</button><button type="button" class="danger" data-action="delete-product" data-id="${item.id}">Eliminar</button></div>
    </article>
  `).join("") : '<p class="admin-empty">Todavía no hay productos. Puedes importar el catálogo local o agregarlos con el formulario.</p>';
}

document.querySelector("#product-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  setFormBusy(form, true);
  try {
    const file = formData.get("image");
    const imageUrl = await uploadImage(file?.size ? file : null, "menu");
    const payload = {
      category: String(formData.get("category")).trim(),
      name: String(formData.get("name")).trim(),
      description: String(formData.get("description") || "").trim(),
      price: formData.get("price") === "" ? null : Number(formData.get("price")),
      image_url: imageUrl || String(formData.get("image_url") || "").trim() || null,
      image_note: formData.get("is_illustrative") ? "Foto ilustrativa" : "Foto oficial",
      is_published: Boolean(formData.get("is_published"))
    };
    const id = String(formData.get("id") || "");
    const result = id
      ? await client.from("menu_items").update(payload).eq("id", id)
      : await client.from("menu_items").insert(payload);
    if (result.error) throw result.error;
    form.reset();
    form.elements.namedItem("id").value = "";
    setStatus("product-status", "Producto guardado.");
    await loadProducts();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("La imagen")) {
      setStatus("product-status", error.message);
    } else {
      console.error("No se pudo guardar el producto:", error);
      setStatus("product-status", "No se pudo guardar el producto. Verifica los datos y permisos.");
    }
  } finally {
    setFormBusy(form, false);
  }
});

document.querySelector("#product-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { data: item, error: readError } = await client.from("menu_items").select("*").eq("id", button.dataset.id).single();
  if (readError) {
    console.error("No se pudo leer el producto:", readError.message);
    setStatus("product-status", "No se pudo cargar el producto seleccionado.");
    return;
  }
  if (button.dataset.action === "edit-product") {
    const form = document.querySelector("#product-form");
    form.elements.namedItem("id").value = item.id;
    form.elements.namedItem("name").value = item.name;
    form.elements.namedItem("category").value = item.category;
    form.elements.namedItem("description").value = item.description || "";
    form.elements.namedItem("price").value = item.price ?? "";
    form.elements.namedItem("image_url").value = item.image_url || "";
    form.elements.namedItem("is_illustrative").checked = item.image_note === "Foto ilustrativa";
    form.elements.namedItem("is_published").checked = item.is_published;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!window.confirm(`¿Eliminar "${item.name}" del menú?`)) return;
  const { error } = await client.from("menu_items").delete().eq("id", item.id);
  if (error) {
    console.error("No se pudo eliminar el producto:", error.message);
    setStatus("product-status", "No se pudo eliminar el producto.");
    return;
  }
  setStatus("product-status", "Producto eliminado.");
  await loadProducts();
});

document.querySelector("#import-menu").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch("./data/menu.json");
    if (!response.ok) throw new Error(`No se pudo leer el catálogo local (${response.status}).`);
    const menu = await response.json();
    const payload = menu.map((item, position) => ({
      category: item.category,
      name: item.name,
      description: item.description || "",
      price: item.price ?? null,
      image_url: item.image || null,
      image_note: item.imageNote || "Foto ilustrativa",
      is_published: true,
      position
    }));
    const { error } = await client.from("menu_items").insert(payload);
    if (error) throw error;
    setStatus("product-status", `Se importaron ${payload.length} productos. Confirma datos y precios antes de publicar.`);
    await loadProducts();
  } catch (error) {
    console.error("No se pudo importar el catálogo:", error);
    setStatus("product-status", "No se pudo importar el catálogo. Puede que ya haya sido importado.");
  } finally {
    button.disabled = false;
  }
});

async function loadArtists() {
  const { data, error } = await client.from("artists").select("*").order("name");
  const list = document.querySelector("#artist-list");
  if (error) {
    console.error("No se pudieron cargar artistas:", error.message);
    list.innerHTML = '<p class="admin-empty">No se pudieron cargar los artistas.</p>';
    return;
  }
  list.innerHTML = data.length ? data.map((artist) => `
    <article class="admin-list-row">
      <div><h3>${escapeHTML(artist.name)}</h3><p>${escapeHTML(artist.bio || "Sin descripción")} · ${artist.is_published ? "Publicado" : "Borrador"}</p></div>
      <div class="admin-list-actions"><button type="button" data-action="edit-artist" data-id="${artist.id}">Editar</button><button type="button" class="danger" data-action="delete-artist" data-id="${artist.id}">Eliminar</button></div>
    </article>
  `).join("") : '<p class="admin-empty">No hay artistas registrados.</p>';

  const select = document.querySelector("#event-artist");
  select.innerHTML = '<option value="">Artista por confirmar</option>' + data.map((artist) =>
    `<option value="${artist.id}">${escapeHTML(artist.name)}</option>`
  ).join("");
}

document.querySelector("#artist-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const payload = {
    name: String(formData.get("name")).trim(),
    bio: String(formData.get("bio") || "").trim(),
    image_url: String(formData.get("image_url") || "").trim() || null,
    is_published: Boolean(formData.get("is_published"))
  };
  const id = String(formData.get("id") || "");
  const result = id
    ? await client.from("artists").update(payload).eq("id", id)
    : await client.from("artists").insert(payload);
  if (result.error) return showAdminError("artist", result.error);
  form.reset();
  form.elements.namedItem("id").value = "";
  setStatus("artist-status", "Artista guardado.");
  await loadArtists();
});

document.querySelector("#artist-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { data: artist, error } = await client.from("artists").select("*").eq("id", button.dataset.id).single();
  if (error) return showAdminError("artist", error);
  if (button.dataset.action === "edit-artist") {
    const form = document.querySelector("#artist-form");
    form.elements.namedItem("id").value = artist.id;
    form.elements.namedItem("name").value = artist.name;
    form.elements.namedItem("bio").value = artist.bio || "";
    form.elements.namedItem("image_url").value = artist.image_url || "";
    form.elements.namedItem("is_published").checked = artist.is_published;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!window.confirm(`¿Eliminar "${artist.name}"?`)) return;
  const result = await client.from("artists").delete().eq("id", artist.id);
  if (result.error) return showAdminError("artist", result.error);
  setStatus("artist-status", "Artista eliminado.");
  await Promise.all([loadArtists(), loadEvents()]);
});

async function loadEvents() {
  const { data, error } = await client.from("events").select("*,artists(name)").order("starts_at", { ascending: false });
  const list = document.querySelector("#event-list");
  if (error) {
    console.error("No se pudieron cargar eventos:", error.message);
    list.innerHTML = '<p class="admin-empty">No se pudieron cargar los eventos.</p>';
    return;
  }
  list.innerHTML = data.length ? data.map((event) => `
    <article class="admin-list-row">
      <div><h3>${escapeHTML(event.title)}</h3><p>${escapeHTML(event.artists?.name || "Artista por confirmar")} · ${new Date(event.starts_at).toLocaleString("es-DO")} · ${escapeHTML(event.status)}</p></div>
      <div class="admin-list-actions"><button type="button" data-action="edit-event" data-id="${event.id}">Editar</button><button type="button" class="danger" data-action="delete-event" data-id="${event.id}">Eliminar</button></div>
    </article>
  `).join("") : '<p class="admin-empty">No hay eventos registrados.</p>';
}

document.querySelector("#event-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const payload = {
    title: String(formData.get("title")).trim(),
    artist_id: String(formData.get("artist_id") || "") || null,
    starts_at: new Date(String(formData.get("starts_at"))).toISOString(),
    description: String(formData.get("description") || "").trim(),
    status: String(formData.get("status"))
  };
  const id = String(formData.get("id") || "");
  const result = id
    ? await client.from("events").update(payload).eq("id", id)
    : await client.from("events").insert(payload);
  if (result.error) return showAdminError("event", result.error);
  form.reset();
  form.elements.namedItem("id").value = "";
  setStatus("event-status", "Evento guardado.");
  await loadEvents();
});

document.querySelector("#event-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { data: item, error } = await client.from("events").select("*").eq("id", button.dataset.id).single();
  if (error) return showAdminError("event", error);
  if (button.dataset.action === "edit-event") {
    const form = document.querySelector("#event-form");
    const localDate = new Date(new Date(item.starts_at).getTime() - new Date(item.starts_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    form.elements.namedItem("id").value = item.id;
    form.elements.namedItem("title").value = item.title;
    form.elements.namedItem("artist_id").value = item.artist_id || "";
    form.elements.namedItem("starts_at").value = localDate;
    form.elements.namedItem("description").value = item.description || "";
    form.elements.namedItem("status").value = item.status;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!window.confirm(`¿Eliminar "${item.title}"?`)) return;
  const result = await client.from("events").delete().eq("id", item.id);
  if (result.error) return showAdminError("event", result.error);
  setStatus("event-status", "Evento eliminado.");
  await loadEvents();
});

document.querySelector("#gallery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  setFormBusy(form, true);
  try {
    const id = String(formData.get("id") || "");
    const image = formData.get("image");
    if (!id && !image?.size) throw new Error("Selecciona una fotografía para subir.");

    const payload = {
      category: String(formData.get("category")),
      alt_text: String(formData.get("alt_text")).trim(),
      is_illustrative: Boolean(formData.get("is_illustrative")),
      is_published: Boolean(formData.get("is_published"))
    };
    if (image?.size) payload.image_url = await uploadImage(image, "gallery");
    const result = id
      ? await client.from("gallery_items").update(payload).eq("id", id)
      : await client.from("gallery_items").insert(payload);
    if (result.error) throw result.error;
    form.reset();
    setStatus("gallery-status", id ? "Fotografía actualizada." : "Fotografía subida.");
    await loadGallery();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("La imagen")) {
      setStatus("gallery-status", error.message);
    } else if (error instanceof Error && error.message.startsWith("Selecciona")) {
      setStatus("gallery-status", error.message);
    } else {
      console.error("No se pudo guardar la fotografía:", error);
      setStatus("gallery-status", "No se pudo guardar la fotografía. Verifica el archivo y los permisos.");
    }
  } finally {
    setFormBusy(form, false);
  }
});

document.querySelector("#gallery-form").addEventListener("reset", () => {
  document.querySelector("#gallery-submit").textContent = "Subir fotografía";
  setStatus("gallery-status", "");
});

async function loadGallery() {
  const { data, error } = await client.from("gallery_items").select("*").order("position").order("created_at", { ascending: false });
  const list = document.querySelector("#gallery-list");
  if (error) {
    console.error("No se pudo cargar la galería:", error.message);
    list.innerHTML = '<p class="admin-empty">No se pudo cargar la galería.</p>';
    return;
  }
  list.innerHTML = data.length ? data.map((item) => `
    <article class="admin-list-row">
      <div><h3>${escapeHTML(item.alt_text)}</h3><p>${escapeHTML(item.category)} · ${item.is_illustrative ? "Ilustrativa" : "Foto oficial"} · ${item.is_published ? "Publicada" : "Borrador"}</p></div>
      <div class="admin-list-actions"><button type="button" data-action="edit-gallery" data-id="${item.id}">Editar</button><button type="button" data-action="toggle-gallery" data-id="${item.id}" data-published="${item.is_published}">${item.is_published ? "Ocultar" : "Publicar"}</button><button type="button" class="danger" data-action="delete-gallery" data-id="${item.id}">Eliminar</button></div>
    </article>
  `).join("") : '<p class="admin-empty">Todavía no hay fotografías en la galería.</p>';
}

document.querySelector("#gallery-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "edit-gallery") {
    const { data: item, error } = await client.from("gallery_items").select("*").eq("id", button.dataset.id).single();
    if (error) return showAdminError("gallery", error);
    const form = document.querySelector("#gallery-form");
    form.elements.namedItem("id").value = item.id;
    form.elements.namedItem("category").value = item.category;
    form.elements.namedItem("alt_text").value = item.alt_text;
    form.elements.namedItem("is_illustrative").checked = item.is_illustrative;
    form.elements.namedItem("is_published").checked = item.is_published;
    document.querySelector("#gallery-submit").textContent = "Actualizar fotografía";
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  let result;
  if (button.dataset.action === "toggle-gallery") {
    result = await client.from("gallery_items").update({ is_published: button.dataset.published !== "true" }).eq("id", button.dataset.id);
  } else {
    if (!window.confirm("¿Eliminar esta fotografía de la galería?")) return;
    result = await client.from("gallery_items").delete().eq("id", button.dataset.id);
  }
  if (result.error) return showAdminError("gallery", result.error);
  await loadGallery();
});

async function loadReviews() {
  const { data, error } = await client.from("reviews").select("*").order("created_at", { ascending: false });
  const list = document.querySelector("#review-admin-list");
  if (error) {
    console.error("No se pudieron cargar las opiniones para moderar:", error.message);
    list.innerHTML = '<p class="admin-empty">No se pudieron cargar las opiniones.</p>';
    return;
  }
  list.innerHTML = data.length ? data.map((review) => `
    <article class="admin-list-row">
      <div><h3>${escapeHTML(review.name)} · ${review.rating}/5</h3><p>${escapeHTML(review.comment)} · ${new Date(review.created_at).toLocaleString("es-DO")} · ${escapeHTML(review.status)}</p></div>
      <div class="admin-list-actions"><button type="button" data-action="approve-review" data-id="${review.id}">Aprobar</button><button type="button" class="danger" data-action="reject-review" data-id="${review.id}">Rechazar</button></div>
    </article>
  `).join("") : '<p class="admin-empty">No hay opiniones para moderar.</p>';
}

document.querySelector("#review-admin-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const status = button.dataset.action === "approve-review" ? "approved" : "rejected";
  const { error } = await client.from("reviews").update({ status }).eq("id", button.dataset.id);
  if (error) {
    console.error("No se pudo moderar la opinión:", error.message);
    document.querySelector("#review-admin-list").insertAdjacentHTML("afterbegin", '<p class="admin-empty">No se pudo guardar la moderación.</p>');
    return;
  }
  await loadReviews();
});
