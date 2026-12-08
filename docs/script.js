const menuGrid = document.querySelector("#menu-grid");
const filters = document.querySelectorAll(".filter");
const categoryCards = document.querySelectorAll(".category-card");
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

let menuItems = [];

const staticMenu = [
  { category: "Bebidas", name: "Refrescos", description: "Coca-Cola y 7UP." },
  { category: "Bebidas", name: "Club Soda Canada Dry" },
  { category: "Bebidas", name: "Canada Dry" },
  { category: "Bebidas", name: "Frozen", description: "Sabores: fresa, chinola o limón." },
  { category: "Bebidas", name: "Jugos naturales", description: "Sabores: chinola, tamarindo o piña." },
  { category: "Cubetazos", name: "Presidente normal (6 unidades)" },
  { category: "Cubetazos", name: "Presidente (6 unidades)" },
  { category: "Cubetazos", name: "Modelo (6 unidades)" },
  { category: "Cubetazos", name: "Modelo Negra (6 unidades)" },
  { category: "Cubetazos", name: "Corona (6 unidades)" },
  { category: "Shots", name: "Tequila Patrón" },
  { category: "Vinos", name: "Sin Fronteras Cabernet" },
  { category: "Vinos", name: "Casillero del Diablo" },
  { category: "Vinos", name: "Carlo Rossi", description: "Rosa y tinto." }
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
    const image = item.image
      ? `<div class="menu-card-image"><img src="${item.image}" alt="${item.name}" loading="lazy"><span>${item.category}</span></div>`
      : "";
    const price = item.price == null ? "" : `<strong>RD$ ${item.price}</strong>`;

    return `
    <article class="menu-card${item.image ? "" : " menu-card-text"}">
      ${image}
      <div class="menu-card-content">
        <div>
          <h3>${item.name}</h3>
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
