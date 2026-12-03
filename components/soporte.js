function calcularClasificacionITIL(tipo, categoria) {
    if (tipo === "Incidente") {
        if (categoria === "Pago o Pasarela" || categoria === "Caída del Sitio") {
            return {
                prioridad: "P1 - Crítica",
                nivel: "Nivel 2 (TI / DevOps)",
                sla: "1.ª respuesta ≤ 15 min | Resolución ≤ 2 h"
            };
        }
        return {
            prioridad: "P2 - Alta",
            nivel: "Nivel 1 → Nivel 2",
            sla: "1.ª respuesta ≤ 30 min | Resolución ≤ 4 h"
        };
    }

    if (categoria === "Seguimiento de Envío" || categoria === "Cambio o Devolución") {
        return {
            prioridad: "P3 - Media",
            nivel: "Nivel 1 (Mesa de Ayuda)",
            sla: "1.ª respuesta ≤ 2 h | Resolución ≤ 24 h"
        };
    }

    return {
        prioridad: "P4 - Baja",
        nivel: "Nivel 1 (Mesa de Ayuda)",
        sla: "1.ª respuesta ≤ 4 h | Resolución ≤ 48 h"
    };
}

function generarFolioITIL(tipo) {
    const prefijo = tipo === "Incidente" ? "INC" : "REQ";
    const aleatorio = Math.floor(1000 + Math.random() * 9000);
    return `${prefijo}-2026-${aleatorio}`;
}

