"use strict";

const STORAGE_MATERIAS_KEY = "studentflow_materias";

const MATERIAS_RESPALDO = [
  { id: 1, usuarioId: 1, nombre: "Algoritmos", codigo: "ALG-101", color: "#63C66D", creditos: 4, activa: true },
  { id: 2, usuarioId: 1, nombre: "Inteligencia Artificial", codigo: "IA-202", color: "#74A7F7", creditos: 3, activa: true },
  { id: 3, usuarioId: 1, nombre: "Bases de Datos", codigo: "BD-203", color: "#A689F5", creditos: 3, activa: true },
  { id: 4, usuarioId: 1, nombre: "Desarrollo Web", codigo: "WEB-204", color: "#FFA33A", creditos: 4, activa: true },
  { id: 5, usuarioId: 1, nombre: "Matematicas Discretas", codigo: "MAT-205", color: "#F5629D", creditos: 3, activa: true }
];

let materias = [];
let editingId = null;
let searchQuery = "";

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeColor(hex) {
  const clean = String(hex ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
    return clean.toUpperCase();
  }
  return "#7C3AED";
}

function normalizeMateria(item, index) {
  if (Array.isArray(item)) {
    return {
      id: item[0] ?? index + 1,
      usuarioId: item[1] ?? 1,
      nombre: item[2] ?? "",
      codigo: item[3] ?? "",
      color: normalizeColor(item[4]),
      creditos: Number(item[5] ?? 3),
      activa: Boolean(item[6] ?? true)
    };
  }

  return {
    id: item.id ?? index + 1,
    usuarioId: item.usuarioId ?? 1,
    nombre: item.nombre ?? "",
    codigo: item.codigo ?? "",
    color: normalizeColor(item.color),
    creditos: Number(item.creditos ?? 3),
    activa: Boolean(item.activa ?? true)
  };
}

function persistMaterias() {
  localStorage.setItem(STORAGE_MATERIAS_KEY, JSON.stringify(materias));
}

