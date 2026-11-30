// views/blog.js - Blog Cultural SEO, Share Social y Acceso a Webconference

const ENTRADAS_BLOG = [
    {
        id: 1,
        slug: "guia-mascaras-madera-pemuche-cedro",
        titulo: "Guía para elegir tu máscara de Xantolo: madera de pemuche vs. cedro",
        categoria: "Guía Artesanal",
        categoriaTienda: "Máscaras de Madera",
        fecha: "20 de noviembre de 2026",
        lectura: "4 min de lectura",
        autor: "Maestros Mascareros de Tehuetlán",
        imagen: "https://itefhoxpwpreztunzeac.supabase.co/storage/v1/object/public/imagenes-productos/prod_1794241517770.jpg",
        alt: "Máscara artesanal de madera de pemuche y cedro tallada para Xantolo",
        title: "Diferencias entre madera de pemuche y cedro en máscaras de Xantolo",
        resumen: "Descubre qué madera ofrece mayor ligereza para bailar horas en tu cuadrilla y cuál brinda mayor durabilidad para colección.",
        contenido: [
            "En la Huasteca Hidalguense, la elección de la madera define el peso, la expresión y la resistencia de cada máscara de viejo o diablo durante las jornadas de danza de Xantolo.",
            "La madera de pemuche (colorín) es la favorita de los danzantes que recorren largas rutas en comparsa: al secarse resulta sumamente ligera, porosa y fresca, lo que evita fatiga en el rostro tras varias horas de baile.",
            "Por su parte, el cedro rojo ofrece una veta más cerrada y resistente a golpes y humedad, ideal para acabados de alto detalle, coleccionistas y piezas que pasan de generación en generación dentro de la familia."
        ]
    },
    {
        id: 2,
        slug: "historia-danzantes-viejos-xantolo-huasteca",
        titulo: "Significado del vestuario de los Viejos y Huehues en el Xantolo",
        categoria: "Cultura Huasteca",
        categoriaTienda: "Vestuario de Viejos",
        fecha: "14 de noviembre de 2026",
        lectura: "5 min de lectura",
        autor: "Redacción Tradición Xantolo",
        imagen: "https://itefhoxpwpreztunzeac.supabase.co/storage/v1/object/public/imagenes-productos/prod_1794241057611.png",
        alt: "Personaje tradicional de Viejo y Diablo en danza de Xantolo Huasteca",
        title: "Significado cultural del vestuario tradicional de Viejos en Xantolo",
        resumen: "Conoce el simbolismo de la máscara, el sombrero de palma real y el chirrión de cuero dentro de la fiesta de Todos Santos.",
        contenido: [
            "Durante el Xantolo, las cuadrillas de Viejos (Huehues) representan el vínculo vivo entre los difuntos que regresan a visitar sus hogares y las comunidades de la Huasteca.",
            "La máscara cumple una función ritual clave: oculta la identidad cotidiana del danzante para burlar a la muerte y dar paso a personajes arquetípicos como el Viejo, la Mujer, el Diablo y la Muerte.",
            "Complementos como el sombrero de palma real y el chasquido del chirrión de cuero marcan el ritmo del son huasteco y abren paso al baile en plazas, panteones y patios familiares."
        ]
    },
    {
        id: 3,
        slug: "como-cuidar-conservar-mascara-tallada-a-mano",
        titulo: "Cómo limpiar y conservar tu máscara artesanal después de temporada",
        categoria: "Cuidados y Tips",
        categoriaTienda: "Kits de Cuadrilla",
        fecha: "05 de noviembre de 2026",
        lectura: "3 min de lectura",
        autor: "Taller Tradición Xantolo",
        imagen: "https://itefhoxpwpreztunzeac.supabase.co/storage/v1/object/public/imagenes-productos/prod_1794241918783.jpg",
        alt: "Cuidado y mantenimiento de máscaras artesanales de madera tallada",
        title: "Recomendaciones para conservar máscaras artesanales de Xantolo",
        resumen: "Cuatro pasos sencillos para proteger la pintura, el barniz natural y la madera de la humedad al guardar tu equipo de cuadrilla.",
        contenido: [
            "Al finalizar las celebraciones de noviembre, el sudor, el polvo y los cambios de humedad pueden dañar el acabado de una máscara si se guarda inmediatamente en bolsas plásticas selladas.",
            "1. Deja ventilar la pieza a la sombra durante 24 horas para eliminar la humedad interna sin exponerla al sol directo. 2. Retira el polvo con una brocha de cerdas suaves o paño de microfibra seco.",
            "3. Evita alcohol o solventes sobre la pintura artesanal. 4. Guárdala envuelta en tela de algodón transpirable en un lugar seco o exhíbela colgada en pared lejos de fuentes de calor."
        ]
    }
];

