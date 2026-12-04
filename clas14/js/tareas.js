"use strict";

const STORAGE_MATERIAS_KEY = "studentflow_materias";
const STORAGE_TAREAS_KEY = "studentflow_tareas";
const STORAGE_SUBTAREAS_KEY = "studentflow_subtareas";
const STORAGE_RECORDATORIOS_KEY = "studentflow_recordatorios";

const MATERIAS_FALLBACK = [
  { id: 1, nombre: "Algoritmos", codigo: "ALG-101", color: "#63C66D" },
  { id: 2, nombre: "Inteligencia Artificial", codigo: "IA-202", color: "#74A7F7" },
  { id: 3, nombre: "Bases de Datos", codigo: "BD-203", color: "#A689F5" },
  { id: 4, nombre: "Desarrollo Web", codigo: "WEB-204", color: "#FFA33A" },
  { id: 5, nombre: "Matematicas Discretas", codigo: "MAT-205", color: "#F5629D" }
];

let materias = [];
let tareas = [];
let subtareas = [];
let recordatorios = [];
let editingTareaId = null;
let currentPage = 1;
let pageSize = 5;
let searchQuery = "";
let filterEstado = "activas";
let filterPrioridad = "todas";
let showAllEntregas = false;

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizePrioridad(raw) {
  const key = normalizeText(raw);
  if (key === "alta") return "Alta";
  if (key === "baja") return "Baja";
  return "Media";
}

function normalizeEstado(raw) {
  const key = normalizeText(raw);
  if (key === "en_progreso" || key === "en progreso") return "En progreso";
  if (key === "entregada" || key === "completada") return "Completada";
  return "Pendiente";
}

function toBackendEstado(uiEstado) {
  const key = normalizeText(uiEstado);
  if (key === "en progreso") return "en_progreso";
  if (key === "completada") return "entregada";
  return "pendiente";
}

function normalizeTareaItem(item, index) {
  const minutos = Number(item.cargaEstimadaMinutos ?? 0);
  const horas =
    item.cargaHoras !== undefined && item.cargaHoras !== null
      ? Number(item.cargaHoras)
      : minutos > 0
        ? Math.round((minutos / 60) * 10) / 10
        : 0;

  return {
    id: item.id ?? index + 1,
    materiaId: item.materiaId ?? 1,
    titulo: item.titulo ?? "",
    descripcion: item.descripcion ?? "",
    fechaEntrega: item.fechaEntrega ?? "",
    horaEntrega: item.horaEntrega ?? "23:59:00",
    prioridad: normalizePrioridad(item.prioridad),
    estado: normalizeEstado(item.estado),
    cargaEstimadaMinutos: minutos > 0 ? minutos : Math.round(horas * 60),
    cargaHoras: horas,
    porcentajeAvance: Number(item.porcentajeAvance ?? 0)
  };
}

function normalizeMateriaItem(item, index) {
  if (Array.isArray(item)) {
    return {
      id: item[0] ?? index + 1,
      nombre: item[2] ?? "",
      codigo: item[3] ?? "",
      color: item[4] ?? "#7C3AED"
    };
  }
  return {
    id: item.id ?? index + 1,
    nombre: item.nombre ?? "",
    codigo: item.codigo ?? "",
    color: item.color ?? "#7C3AED"
  };
}

async function fetchJsonFromPaths(paths) {
  for (const path of paths) {
    try {
      const response = await fetch(path);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          return data;
        }
      }
    } catch (error) {
      console.warn(`No se pudo cargar ${path}:`, error);
    }
  }
  return null;
}

async function loadMaterias() {
  const saved = localStorage.getItem(STORAGE_MATERIAS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        materias = parsed.map(normalizeMateriaItem);
        populateMateriaSelect();
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  const data = await fetchJsonFromPaths([
    "./materias.json",
    "./data/materias.json",
    "./js/materias.json",
    "../materias.json"
  ]);

  if (data && data.length > 0) {
    materias = data.map(normalizeMateriaItem);
    populateMateriaSelect();
    return;
  }

  materias = MATERIAS_FALLBACK;
  populateMateriaSelect();
}

function populateMateriaSelect() {
  const select = document.getElementById("tarea-materia");
  if (!select) return;

  const currentValue = select.value;
  select.replaceChildren();

  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = "Selecciona materia";
  select.append(defaultOpt);

  materias.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = String(m.id);
    opt.textContent = m.nombre;
    select.append(opt);
  });

  if (currentValue) {
    select.value = currentValue;
  }
}