function abrirModalMesaAyuda() {
    let modal = document.getElementById("modal-mesa-ayuda");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "modal-mesa-ayuda";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "titulo-mesa-ayuda");
        modal.className = "fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4";
        modal.innerHTML = `
            <div class="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border-2 border-orange-700">
                <div class="bg-stone-900 text-white px-5 py-4 flex items-center justify-between">
                    <div class="flex items-center gap-2.5">
                        <i class="fa-solid fa-headset text-orange-400 text-lg" aria-hidden="true"></i>
                        <div>
                            <h2 id="titulo-mesa-ayuda" class="text-base font-black leading-tight">Mesa de Ayuda ITIL</h2>
                            <p class="text-[11px] text-stone-300 font-semibold">Soporte de Incidentes y Solicitudes de Servicio</p>
                        </div>
                    </div>
                    <button type="button" onclick="cerrarModalMesaAyuda()" aria-label="Cerrar mesa de ayuda"
                        class="w-8 h-8 rounded-lg bg-stone-800 hover:bg-orange-700 text-white flex items-center justify-center transition">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>

                <div class="flex border-b border-stone-200 bg-stone-50">
                    <button type="button" id="tab-nuevo-ticket" onclick="cambiarTabMesaAyuda('nuevo')"
                        class="flex-1 py-2.5 text-xs font-black text-orange-800 border-b-2 border-orange-700 bg-white">
                        Levantar Ticket
                    </button>
                    <button type="button" id="tab-consultar-ticket" onclick="cambiarTabMesaAyuda('consultar')"
                        class="flex-1 py-2.5 text-xs font-bold text-stone-700 hover:text-black">
                        Consultar Folio
                    </button>
                </div>

                <div id="panel-nuevo-ticket" class="p-5 space-y-4">
                    <form id="form-ticket-itil" onsubmit="enviarTicketITIL(event)" class="space-y-3.5">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label for="ticket-tipo" class="block text-xs font-black text-stone-800 mb-1">Tipo de Reporte</label>
                                <select id="ticket-tipo" required class="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-orange-700">
                                    <option value="Incidente">Incidente (Falla o error)</option>
                                    <option value="Solicitud de Servicio">Solicitud de Servicio</option>
                                </select>
                            </div>
                            <div>
                                <label for="ticket-categoria" class="block text-xs font-black text-stone-800 mb-1">Categoría</label>
                                <select id="ticket-categoria" required class="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-orange-700">
                                    <option value="Pago o Pasarela">Pago o Pasarela</option>
                                    <option value="Acceso a Cuenta">Acceso a Cuenta / Pedido</option>
                                    <option value="Seguimiento de Envío">Seguimiento de Envío</option>
                                    <option value="Cotización de Cuadrilla">Cotización de Cuadrilla</option>
                                    <option value="Cambio o Devolución">Cambio o Devolución</option>
                                    <option value="Caída del Sitio">Caída del Sitio / Error Web</option>
                                </select>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label for="ticket-nombre" class="block text-xs font-black text-stone-800 mb-1">Nombre completo</label>
                                <input type="text" id="ticket-nombre" required placeholder="Ej. Juan Pérez"
                                    class="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-semibold focus:outline-none focus:border-orange-700">
                            </div>
                            <div>
                                <label for="ticket-correo" class="block text-xs font-black text-stone-800 mb-1">Correo electrónico</label>
                                <input type="email" id="ticket-correo" required placeholder="correo@ejemplo.com"
                                    class="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-semibold focus:outline-none focus:border-orange-700">
                            </div>
                        </div>

                        <div>
                            <label for="ticket-descripcion" class="block text-xs font-black text-stone-800 mb-1">Descripción detallada</label>
                            <textarea id="ticket-descripcion" rows="3" required placeholder="Describe el problema o solicitud (incluye número de pedido si aplica)..."
                                class="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-semibold focus:outline-none focus:border-orange-700"></textarea>
                        </div>

                        <button type="submit" id="btn-enviar-ticket"
                            class="w-full bg-orange-700 hover:bg-orange-800 text-white font-black text-xs py-2.5 rounded-lg transition shadow-sm">
                            Registrar Ticket y Generar Folio
                        </button>
                    </form>

                    <div id="resultado-ticket-itil" class="hidden rounded-xl border p-3.5 text-xs"></div>
                </div>

                <div id="panel-consultar-ticket" class="hidden p-5 space-y-4">
                    <form onsubmit="buscarTicketITIL(event)" class="flex gap-2">
                        <label for="input-folio-consulta" class="sr-only">Folio del ticket</label>
                        <input type="text" id="input-folio-consulta" required placeholder="Ej. INC-2026-4821"
                            class="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-black font-bold uppercase focus:outline-none focus:border-orange-700">
                        <button type="submit" class="bg-orange-700 hover:bg-orange-800 text-white font-black text-xs px-4 py-2 rounded-lg transition">
                            Buscar
                        </button>
                    </form>
                    <div id="detalle-folio-itil" class="text-xs text-stone-700"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    modal.classList.remove("hidden");
}

function cerrarModalMesaAyuda() {
    const modal = document.getElementById("modal-mesa-ayuda");
    if (modal) modal.classList.add("hidden");
}

function cambiarTabMesaAyuda(tab) {
    const panelNuevo = document.getElementById("panel-nuevo-ticket");
    const panelConsultar = document.getElementById("panel-consultar-ticket");
    const tabNuevo = document.getElementById("tab-nuevo-ticket");
    const tabConsultar = document.getElementById("tab-consultar-ticket");

    if (tab === "nuevo") {
        panelNuevo.classList.remove("hidden");
        panelConsultar.classList.add("hidden");
        tabNuevo.className = "flex-1 py-2.5 text-xs font-black text-orange-800 border-b-2 border-orange-700 bg-white";
        tabConsultar.className = "flex-1 py-2.5 text-xs font-bold text-stone-700 hover:text-black";
    } else {
        panelNuevo.classList.add("hidden");
        panelConsultar.classList.remove("hidden");
        tabConsultar.className = "flex-1 py-2.5 text-xs font-black text-orange-800 border-b-2 border-orange-700 bg-white";
        tabNuevo.className = "flex-1 py-2.5 text-xs font-bold text-stone-700 hover:text-black";
    }
}

async function enviarTicketITIL(event) {
    event.preventDefault();
    const btn = document.getElementById("btn-enviar-ticket");
    const resultado = document.getElementById("resultado-ticket-itil");

    const tipo = document.getElementById("ticket-tipo").value;
    const categoria = document.getElementById("ticket-categoria").value;
    const nombre_usuario = document.getElementById("ticket-nombre").value.trim();
    const correo = document.getElementById("ticket-correo").value.trim();
    const descripcion = document.getElementById("ticket-descripcion").value.trim();

    const clasificacion = calcularClasificacionITIL(tipo, categoria);
    const folio = generarFolioITIL(tipo);

    btn.disabled = true;
    btn.textContent = "Registrando en Mesa de Ayuda...";

    try {
        const ticketGuardado = await registrarTicketSoporte({
            folio,
            tipo,
            prioridad: clasificacion.prioridad,
            categoria,
            nombre_usuario,
            correo,
            descripcion,
            estado: "Abierto",
            nivel_soporte: clasificacion.nivel,
            sla_respuesta: clasificacion.sla
        });

        resultado.className = "rounded-xl border-2 border-emerald-600 bg-emerald-50 p-3.5 text-xs text-stone-900 space-y-1";
        resultado.innerHTML = `
            <p class="font-black text-emerald-800">Ticket registrado correctamente</p>
            <p><strong>Folio:</strong> <span class="font-black text-orange-800">${ticketGuardado.folio}</span></p>
            <p><strong>Clasificación ITIL:</strong> ${ticketGuardado.tipo} (${ticketGuardado.prioridad})</p>
            <p><strong>Nivel asignado:</strong> ${ticketGuardado.nivel_soporte}</p>
            <p><strong>SLA objetivo:</strong> ${ticketGuardado.sla_respuesta}</p>
        `;
        resultado.classList.remove("hidden");
        document.getElementById("form-ticket-itil").reset();
    } catch (err) {
        resultado.className = "rounded-xl border-2 border-red-700 bg-red-50 p-3.5 text-xs text-red-800 font-bold";
        resultado.textContent = "No se pudo registrar el ticket. Intenta de nuevo en unos momentos.";
        resultado.classList.remove("hidden");
        console.error("Error Mesa de Ayuda ITIL:", err);
    } finally {
        btn.disabled = false;
        btn.textContent = "Registrar Ticket y Generar Folio";
    }
}

async function buscarTicketITIL(event) {
    event.preventDefault();
    const folio = document.getElementById("input-folio-consulta").value;
    const detalle = document.getElementById("detalle-folio-itil");
    detalle.innerHTML = `<p class="font-bold text-stone-600">Consultando folio...</p>`;

    try {
        const ticket = await consultarTicketPorFolio(folio);
        if (!ticket) {
            detalle.innerHTML = `<p class="text-red-700 font-bold">No se encontró ningún ticket con el folio <strong>${folio.toUpperCase()}</strong>.</p>`;
            return;
        }
        detalle.innerHTML = `
            <div class="rounded-xl border border-stone-300 bg-stone-50 p-4 space-y-1.5 text-stone-900">
                <div class="flex items-center justify-between">
                    <span class="font-black text-orange-800 text-sm">${ticket.folio}</span>
                    <span class="bg-orange-100 text-orange-800 border border-orange-300 font-black px-2 py-0.5 rounded-md">${ticket.estado}</span>
                </div>
                <p><strong>Tipo:</strong> ${ticket.tipo} · <strong>Prioridad:</strong> ${ticket.prioridad}</p>
                <p><strong>Categoría:</strong> ${ticket.categoria}</p>
                <p><strong>Nivel:</strong> ${ticket.nivel_soporte}</p>
                <p><strong>SLA:</strong> ${ticket.sla_respuesta}</p>
                <p class="pt-1 border-t border-stone-200 text-stone-700">${ticket.descripcion}</p>
            </div>
        `;
    } catch (err) {
        detalle.innerHTML = `<p class="text-red-700 font-bold">Error al consultar el folio en Supabase.</p>`;
        console.error(err);
    }
}