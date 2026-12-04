const body = document.querySelector("#table-body");
const addCityButton = document.querySelector("#add-city-button");
const cityForm = document.querySelector("#city-form");
const tableInfo = document.querySelector("#table-info");
const pagination = document.querySelector("#pagination");
const pageSizeSelect = document.querySelector("#page-size");
const sortButtons = document.querySelectorAll("button[data-sort]");
const CITIES_ENDPOINT = "/api/v1/ciudades";
let pageSize = Number(pageSizeSelect.value);
let currentPage = 1;
let sortKey = "ciudad";
let sortOrder = "asc";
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

function createPaginationButton(label, page, options = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.page = page;
  button.disabled = options.disabled ?? false;

  if (options.current) {
    button.setAttribute("aria-current", "page");
  }

  return button;
}

function renderPagination(meta) {
  const { page, limit, total, pages } = meta;
  const firstRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const lastRecord = Math.min(page * limit, total);

  tableInfo.textContent = `Mostrando ${firstRecord} a ${lastRecord} de ${total} registros`;
  pagination.replaceChildren();
  pagination.append(
    createPaginationButton("Anterior", page - 1, { disabled: page <= 1 }),
  );

  for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
    pagination.append(
      createPaginationButton(String(pageNumber), pageNumber, {
        current: pageNumber === page,
      }),
    );
  }

  pagination.append(
    createPaginationButton("Siguiente", page + 1, {
      disabled: page >= pages || pages === 0,
    }),
  );
}

async function loadCities(page = currentPage) {
  try {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      sort: sortKey,
      order: sortOrder,
    });
    const response = await fetch(`${CITIES_ENDPOINT}?${query}`);
    const payload = await response.json();

    if (
      !response.ok
      || !payload.success
      || !Array.isArray(payload.data)
      || !payload.meta
    ) {
      throw new Error(payload.error?.message || "No fue posible consultar las ciudades.");
    }

    if (payload.data.length === 0 && payload.meta.total > 0 && page > 1) {
      currentPage = Math.max(1, payload.meta.pages);
      await loadCities(currentPage);
      return;
    }

    currentPage = payload.meta.page;
    renderCities(payload.data);
    renderPagination(payload.meta);
  } catch (error) {
    console.error("Error al cargar las ciudades:", error);
    showMessage("No fue posible cargar las ciudades.");
    tableInfo.textContent = "";
    pagination.replaceChildren();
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

function listenPagination() {
  pagination.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-page]");

    if (!button || button.disabled) {
      return;
    }

    const selectedPage = Number(button.dataset.page);

    if (!Number.isInteger(selectedPage) || selectedPage < 1 || selectedPage === currentPage) {
      return;
    }

    currentPage = selectedPage;
    loadCities(currentPage);
  });
}

function listenPageSizeSelector() {
  pageSizeSelect.addEventListener("change", () => {
    const selectedSize = Number(pageSizeSelect.value);

    if (!Number.isInteger(selectedSize) || selectedSize < 1 || selectedSize > 100) {
      return;
    }

    pageSize = selectedSize;
    currentPage = 1;
    loadCities(currentPage);
  });
}

function updateSortIndicators() {
  sortButtons.forEach((button) => {
    const header = button.closest("th");
    const isActive = button.dataset.sort === sortKey;

    header.setAttribute(
      "aria-sort",
      isActive
        ? (sortOrder === "asc" ? "ascending" : "descending")
        : "none",
    );
  });
}

function listenColumnSorting() {
  sortButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedKey = button.dataset.sort;

      if (selectedKey === sortKey) {
        sortOrder = sortOrder === "asc" ? "desc" : "asc";
      } else {
        sortKey = selectedKey;
        sortOrder = "asc";
      }

      currentPage = 1;
      updateSortIndicators();
      loadCities(currentPage);
    });
  });
}

listenAddCityButton();
listenTableActions();
listenPagination();
listenPageSizeSelector();
listenColumnSorting();
updateSortIndicators();
loadCities();