async function loadTareasData() {
  const savedTareas = localStorage.getItem(STORAGE_TAREAS_KEY);
  if (savedTareas) {
    try {
      const parsed = JSON.parse(savedTareas);
      if (Array.isArray(parsed) && parsed.length > 0) {
        tareas = parsed.map(normalizeTareaItem);
      }
    } catch (error) {
      console.error(error);
    }
  }

  if (tareas.length === 0) {
    const jsonTareas = await fetchJsonFromPaths([
      "./tareas/tareas.json",
      "./tareas.json"
    ]);
    if (jsonTareas && jsonTareas.length > 0) {
      tareas = jsonTareas.map(normalizeTareaItem);
      saveTareas();
    }
  }

  const savedSub = localStorage.getItem(STORAGE_SUBTAREAS_KEY);
  if (savedSub) {
    try {
      subtareas = JSON.parse(savedSub) || [];
    } catch (error) {
      subtareas = [];
    }
  }
  if (subtareas.length === 0) {
    const jsonSub = await fetchJsonFromPaths([
      "./tareas/subtareas.json",
      "./subtareas.json"
    ]);
    if (jsonSub) {
      subtareas = jsonSub;
      localStorage.setItem(STORAGE_SUBTAREAS_KEY, JSON.stringify(subtareas));
    }
  }

  const savedRec = localStorage.getItem(STORAGE_RECORDATORIOS_KEY);
  if (savedRec) {
    try {
      recordatorios = JSON.parse(savedRec) || [];
    } catch (error) {
      recordatorios = [];
    }
  }
  if (recordatorios.length === 0) {
    const jsonRec = await fetchJsonFromPaths([
      "./tareas/recordatorios.json",
      "./recordatorios.json"
    ]);
    if (jsonRec) {
      recordatorios = jsonRec;
      localStorage.setItem(
        STORAGE_RECORDATORIOS_KEY,
        JSON.stringify(recordatorios)
      );
    }
  }
}

function saveTareas() {
  localStorage.setItem(STORAGE_TAREAS_KEY, JSON.stringify(tareas));
}

function getSubtareasByTarea(tareaId) {
  return subtareas
    .filter((s) => String(s.tareaId) === String(tareaId))
    .sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0));
}

function getRecordatoriosByTarea(tareaId) {
  return recordatorios.filter((r) => String(r.tareaId) === String(tareaId));
}

function getMateriaById(materiaId) {
  return (
    materias.find((m) => String(m.id) === String(materiaId)) || {
      id: materiaId,
      nombre: "General",
      codigo: "",
      color: "#7C3AED"
    }
  );
}

function formatDateDisplay(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getDiffDays(isoDate) {
  if (!isoDate) return 0;
  const [y, m, d] = String(isoDate).split("-").map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target - today) / msPerDay);
}

