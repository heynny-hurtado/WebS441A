"use strict";

const STORAGE_MATERIAS_KEY = "studentflow_materias";
const STORAGE_TAREAS_KEY = "studentflow_tareas";

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_SEMANA_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

let materias = [];
let eventos = [];
let activeDate = new Date(2026, 7, 20);
let currentView = "mes";
let filterTipo = "todos";
let filterMateria = "todas";
let searchTerm = "";

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function toIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortTime(horaStr) {
  if (!horaStr) return "";
  const parts = String(horaStr).split(":");
  if (parts.length < 2) return horaStr;
  return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
}

function formatFullSpanishDate(dateObj) {
  const nombresDias = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];
  const diaNombre = nombresDias[dateObj.getDay()];
  const diaNum = dateObj.getDate();
  const mesNombre = MESES_ES[dateObj.getMonth()].toLowerCase();
  return `${diaNombre}, ${diaNum} de ${mesNombre}`;
}

function getTypeColor(tipo) {
  const map = {
    clase: "#3b82f6",
    entrega: "#22c55e",
    evento: "#f97316",
    examen: "#7c3aed",
    recordatorio: "#ec4899",
  };
  return map[tipo] || "#3b82f6";
}

function mapTipoItem(rawTipo, titulo) {
  const t = normalizeText(rawTipo);
  const tit = normalizeText(titulo);
  if (
    t === "entrega" ||
    tit.includes("entrega") ||
    tit.includes("laboratorio") ||
    tit.includes("ensayo")
  ) {
    return "entrega";
  }
  if (t === "bloque_estudio" || tit.includes("clase")) {
    return tit.includes("clase") ? "clase" : "evento";
  }
  if (tit.includes("examen")) return "examen";
  if (tit.includes("recordatorio")) return "recordatorio";
  return "evento";
}

function getTypeLabel(tipo) {
  const labels = {
    clase: "Clase",
    entrega: "Entrega",
    evento: "Evento",
    examen: "Examen",
    recordatorio: "Recordatorio",
  };
  return labels[tipo] || "Evento";
}

async function fetchJsonFromPaths(paths) {
  for (const path of paths) {
    try {
      const response = await fetch(path);
      if (response.ok) {
        const data = await response.json();
        if (data) return data;
      }
    } catch (error) {
      console.warn(`No se pudo cargar ${path}:`, error);
    }
  }
  return null;
}

async function loadMateriasData() {
  const saved = localStorage.getItem(STORAGE_MATERIAS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        materias = parsed.map((m, idx) => ({
          id: m.id ?? idx + 1,
          nombre: m.nombre ?? "",
          color: m.color ?? "#7C3AED",
        }));
        populateMateriaFilter();
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  const jsonMaterias = await fetchJsonFromPaths([
    "./materias.json",
    "../materias.json",
    "./mocks/materias.json",
    "../mocks/materias.json",
  ]);

  if (Array.isArray(jsonMaterias) && jsonMaterias.length > 0) {
    materias = jsonMaterias.map((m, idx) => ({
      id: m.id ?? idx + 1,
      nombre: m.nombre ?? "",
      color: m.color ?? "#7C3AED",
    }));
  }

  populateMateriaFilter();
}

function populateMateriaFilter() {
  const select = document.getElementById("filtro-cal-materia");
  if (!select) return;
  select.replaceChildren();

  const allOpt = document.createElement("option");
  allOpt.value = "todas";
  allOpt.textContent = "Todas";
  select.append(allOpt);

  materias.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = String(m.id);
    opt.textContent = m.nombre;
    select.append(opt);
  });
}

function getMateriaNombre(materiaId, fallbackName) {
  const found = materias.find((m) => String(m.id) === String(materiaId));
  return found?.nombre || fallbackName || "General";
}