async function cargarMateriasIniciales() {
  const saved = localStorage.getItem(STORAGE_MATERIAS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        materias = parsed.map(normalizeMateria);
        renderMaterias();
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  const rutasPosibles = [
    "./materias.json",
    "./data/materias.json",
    "./js/materias.json",
    "../materias.json"
  ];

  for (const ruta of rutasPosibles) {
    try {
      const response = await fetch(ruta);
      if (response.ok) {
        const rawData = await response.json();
        if (Array.isArray(rawData) && rawData.length > 0) {
          materias = rawData.map(normalizeMateria);
          persistMaterias();
          renderMaterias();
          return;
        }
      }
    } catch (error) {
      console.warn(`No se pudo cargar desde ${ruta}:`, error);
    }
  }

  materias = MATERIAS_RESPALDO.map(normalizeMateria);
  persistMaterias();
  renderMaterias();
}

function resetForm() {
  const form = document.getElementById("materia-form");
  const title = document.getElementById("materia-form-title");
  const colorInput = document.getElementById("color");
  const colorText = document.getElementById("color-texto");

  if (!form) return;
  form.reset();
  editingId = null;
  if (title) title.textContent = "Nueva materia";
  if (colorInput) colorInput.value = "#7c3aed";
  if (colorText) colorText.value = "#7C3AED";
}

function startEditMateria(id) {
  const materia = materias.find((m) => String(m.id) === String(id));
  if (!materia) return;

  editingId = materia.id;
  document.getElementById("materia-form-title").textContent = "Editar materia";
  document.getElementById("nombre").value = materia.nombre;
  document.getElementById("codigo").value = materia.codigo;
  document.getElementById("color").value = materia.color.toLowerCase();
  document.getElementById("color-texto").value = materia.color;
  document.getElementById("nombre").focus();
}

function deleteMateria(id) {
  materias = materias.filter((m) => String(m.id) !== String(id));
  if (String(editingId) === String(id)) {
    resetForm();
  }
  persistMaterias();
  renderMaterias();
}

function renderMaterias() {
  const tbody = document.getElementById("materias-tbody");
  if (!tbody) return;

  const query = normalizeText(searchQuery);
  const filtered = materias.filter((m) => {
    if (!query) return true;
    const combined = normalizeText(`${m.nombre} ${m.codigo} ${m.color}`);
    return combined.includes(query);
  });

  tbody.replaceChildren();

  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.textContent = "No hay materias que coincidan con la búsqueda.";
    td.style.textAlign = "center";
    tr.append(td);
    tbody.append(tr);
    return;
  }

  filtered.forEach((materia) => {
    const tr = document.createElement("tr");

    const tdNombre = document.createElement("td");
    const nameWrap = document.createElement("div");
    nameWrap.className = "materia-name-cell";

    const square = document.createElement("span");
    square.className = "materia-swatch-square";
    square.style.display = "inline-block";
    square.style.width = "22px";
    square.style.height = "22px";
    square.style.borderRadius = "6px";
    square.style.backgroundColor = materia.color;

    const nameSpan = document.createElement("span");
    nameSpan.textContent = materia.nombre;

    nameWrap.append(square, nameSpan);
    tdNombre.append(nameWrap);

    const tdCodigo = document.createElement("td");
    tdCodigo.textContent = materia.codigo;

    const tdColor = document.createElement("td");
    const dot = document.createElement("span");
    dot.className = "materia-swatch-dot";
    dot.style.display = "inline-block";
    dot.style.width = "18px";
    dot.style.height = "18px";
    dot.style.borderRadius = "999px";
    dot.style.backgroundColor = materia.color;
    dot.title = materia.color;
    tdColor.append(dot);

    const tdAcciones = document.createElement("td");
    const actionsWrap = document.createElement("div");
    actionsWrap.className = "materia-row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "materia-icon-btn";
    editBtn.title = "Editar";
    editBtn.setAttribute("aria-label", `Editar ${materia.nombre}`);
    editBtn.textContent = "✏️";
    editBtn.addEventListener("click", () => startEditMateria(materia.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "materia-icon-btn delete";
    deleteBtn.title = "Eliminar";
    deleteBtn.setAttribute("aria-label", `Eliminar ${materia.nombre}`);
    deleteBtn.textContent = "🗑️";
    deleteBtn.addEventListener("click", () => deleteMateria(materia.id));

    actionsWrap.append(editBtn, deleteBtn);
    tdAcciones.append(actionsWrap);

    tr.append(tdNombre, tdCodigo, tdColor, tdAcciones);
    tbody.append(tr);
  });
}

function initMateriasModule() {
  const form = document.getElementById("materia-form");
  const colorInput = document.getElementById("color");
  const colorText = document.getElementById("color-texto");
  const cancelBtn = document.getElementById("btn-cancelar-materia");
  const newBtn = document.getElementById("btn-nueva-materia");
  const searchInput = document.getElementById("buscar-materia");

  if (!form) return;

  colorInput?.addEventListener("input", () => {
    if (colorText) colorText.value = colorInput.value.toUpperCase();
  });

  colorText?.addEventListener("input", () => {
    const val = colorText.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val) && colorInput) {
      colorInput.value = val.toLowerCase();
    }
  });

  newBtn?.addEventListener("click", () => {
    resetForm();
    document.getElementById("nombre")?.focus();
  });

  cancelBtn?.addEventListener("click", resetForm);

  searchInput?.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderMaterias();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = document.getElementById("nombre").value.trim();
    const codigo = document.getElementById("codigo").value.trim().toUpperCase();
    const color = normalizeColor(colorText?.value || colorInput?.value);

    if (!nombre || !codigo) return;

    if (editingId !== null) {
      materias = materias.map((m) =>
        String(m.id) === String(editingId) ? { ...m, nombre, codigo, color } : m
      );
    } else {
      const nextId =
        materias.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0) + 1;
      materias.push({
        id: nextId,
        usuarioId: 1,
        nombre,
        codigo,
        color,
        creditos: 3,
        activa: true
      });
    }

    persistMaterias();
    resetForm();
    renderMaterias();
  });

  cargarMateriasIniciales();
}

window.initMateriasModule = initMateriasModule;