function hexToSoftBg(hex) {
  const clean = String(hex || "#7C3AED").replace("#", "");
  if (clean.length !== 6) return "#EDE9FE";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.16)`;
}

function resetTareaForm() {
  const form = document.getElementById("tarea-form");
  const title = document.getElementById("tarea-form-title");
  const submitBtn = document.getElementById("btn-guardar-tarea");
  if (!form) return;

  form.reset();
  editingTareaId = null;
  if (title) title.textContent = "Nueva tarea";
  if (submitBtn) submitBtn.textContent = "Agregar tarea";
  document.getElementById("tarea-prioridad").value = "Media";
  document.getElementById("tarea-estado").value = "Pendiente";
}

function startEditTarea(id) {
  const tarea = tareas.find((t) => String(t.id) === String(id));
  if (!tarea) return;

  editingTareaId = tarea.id;
  document.getElementById("tarea-form-title").textContent = "Editar tarea";
  document.getElementById("btn-guardar-tarea").textContent = "Guardar cambios";
  document.getElementById("tarea-titulo").value = tarea.titulo;
  document.getElementById("tarea-materia").value = String(tarea.materiaId);
  document.getElementById("tarea-fecha").value = tarea.fechaEntrega;
  document.getElementById("tarea-prioridad").value = tarea.prioridad;
  document.getElementById("tarea-horas").value = tarea.cargaHoras || "";
  document.getElementById("tarea-estado").value = tarea.estado;
  document.getElementById("tarea-titulo").focus();
}

function toggleCompleteTarea(id, checked) {
  tareas = tareas.map((t) =>
    String(t.id) === String(id)
      ? {
          ...t,
          estado: checked ? "Completada" : "Pendiente",
          porcentajeAvance: checked ? 100 : 0
        }
      : t
  );
  saveTareas();
  renderAll();
}

function deleteTarea(id) {
  tareas = tareas.filter((t) => String(t.id) !== String(id));
  if (String(editingTareaId) === String(id)) {
    resetTareaForm();
  }
  saveTareas();
  renderAll();
}

function getFilteredPendientes() {
  const q = normalizeText(searchQuery);

  return tareas.filter((t) => {
    if (filterEstado === "activas") {
      if (t.estado === "Completada") return false;
    } else if (filterEstado !== "todas") {
      if (t.estado !== filterEstado) return false;
    }

    if (filterPrioridad !== "todas" && t.prioridad !== filterPrioridad) {
      return false;
    }

    if (q) {
      const mat = getMateriaById(t.materiaId);
      const text = normalizeText(
        `${t.titulo} ${t.descripcion || ""} ${mat.nombre} ${t.prioridad}`
      );
      if (!text.includes(q)) return false;
    }

    return true;
  });
}

function renderPendientes() {
  const tbody = document.getElementById("tareas-pendientes-tbody");
  const counter = document.getElementById("contador-pendientes");
  if (!tbody) return;

  const filtered = getFilteredPendientes();
  const activeCount = tareas.filter((t) => t.estado !== "Completada").length;
  if (counter) counter.textContent = String(activeCount);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize);

  tbody.replaceChildren();

  if (pageItems.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = "No hay tareas que coincidan con el filtro.";
    td.style.textAlign = "center";
    td.style.padding = "20px";
    tr.append(td);
    tbody.append(tr);
  } else {
    pageItems.forEach((tarea) => {
      const mat = getMateriaById(tarea.materiaId);
      const isDone = tarea.estado === "Completada";
      const tr = document.createElement("tr");
      if (isDone) tr.classList.add("is-completed");

      const tdCheck = document.createElement("td");
      tdCheck.className = "col-check";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "tarea-checkbox";
      checkbox.checked = isDone;
      checkbox.setAttribute(
        "aria-label",
        `Marcar ${tarea.titulo} como completada`
      );
      checkbox.addEventListener("change", () =>
        toggleCompleteTarea(tarea.id, checkbox.checked)
      );
      tdCheck.append(checkbox);

      const tdTitle = document.createElement("td");
      tdTitle.className = "col-title";
      tdTitle.textContent = tarea.titulo;

      const tdMateria = document.createElement("td");
      const chip = document.createElement("span");
      chip.className = "materia-chip";
      chip.textContent = mat.nombre;
      chip.style.backgroundColor = hexToSoftBg(mat.color);
      chip.style.color = "#0f172a";
      chip.style.borderColor = mat.color;
      tdMateria.append(chip);

      const tdFecha = document.createElement("td");
      tdFecha.textContent = formatDateDisplay(tarea.fechaEntrega);

      const tdPrioridad = document.createElement("td");
      const pill = document.createElement("span");
      const prioKey = normalizeText(tarea.prioridad);
      pill.className = `prioridad-pill ${prioKey}`;
      pill.textContent = tarea.prioridad;
      tdPrioridad.append(pill);

      const tdAcciones = document.createElement("td");
      tdAcciones.className = "col-actions";
      const btnsWrap = document.createElement("div");
      btnsWrap.className = "row-action-btns";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "row-icon-btn";
      editBtn.title = "Editar";
      editBtn.textContent = "✏️";
      editBtn.addEventListener("click", () => startEditTarea(tarea.id));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "row-icon-btn delete";
      delBtn.title = "Eliminar";
      delBtn.textContent = "🗑️";
      delBtn.addEventListener("click", () => deleteTarea(tarea.id));

      btnsWrap.append(editBtn, delBtn);
      tdAcciones.append(btnsWrap);

      tr.append(tdCheck, tdTitle, tdMateria, tdFecha, tdPrioridad, tdAcciones);
      tbody.append(tr);
    });
  }

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  const container = document.getElementById("tareas-paginacion");
  if (!container) return;
  container.replaceChildren();

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "page-btn";
  prevBtn.textContent = "<";
  prevBtn.disabled = currentPage <= 1;
  prevBtn.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderPendientes();
    }
  });
  container.append(prevBtn);

  for (let p = 1; p <= totalPages; p += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `page-btn ${p === currentPage ? "active" : ""}`;
    btn.textContent = String(p);
    btn.addEventListener("click", () => {
      currentPage = p;
      renderPendientes();
    });
    container.append(btn);
  }

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "page-btn";
  nextBtn.textContent = ">";
  nextBtn.disabled = currentPage >= totalPages;
  nextBtn.addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      renderPendientes();
    }
  });
  container.append(nextBtn);
}

function renderProximasEntregas() {
  const tbody = document.getElementById("proximas-entregas-tbody");
  const counter = document.getElementById("contador-proximas");
  const toggleBtn = document.getElementById("btn-ver-todas-entregas");
  if (!tbody) return;

  const upcoming = tareas
    .filter((t) => showAllEntregas || t.estado !== "Completada")
    .slice()
    .sort((a, b) => new Date(a.fechaEntrega) - new Date(b.fechaEntrega));

  if (counter) counter.textContent = String(upcoming.length);
  if (toggleBtn) {
    toggleBtn.innerHTML = showAllEntregas
      ? "Mostrar solo pendientes &gt;"
      : "Ver todas las entregas &gt;";
  }

  const visibleList = showAllEntregas ? upcoming : upcoming.slice(0, 4);
  tbody.replaceChildren();

  if (visibleList.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.textContent = "Sin entregas programadas.";
    td.style.textAlign = "center";
    td.style.padding = "18px";
    tr.append(td);
    tbody.append(tr);
    return;
  }

  visibleList.forEach((tarea) => {
    const mat = getMateriaById(tarea.materiaId);
    const diff = getDiffDays(tarea.fechaEntrega);
    const isOverdue = diff < 0;
    const subs = getSubtareasByTarea(tarea.id);

    const tr = document.createElement("tr");

    const tdTarea = document.createElement("td");
    const wrap = document.createElement("div");
    wrap.className = "proxima-title-group";

    const dot = document.createElement("span");
    dot.className = "proxima-dot";
    dot.style.backgroundColor = mat.color;

    const textGroup = document.createElement("div");
    const titleEl = document.createElement("strong");
    titleEl.textContent = tarea.titulo;
    textGroup.append(titleEl);

    const detalleTexto =
      tarea.descripcion ||
      (subs.length > 0 ? `${subs.length} subtareas` : "");
    if (detalleTexto) {
      const subEl = document.createElement("span");
      subEl.className = "proxima-sub";
      subEl.textContent = detalleTexto;
      textGroup.append(subEl);
    }

    wrap.append(dot, textGroup);
    tdTarea.append(wrap);

    const tdMateria = document.createElement("td");
    const chip = document.createElement("span");
    chip.className = "materia-chip";
    chip.textContent = mat.nombre;
    chip.style.backgroundColor = hexToSoftBg(mat.color);
    chip.style.color = "#0f172a";
    chip.style.borderColor = mat.color;
    tdMateria.append(chip);

    const tdFecha = document.createElement("td");
    tdFecha.textContent = formatDateDisplay(tarea.fechaEntrega);

    const tdDias = document.createElement("td");
    tdDias.className = "col-days";
    const box = document.createElement("div");
    box.className = `days-box ${isOverdue ? "overdue" : ""}`;

    const numEl = document.createElement("strong");
    numEl.textContent = String(diff);

    const unitEl = document.createElement("span");
    unitEl.textContent = Math.abs(diff) === 1 ? "día" : "días";

    box.append(numEl, unitEl);
    tdDias.append(box);

    tr.append(tdTarea, tdMateria, tdFecha, tdDias);
    tbody.append(tr);
  });
}

function renderAll() {
  renderPendientes();
  renderProximasEntregas();
}

function initEvents() {
  const form = document.getElementById("tarea-form");
  const clearBtn = document.getElementById("btn-limpiar-tarea");
  const searchTop = document.getElementById("buscar-tarea-top");
  const filterBtn = document.getElementById("btn-toggle-filtros");
  const filterPanel = document.getElementById("panel-filtros");
  const filterEstadoEl = document.getElementById("filtro-estado");
  const filterPrioridadEl = document.getElementById("filtro-prioridad");
  const pageSizeEl = document.getElementById("tareas-page-size");
  const verTodasBtn = document.getElementById("btn-ver-todas-entregas");
  const panicToggle = document.getElementById("panic-mode-toggle");

  if (filterPanel) {
    filterPanel.hidden = true;
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const titulo = document.getElementById("tarea-titulo").value.trim();
    const materiaId = Number(document.getElementById("tarea-materia").value);
    const fechaEntrega = document.getElementById("tarea-fecha").value;
    const prioridad = document.getElementById("tarea-prioridad").value;
    const cargaHoras = Number(document.getElementById("tarea-horas").value) || 0;
    const estado = document.getElementById("tarea-estado").value;

    if (!titulo || !materiaId || !fechaEntrega) return;

    const cargaEstimadaMinutos = Math.round(cargaHoras * 60);

    if (editingTareaId !== null) {
      tareas = tareas.map((t) =>
        String(t.id) === String(editingTareaId)
          ? {
              ...t,
              titulo,
              materiaId,
              fechaEntrega,
              prioridad,
              cargaHoras,
              cargaEstimadaMinutos,
              estado
            }
          : t
      );
    } else {
      const nextId =
        tareas.reduce((max, t) => Math.max(max, Number(t.id) || 0), 0) + 1;
      tareas.push({
        id: nextId,
        materiaId,
        titulo,
        descripcion: "",
        fechaEntrega,
        horaEntrega: "23:59:00",
        prioridad,
        estado,
        cargaEstimadaMinutos,
        cargaHoras,
        porcentajeAvance: estado === "Completada" ? 100 : 0
      });
    }

    saveTareas();
    resetTareaForm();
    renderAll();
  });

  clearBtn?.addEventListener("click", resetTareaForm);

  searchTop?.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    currentPage = 1;
    renderPendientes();
  });

  filterBtn?.addEventListener("click", () => {
    if (filterPanel) {
      filterPanel.hidden = !filterPanel.hidden;
    }
  });

  filterEstadoEl?.addEventListener("change", (e) => {
    filterEstado = e.target.value;
    currentPage = 1;
    renderPendientes();
  });

  filterPrioridadEl?.addEventListener("change", (e) => {
    filterPrioridad = e.target.value;
    currentPage = 1;
    renderPendientes();
  });

  pageSizeEl?.addEventListener("change", (e) => {
    pageSize = Number(e.target.value) || 5;
    currentPage = 1;
    renderPendientes();
  });

  verTodasBtn?.addEventListener("click", () => {
    showAllEntregas = !showAllEntregas;
    renderProximasEntregas();
  });

  panicToggle?.addEventListener("change", () => {
    document.body.classList.toggle("panic-mode-active", panicToggle.checked);
  });
}

async function initTareasPage() {
  initEvents();
  await loadMaterias();
  await loadTareasData();
  renderAll();
}

initTareasPage();