async function loadCalendarioEventos() {
  const lista = [];

  const semanal = await fetchJsonFromPaths([
    "./mocks/calendario-semanal.json",
    "../mocks/calendario-semanal.json",
    "./calendario-semanal.json",
  ]);

  if (semanal && Array.isArray(semanal.dias)) {
    semanal.dias.forEach((dia, dIdx) => {
      const fecha = dia.fecha;
      (dia.items || []).forEach((item, iIdx) => {
        const tipo = mapTipoItem(item.tipo, item.titulo);
        lista.push({
          id: `sem-${dIdx}-${iIdx}`,
          fecha,
          hora: formatShortTime(item.horaInicio),
          titulo: item.titulo,
          materiaId: item.materiaId ?? "",
          materiaNombre: getMateriaNombre(item.materiaId),
          tipo,
          etiquetaTipo: getTypeLabel(tipo),
          color: getTypeColor(tipo),
        });
      });
    });
  }

  const proximas = await fetchJsonFromPaths([
    "./mocks/proximas-entregas.json",
    "../mocks/proximas-entregas.json",
    "./proximas-entregas.json",
  ]);

  if (Array.isArray(proximas)) {
    proximas.forEach((ent, idx) => {
      lista.push({
        id: `ent-${ent.id ?? idx}`,
        fecha: ent.fechaEntrega,
        hora: "23:59",
        titulo: ent.titulo,
        materiaId: "",
        materiaNombre: ent.materia || "General",
        tipo: "entrega",
        etiquetaTipo: "Entrega",
        color: getTypeColor("entrega"),
        detalle: ent.etiquetaTiempo || "",
      });
    });
  }

  const savedTareas = localStorage.getItem(STORAGE_TAREAS_KEY);
  if (savedTareas) {
    try {
      const parsedTareas = JSON.parse(savedTareas);
      if (Array.isArray(parsedTareas)) {
        parsedTareas.forEach((t) => {
          if (!t.fechaEntrega) return;
          const alreadyExists = lista.some(
            (ev) => ev.fecha === t.fechaEntrega && ev.titulo === t.titulo,
          );
          if (!alreadyExists) {
            lista.push({
              id: `tar-${t.id}`,
              fecha: t.fechaEntrega,
              hora: formatShortTime(t.horaEntrega) || "23:59",
              titulo: t.titulo,
              materiaId: t.materiaId ?? "",
              materiaNombre: getMateriaNombre(t.materiaId),
              tipo: "entrega",
              etiquetaTipo: "Entrega",
              color: getTypeColor("entrega"),
              detalle: t.descripcion || "",
            });
          }
        });
      }
    } catch (error) {
      console.error(error);
    }
  }

  eventos = lista;

  if (eventos.length > 0) {
    const firstDateParts = eventos[0].fecha.split("-").map(Number);
    if (firstDateParts.length === 3) {
      activeDate = new Date(
        firstDateParts[0],
        firstDateParts[1] - 1,
        firstDateParts[2],
      );
    }
  }
}

