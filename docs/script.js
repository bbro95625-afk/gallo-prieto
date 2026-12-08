const menuGrid = document.querySelector("#menu-grid");
const filters = document.querySelectorAll(".filter");
const categoryCards = document.querySelectorAll(".category-card");
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
const menuModal = document.querySelector("#menu-modal");
const menuModalClose = document.querySelector(".menu-modal-close");
const menuModalImage = document.querySelector("#menu-modal-image");
const menuModalCategory = document.querySelector("#menu-modal-category");
const menuModalTitle = document.querySelector("#menu-modal-title");
const menuModalDescription = document.querySelector("#menu-modal-description");

let menuItems = [];

const staticMenu = [
  { category: "Bebidas", name: "Refrescos", description: "Coca-Cola y 7UP.", image: "https://images.unsplash.com/photo-1581636625402-29b2a704ef13?auto=format&fit=crop&w=900&q=85" },
  { category: "Bebidas", name: "Club Soda Canada Dry", image: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=85" },
  { category: "Bebidas", name: "Canada Dry", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=85" },
  { category: "Bebidas", name: "Frozen", description: "Sabores: fresa, chinola o limón.", image: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=85" },
  { category: "Bebidas", name: "Jugos naturales", description: "Sabores: chinola, tamarindo o piña.", image: "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=900&q=85" },
  { category: "Cubetazos", name: "Presidente normal (6 unidades)", image: "https://images.unsplash.com/photo-1535958636474-b021ee887b13?auto=format&fit=crop&w=900&q=85" },
  { category: "Cubetazos", name: "Presidente (6 unidades)", image: "https://images.unsplash.com/photo-1608270586620-248524c67de9?auto=format&fit=crop&w=900&q=85" },
  { category: "Cubetazos", name: "Modelo (6 unidades)", image: "https://images.unsplash.com/photo-1618183479302-1e0aa382c36b?auto=format&fit=crop&w=900&q=85" },
  { category: "Cubetazos", name: "Modelo Negra (6 unidades)", image: "https://images.unsplash.com/photo-1567696911980-2eed69a46042?auto=format&fit=crop&w=900&q=85" },
  { category: "Cubetazos", name: "Corona (6 unidades)", image: "https://images.unsplash.com/photo-1577133803904-1de6f0b76b00?auto=format&fit=crop&w=900&q=85" },
  { category: "Shots", name: "Tequila Patrón", image: "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=900&q=85" },
  { category: "Vinos", name: "Sin Fronteras Cabernet", image: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=900&q=85" },
  { category: "Vinos", name: "Casillero del Diablo", image: "https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=900&q=85" },
  { category: "Vinos", name: "Carlo Rossi", description: "Rosa y tinto.", image: "https://images.unsplash.com/photo-1474722883778-792e7990302f?auto=format&fit=crop&w=900&q=85" }
];

async function loadMenu() {
  try {
    const response = await fetch("/api/menu");
    if (!response.ok) throw new Error("No se pudo cargar el menú");
    menuItems = await response.json();
  } catch (error) {
    menuItems = staticMenu;
  }
  renderMenu("Todos");
}

function selectCategory(category) {
  const selectedFilter = [...filters].find((filter) => filter.dataset.category === category);
  if (!selectedFilter) return;

  filters.forEach((filter) => filter.classList.remove("active"));
  selectedFilter.classList.add("active");
  renderMenu(category);
}

function renderMenu(category) {
  const visibleItems = category === "Todos"
    ? menuItems
    : menuItems.filter((item) => item.category === category);

  menuGrid.innerHTML = visibleItems.map((item) => {
    const imageUrl = item.image || getCategoryImage(item.category);
    const image = `<div class="menu-card-image"><img src="${imageUrl}" alt="${item.name}" loading="lazy"><span>${item.category}</span></div>`;
    const price = item.price == null ? "" : `<strong>RD$ ${item.price}</strong>`;

    return `
    <article class="menu-card menu-card-clickable" tabindex="0" role="button" aria-label="Ver foto de ${item.name}" data-menu-name="${item.name}">
      ${image}
      <div class="menu-card-content">
        <div>
          <h3>${item.name}</h3>

          function getCategoryImage(category) {
            const categoryImages = {
              Bebidas: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=85",
              Cubetazos: "https://images.unsplash.com/photo-1608270586620-248524c67de9?auto=format&fit=crop&w=900&q=85",
              Shots: "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=900&q=85",
              Vinos: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=900&q=85"
            };
            return categoryImages[category] || categoryImages.Bebidas;
          }

          function openMenuModal(item) {
            menuModalImage.src = item.image || getCategoryImage(item.category);
            menuModalImage.alt = item.name;
            menuModalCategory.textContent = item.category;
            menuModalTitle.textContent = item.name;
            menuModalDescription.textContent = item.description || `Vista de ${item.name}.`;
            menuModal.showModal();
          }

          menuGrid.addEventListener("click", (event) => {
            const card = event.target.closest(".menu-card-clickable");
            if (!card) return;
            const item = menuItems.find((menuItem) => menuItem.name === card.dataset.menuName);
            if (item) openMenuModal(item);
          });

          menuGrid.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            const card = event.target.closest(".menu-card-clickable");
            if (!card) return;
            event.preventDefault();
            const item = menuItems.find((menuItem) => menuItem.name === card.dataset.menuName);
            if (item) openMenuModal(item);
          });

          menuModalClose.addEventListener("click", () => menuModal.close());
          menuModal.addEventListener("click", (event) => {
            if (event.target === menuModal) menuModal.close();
          });</h3>
          ${item.description ? `<p>${item.description}</p>` : ""}
        </div>
        ${price}
      </div>
    </article>
  `;
  }).join("");
}

filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    selectCategory(filter.dataset.category);
  });
});