function renderVistaBlog() {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    mainContainer.innerHTML = `
        <!-- Encabezado del Blog -->
        <section class="bg-stone-900 text-white border-b-4 border-orange-500">
            <div class="max-w-7xl mx-auto px-4 py-10 md:py-12 flex flex-col lg:flex-row items-center justify-between gap-6">
                <div class="space-y-3 max-w-2xl text-center lg:text-left">
                    <span class="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-orange-400">
                        <i class="fa-solid fa-feather-pointed"></i> Revista Cultural y Guías
                    </span>
                    <h1 class="text-3xl md:text-4xl font-black leading-tight">
                        Blog Cultural de Tradición Xantolo
                    </h1>
                    <p class="text-stone-300 text-sm md:text-base font-medium">
                        Historias de la Huasteca Hidalguense, guías de compra artesanal y consejos para equipar y conservar tu cuadrilla.
                    </p>
                </div>
                <div class="flex flex-wrap justify-center gap-3">
                    <button onclick="navegarAVista('catalogo')" class="bg-orange-500 hover:bg-orange-600 text-white font-black text-xs px-5 py-3 rounded-xl transition shadow-md">
                        <i class="fa-solid fa-store mr-1.5"></i> Ir a la Tienda
                    </button>
                    <button onclick="abrirModalVideoconferencia()" class="bg-stone-800 hover:bg-stone-700 border border-orange-400 text-orange-300 font-black text-xs px-5 py-3 rounded-xl transition shadow-md">
                        <i class="fa-solid fa-video mr-1.5"></i> Asesoría por Videollamada
                    </button>
                </div>
            </div>
        </section>

        <!-- Listado de Entradas Optimizadas -->
        <section class="max-w-7xl mx-auto px-4 py-10 space-y-8">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                ${ENTRADAS_BLOG.map(post => {
                    const rutaPost = `#/blog/${post.slug}`;
                    return `
                    <article id="post-${post.slug}" class="bg-white rounded-2xl border-2 border-orange-200 hover:border-orange-400 shadow-sm overflow-hidden flex flex-col justify-between transition">
                        <div>
                            <div class="relative h-52 bg-stone-100 overflow-hidden border-b border-orange-100">
                                <img src="${post.imagen}" alt="${post.alt}" title="${post.title}" loading="lazy" class="w-full h-full object-cover">
                                <span class="absolute top-3 left-3 bg-orange-600 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md shadow">
                                    ${post.categoria}
                                </span>
                            </div>

                            <div class="p-5 space-y-3">
                                <div class="flex items-center justify-between text-[11px] font-bold text-stone-500">
                                    <span><i class="fa-regular fa-calendar text-orange-500 mr-1"></i> ${post.fecha}</span>
                                    <span><i class="fa-regular fa-clock text-orange-500 mr-1"></i> ${post.lectura}</span>
                                </div>

                                <h2 class="text-lg font-black text-stone-900 leading-snug">
                                    ${post.titulo}
                                </h2>

                                <p class="text-xs text-stone-600 font-semibold leading-relaxed">
                                    ${post.resumen}
                                </p>

                                <!-- Contenido completo desplegable -->
                                <div id="contenido-post-${post.id}" class="hidden pt-3 border-t border-stone-200 space-y-2.5 text-xs text-stone-700 leading-relaxed">
                                    ${post.contenido.map(parrafo => `<p>${parrafo}</p>`).join('')}
                                    <p class="text-[11px] font-extrabold text-stone-500 pt-1">
                                        <i class="fa-solid fa-user-pen text-orange-500 mr-1"></i> Por: ${post.autor}
                                    </p>
                                    <button onclick="filtrarPorCategoria('${post.categoriaTienda}')"
                                        class="mt-2 inline-flex items-center gap-1.5 bg-orange-100 hover:bg-orange-200 text-orange-800 font-black text-[11px] px-3 py-1.5 rounded-lg transition">
                                        Ver ${post.categoriaTienda} en tienda <i class="fa-solid fa-arrow-right"></i>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div class="px-5 pb-5 pt-2 space-y-3">
                            <button type="button" id="btn-leer-${post.id}" onclick="alternarLecturaBlog(${post.id})"
                                class="w-full bg-stone-900 hover:bg-orange-600 text-white font-black text-xs py-2.5 rounded-xl transition">
                                Leer artículo completo <i class="fa-solid fa-chevron-down ml-1"></i>
                            </button>

                            <!-- Botones de Share Social -->
                            <div class="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                                <span class="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">Compartir:</span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="compartirEnRed('whatsapp', '${post.titulo.replace(/'/g, "\\'")}', '${rutaPost}')"
                                        class="w-8 h-8 rounded-lg bg-emerald-100 hover:bg-emerald-600 text-emerald-700 hover:text-white transition flex items-center justify-center text-sm"
                                        title="Compartir en WhatsApp" aria-label="Compartir en WhatsApp">
                                        <i class="fa-brands fa-whatsapp"></i>
                                    </button>
                                    <button type="button" onclick="compartirEnRed('facebook', '${post.titulo.replace(/'/g, "\\'")}', '${rutaPost}')"
                                        class="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-600 text-blue-700 hover:text-white transition flex items-center justify-center text-sm"
                                        title="Compartir en Facebook" aria-label="Compartir en Facebook">
                                        <i class="fa-brands fa-facebook-f"></i>
                                    </button>
                                    <button type="button" onclick="compartirEnRed('x', '${post.titulo.replace(/'/g, "\\'")}', '${rutaPost}')"
                                        class="w-8 h-8 rounded-lg bg-stone-200 hover:bg-black text-stone-800 hover:text-white transition flex items-center justify-center text-sm"
                                        title="Compartir en X" aria-label="Compartir en X">
                                        <i class="fa-brands fa-x-twitter"></i>
                                    </button>
                                    <button type="button" onclick="copiarEnlaceCompartir('${rutaPost}', this)"
                                        class="w-8 h-8 rounded-lg bg-orange-100 hover:bg-orange-500 text-orange-700 hover:text-white transition flex items-center justify-center text-xs"
                                        title="Copiar enlace" aria-label="Copiar enlace">
                                        <i class="fa-solid fa-link"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </article>
                    `;
                }).join('')}
            </div>

            <!-- Banner Webconference para Cuadrillas -->
            <div class="bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-2xl p-6 md:p-8 border-2 border-orange-500 shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
                <div class="space-y-2 text-center md:text-left max-w-2xl">
                    <span class="text-[11px] font-black uppercase tracking-widest text-orange-400">
                        <i class="fa-solid fa-headset mr-1"></i> Atención Directa por Webconference
                    </span>
                    <h3 class="text-xl md:text-2xl font-black">¿Organizas una cuadrilla o buscas un pedido personalizado?</h3>
                    <p class="text-xs md:text-sm text-stone-300 font-medium">
                        Conéctate en vivo con nuestros asesores artesanales mediante sala de videoconferencia para revisar maderas, tallas, tiempos de entrega y cotizaciones por volumen.
                    </p>
                </div>
                <button onclick="abrirModalVideoconferencia()"
                    class="shrink-0 bg-orange-500 hover:bg-orange-600 text-white font-black text-xs md:text-sm px-6 py-3.5 rounded-xl shadow-md transition flex items-center gap-2">
                    <i class="fa-solid fa-video"></i> Entrar a Sala de Videoconferencia
                </button>
            </div>
        </section>
    `;
}

function alternarLecturaBlog(id) {
    const contenedor = document.getElementById(`contenido-post-${id}`);
    const boton = document.getElementById(`btn-leer-${id}`);
    if (!contenedor || !boton) return;

    const estaOculto = contenedor.classList.contains("hidden");
    contenedor.classList.toggle("hidden");
    boton.innerHTML = estaOculto
        ? 'Ocultar artículo <i class="fa-solid fa-chevron-up ml-1"></i>'
        : 'Leer artículo completo <i class="fa-solid fa-chevron-down ml-1"></i>';
}