function getFilteredEventos() {
  const q = normalizeText(searchTerm);
  return eventos.filter((ev) => {
    if (filterTipo !== "todos" && ev.tipo !== filterTipo) return false;
    if (
      filterMateria !== "todas" &&
      String(ev.materiaId) !== String(filterMateria)
    ) {
      return false;
    }
    if (q) {
      const text = normalizeText(
        `${ev.titulo} ${ev.materiaNombre} ${ev.etiquetaTipo}`,
      );
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

function renderMonthView(container, filtered) {
  const year = activeDate.getFullYear();
  const month = activeDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);

  const selectedIso = toIsoDate(activeDate);
  const grid = document.createElement("div");
  grid.className = "cal-month-grid";

  DIAS_SEMANA_CORTOS.forEach((dName, idx) => {
    const headerCell = document.createElement("div");
    headerCell.className = `cal-weekday-cell ${idx >= 5 ? "is-weekend" : ""}`;
    headerCell.textContent = dName;
    grid.append(headerCell);
  });

  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
    );
    const iso = toIsoDate(cellDate);
    const isOtherMonth = cellDate.getMonth() !== month;
    const isSelected = iso === selectedIso;

    const dayCell = document.createElement("div");
    dayCell.className = "cal-day-cell";
    if (isOtherMonth) dayCell.classList.add("is-other-month");
    if (isSelected) dayCell.classList.add("is-selected");

    const numSpan = document.createElement("span");
    numSpan.className = "cal-day-number";
    numSpan.textContent = String(cellDate.getDate());
    dayCell.append(numSpan);

    const dayEvents = filtered.filter((ev) => ev.fecha === iso);
    dayEvents.slice(0, 2).forEach((ev) => {
      const pill = document.createElement("div");
      pill.className = "cal-event-pill";
      pill.style.borderLeftColor = ev.color;

      const timeStrong = document.createElement("strong");
      timeStrong.textContent = ev.hora || "";

      const titleSpan = document.createElement("span");
      titleSpan.textContent = `${ev.titulo} (${ev.etiquetaTipo})`;

      pill.append(timeStrong, titleSpan);
      pill.addEventListener("click", (e) => {
        e.stopPropagation();
        activeDate = new Date(cellDate);
        renderAll();
      });
      dayCell.append(pill);
    });

    dayCell.addEventListener("click", () => {
      activeDate = new Date(cellDate);
      renderAll();
    });

    grid.append(dayCell);
  }

  container.replaceChildren(grid);
}

function renderWeekView(container, filtered) {
  const offset = (activeDate.getDay() + 6) % 7;
  const weekStart = new Date(
    activeDate.getFullYear(),
    activeDate.getMonth(),
    activeDate.getDate() - offset,
  );

  const listWrap = document.createElement("div");
  listWrap.className = "cal-week-list";

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + i,
    );
    const iso = toIsoDate(d);
    const dayItems = filtered.filter((ev) => ev.fecha === iso);

    const row = document.createElement("div");
    row.className = "cal-week-row";

    const head = document.createElement("div");
    head.className = "cal-week-row-header";
    head.textContent = `${DIAS_SEMANA_CORTOS[i]} ${d.getDate()}/${d.getMonth() + 1}`;
    row.append(head);

    if (dayItems.length === 0) {
      const empty = document.createElement("div");
      empty.className = "agenda-sub";
      empty.textContent = "Sin eventos programados";
      row.append(empty);
    } else {
      dayItems.forEach((ev) => {
        const pill = document.createElement("div");
        pill.className = "cal-event-pill";
        pill.style.borderLeftColor = ev.color;
        pill.textContent = `${ev.hora} — ${ev.titulo} (${ev.materiaNombre})`;
        row.append(pill);
      });
    }

    listWrap.append(row);
  }

  container.replaceChildren(listWrap);
}

function renderDayView(container, filtered) {
  const iso = toIsoDate(activeDate);
  const dayItems = filtered.filter((ev) => ev.fecha === iso);
  const wrap = document.createElement("div");
  wrap.className = "cal-day-view-list";

  if (dayItems.length === 0) {
    const empty = document.createElement("p");
    empty.className = "agenda-sub";
    empty.textContent = "No hay actividades registradas para este día.";
    wrap.append(empty);
  } else {
    dayItems.forEach((ev) => {
      const pill = document.createElement("div");
      pill.className = "cal-event-pill";
      pill.style.borderLeftColor = ev.color;
      pill.textContent = `${ev.hora} • ${ev.titulo} • ${ev.materiaNombre} (${ev.etiquetaTipo})`;
      wrap.append(pill);
    });
  }

  container.replaceChildren(wrap);
}

function renderMainCalendar() {
  const labelEl = document.getElementById("cal-titulo-periodo");
  const container = document.getElementById("calendario-grid-container");
  if (!container) return;

  if (labelEl) {
    labelEl.textContent = `${MESES_ES[activeDate.getMonth()]} ${activeDate.getFullYear()}`;
  }

  const filtered = getFilteredEventos();

  if (currentView === "semana") {
    renderWeekView(container, filtered);
  } else if (currentView === "dia") {
    renderDayView(container, filtered);
  } else {
    renderMonthView(container, filtered);
  }
}

function renderMiniCalendar() {
  const monthEl = document.getElementById("mini-cal-mes");
  const gridEl = document.getElementById("mini-cal-grid");
  if (!gridEl) return;

  const year = activeDate.getFullYear();
  const month = activeDate.getMonth();
  if (monthEl) {
    monthEl.textContent = `${MESES_ES[month]} ${year}`;
  }

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const selectedIso = toIsoDate(activeDate);
  const eventDates = new Set(eventos.map((e) => e.fecha));

  gridEl.replaceChildren();

  for (let i = 0; i < 42; i += 1) {
    const d = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
    );
    const iso = toIsoDate(d);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mini-cal-day";
    btn.textContent = String(d.getDate());

    if (d.getMonth() !== month) btn.classList.add("is-muted");
    if (iso === selectedIso) btn.classList.add("is-selected");
    if (eventDates.has(iso)) btn.classList.add("has-events");

    btn.addEventListener("click", () => {
      activeDate = new Date(d);
      renderAll();
    });

    gridEl.append(btn);
  }
}

