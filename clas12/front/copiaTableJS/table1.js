const body = document.querySelector("#table-body");
const addCityButton = document.querySelector("#add-city-button");
const cityForm = document.querySelector("#city-form");
const CITIES_ENDPOINT = "/api/v1/ciudades?limit=100&sort=ciudad&order=asc";
let currentCities = [];

function showMessage(message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");

  cell.className = "empty";
  cell.colSpan = 4;
  cell.textContent = message;
  row.append(cell);
  body.replaceChildren(row);
}

function renderCities(cities) {
  currentCities = cities;
  body.replaceChildren();

  if (cities.length === 0) {
    showMessage("No se encontraron ciudades.");
    return;
  }

  cities.forEach((city) => {
    const row = document.createElement("tr");

    [city.id, city.ciudad, city.pais].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });

    const actionsCell = document.createElement("td");
    actionsCell.className = "row-actions";
    actionsCell.append(
      createActionButton("Modificar", "edit", city.id, "edit-button"),
      createActionButton("Borrar", "delete", city.id, "delete-button"),
    );
    row.append(actionsCell);

    body.append(row);
  });
}

function createActionButton(label, action, cityId, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `action-button ${className}`;
  button.dataset.action = action;
  button.dataset.cityId = cityId;
  button.textContent = label;
  button.setAttribute("aria-label", `${label} ciudad ${cityId}`);
  return button;
}

async function loadCities() {
  try {
    const response = await fetch(CITIES_ENDPOINT);
    const payload = await response.json();

    if (!response.ok || !payload.success || !Array.isArray(payload.data)) {
      throw new Error(payload.error?.message || "No fue posible consultar las ciudades.");
    }

    renderCities(payload.data);
  } catch (error) {
    console.error("Error al cargar las ciudades:", error);
    showMessage("No fue posible cargar las ciudades.");
  }
}

function listenAddCityButton() {
  addCityButton.addEventListener("click", () => {
    cityForm.open();
  });

  cityForm.addEventListener("city-saved", () => {
    loadCities();
  });
}

async function deleteCity(city, button) {
  const confirmed = window.confirm(
    `¿Desea borrar la ciudad "${city.ciudad}"?`,
  );

  if (!confirmed) {
    return;
  }

  button.disabled = true;

  try {
    const response = await fetch(`/api/v1/ciudades/${city.id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.error?.message || "No fue posible borrar la ciudad.");
    }

    await loadCities();
  } catch (error) {
    window.alert(error.message);
    button.disabled = false;
  }
}

function listenTableActions() {
  body.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
      return;
    }

    const cityId = Number(button.dataset.cityId);
    const city = currentCities.find((item) => item.id === cityId);

    if (!city) {
      return;
    }

    if (button.dataset.action === "edit") {
      cityForm.open(city);
      return;
    }

    if (button.dataset.action === "delete") {
      deleteCity(city, button);
    }
  });
}

listenAddCityButton();
listenTableActions();
loadCities();