categoryCards.forEach((card) => {
  card.addEventListener("click", () => {
    selectCategory(card.dataset.menuCategory);
  });
});

menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", isOpen);
  menuToggle.textContent = isOpen ? "×" : "☰";
});

document.querySelectorAll(".nav a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});

async function loadInfo() {
  try {
    const response = await fetch("/api/info");
    if (!response.ok) throw new Error("No se pudo cargar la información");
    const info = await response.json();
    document.querySelector("#address").textContent = info.address;
    document.querySelector("#phone").textContent = info.phone;
  } catch (error) {
    console.error(error);
  }
}

const foodTrailItems = ["🍕", "🍔", "🍟", "🍩", "🍰", "🥨", "🍓"];
let lastTrailPosition = { x: -40, y: -40 };
let nextFoodTrailItem = 0;
const activeFoodTrail = new Set();

function createFoodTrail(event) {
  if (event.pointerType && event.pointerType !== "mouse") return;
  if (Math.hypot(event.clientX - lastTrailPosition.x, event.clientY - lastTrailPosition.y) < 36) return;

  lastTrailPosition = { x: event.clientX, y: event.clientY };
  const food = document.createElement("span");
  food.className = "food-trail";
  food.setAttribute("aria-hidden", "true");
  food.textContent = foodTrailItems[nextFoodTrailItem];
  nextFoodTrailItem = (nextFoodTrailItem + 1) % foodTrailItems.length;
  food.style.left = `${event.clientX}px`;
  food.style.top = `${event.clientY}px`;
  food.style.setProperty("--trail-drift-x", `${Math.round(Math.random() * 48 - 24)}px`);
  food.style.setProperty("--trail-drift-y", `${Math.round(Math.random() * -32 - 12)}px`);

  if (activeFoodTrail.size >= 18) {
    const oldestFood = activeFoodTrail.values().next().value;
    oldestFood.remove();
    activeFoodTrail.delete(oldestFood);
  }

  activeFoodTrail.add(food);
  food.addEventListener("animationend", () => {
    activeFoodTrail.delete(food);
    food.remove();
  }, { once: true });
  document.body.appendChild(food);
}

window.addEventListener("mousemove", createFoodTrail, { passive: true });
window.addEventListener("pointermove", createFoodTrail, { passive: true });

loadMenu();
loadInfo();