function renderAgendaDia() {
  const pillEl = document.getElementById("agenda-dia-pill");
  const listEl = document.getElementById("agenda-dia-lista");
  if (!listEl) return;

  if (pillEl) {
    pillEl.textContent = formatFullSpanishDate(activeDate);
  }

  const iso = toIsoDate(activeDate);
  const dayEvents = getFilteredEventos().filter((ev) => ev.fecha === iso);
  listEl.replaceChildren();

  if (dayEvents.length === 0) {
    const empty = document.createElement("p");
    empty.className = "agenda-sub";
    empty.textContent = "Sin eventos para esta fecha.";
    listEl.append(empty);
    return;
  }

  dayEvents.forEach((ev) => {
    const item = document.createElement("div");
    item.className = "agenda-item";

    const dot = document.createElement("span");
    dot.className = "agenda-dot";
    dot.style.backgroundColor = ev.color;

    const timeEl = document.createElement("span");
    timeEl.className = "agenda-time";
    timeEl.textContent = ev.hora || "";

    const info = document.createElement("div");
    const titleEl = document.createElement("div");
    titleEl.className = "agenda-title";
    titleEl.textContent = ev.titulo;

    const subEl = document.createElement("div");
    subEl.className = "agenda-sub";
    subEl.textContent = ev.detalle || ev.materiaNombre;

    info.append(titleEl, subEl);
    item.append(dot, timeEl, info);
    listEl.append(item);
  });
}

function renderAll() {
  renderMainCalendar();
  renderMiniCalendar();
  renderAgendaDia();
}

function stepPeriod(direction) {
  if (currentView === "semana") {
    activeDate = new Date(
      activeDate.getFullYear(),
      activeDate.getMonth(),
      activeDate.getDate() + direction * 7,
    );
  } else if (currentView === "dia") {
    activeDate = new Date(
      activeDate.getFullYear(),
      activeDate.getMonth(),
      activeDate.getDate() + direction,
    );
  } else {
    activeDate = new Date(
      activeDate.getFullYear(),
      activeDate.getMonth() + direction,
      1,
    );
  }
  renderAll();
}

function initEvents() {
  document.getElementById("btn-cal-hoy")?.addEventListener("click", () => {
    activeDate = new Date();
    renderAll();
  });

  document.getElementById("btn-cal-prev")?.addEventListener("click", () => {
    stepPeriod(-1);
  });

  document.getElementById("btn-cal-next")?.addEventListener("click", () => {
    stepPeriod(1);
  });

  document.getElementById("btn-mini-prev")?.addEventListener("click", () => {
    activeDate = new Date(
      activeDate.getFullYear(),
      activeDate.getMonth() - 1,
      1,
    );
    renderAll();
  });

  document.getElementById("btn-mini-next")?.addEventListener("click", () => {
    activeDate = new Date(
      activeDate.getFullYear(),
      activeDate.getMonth() + 1,
      1,
    );
    renderAll();
  });

  document.querySelectorAll(".cal-view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".cal-view-btn")
        .forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      currentView = btn.dataset.view || "mes";
      renderMainCalendar();
    });
  });

  const filterBtn = document.getElementById("btn-cal-filtrar");
  const filterPanel = document.getElementById("panel-cal-filtros");
  filterBtn?.addEventListener("click", () => {
    if (filterPanel) filterPanel.hidden = !filterPanel.hidden;
  });

  document
    .getElementById("filtro-cal-tipo")
    ?.addEventListener("change", (e) => {
      filterTipo = e.target.value;
      renderAll();
    });

  document
    .getElementById("filtro-cal-materia")
    ?.addEventListener("change", (e) => {
      filterMateria = e.target.value;
      renderAll();
    });

  document
    .getElementById("buscar-calendario")
    ?.addEventListener("input", (e) => {
      searchTerm = e.target.value;
      renderAll();
    });

  document
    .getElementById("panic-mode-toggle")
    ?.addEventListener("change", (e) => {
      document.body.classList.toggle("panic-mode-active", e.target.checked);
    });
}

async function initCalendarioPage() {
  initEvents();
  await loadMateriasData();
  await loadCalendarioEventos();
  renderAll();
}

initCalendarioPage();
