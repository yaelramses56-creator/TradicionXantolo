// js/db.js - ARCHIVO COMPLETO (Catálogo, Ventas con Stock y Autenticación)

const SUPABASE_URL = 'https://itefhoxpwpreztunzeac.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3-m3FR6HKd7rK5JeT95W2w_VFuMQcpq';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- 1. CATÁLOGO DE PRODUCTOS ---
async function obtenerProductosDesdeDB() {
    try {
        const { data, error } = await supabaseClient
            .from('productos')
            .select('*')
            .order('id', { ascending: true });

        if (error) throw error;
        if (!data) return [];

        return data.map(item => {
            const precioSeguro = Number(item.precio) || 0;
            const precioAnteriorSeguro = Number(item.precio_anterior) || precioSeguro;

            return {
                ...item,
                precio: precioSeguro,
                precioAnterior: precioAnteriorSeguro, 
                descuento: item.descuento || "",
                envioFull: false 
            };
        });

    } catch (error) {
        console.error("Error al obtener productos:", error);
        return []; 
    }
}

// --- 2. PROCESAMIENTO DE VENTAS Y DESCUENTO DE INVENTARIO ---
async function procesarVenta(datosEnvio, carrito, total, metodoPago = 'PayPal Sandbox', referenciaPago = '') {
    try {
        // 1. Actualizar teléfono y dirección del cliente
        if (estadoApp.usuarioActual && estadoApp.usuarioActual.id) {
            await supabaseClient
                .from('clientes')
                .update({
                    telefono: datosEnvio.telefono,
                    direccion: `${datosEnvio.direccion}, ${datosEnvio.ciudad}, C.P. ${datosEnvio.cp}`
                })
                .eq('id', estadoApp.usuarioActual.id);
        }

        // 2. Insertar la venta en 'ventas'
        const { data: ventaData, error: ventaError } = await supabaseClient
            .from('ventas')
            .insert([{
                cliente_id: estadoApp.usuarioActual ? estadoApp.usuarioActual.id : null,
                subtotal: total,
                total: total,
                estado: 'Pagado',
                metodo_pago: metodoPago,
                referencia_pago: referenciaPago || `TX-${Date.now()}`
            }])
            .select();

        if (ventaError) throw ventaError;
        const ventaId = ventaData[0].id;

        // 3. Insertar detalles en 'detalle_ventas'
        const detalleInsertions = carrito.map(item => ({
            venta_id: ventaId,
            producto_id: item.id,
            cantidad: item.cantidad,
            precio_unitario: item.precioAnterior || item.precio,
            precio_venta: item.precio
        }));

        const { error: detalleError } = await supabaseClient
            .from('detalle_ventas')
            .insert(detalleInsertions);

        if (detalleError) throw detalleError;

        // 4. Descontar stock en 'productos' mediante función segura (RPC)
        for (const item of carrito) {
            const { error: stockError } = await supabaseClient.rpc('descontar_stock_producto', {
                p_producto_id: item.id,
                p_cantidad: item.cantidad
            });

            if (stockError) throw stockError;
        }

        // 5. Actualizar memoria local de la tienda
        estadoApp.productosGlobales = await obtenerProductosDesdeDB();

        return { exito: true, folio: ventaId, referencia: referenciaPago || `TX-${ventaId}` };

    } catch (error) {
        console.error("Error al procesar la venta:", error);
        return { exito: false, mensaje: error.message };
    }
}

// --- 3. FUNCIONES DE AUTENTICACIÓN ---
async function registrarUsuarioDB(email, password, nombreCompleto) {
    try {
        const urlRedireccion = `${window.location.origin}${window.location.pathname}`;

        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                emailRedirectTo: urlRedireccion,
                data: {
                    nombre_completo: nombreCompleto
                }
            }
        });
        if (error) throw error;

        if (data.user && data.user.identities && data.user.identities.length === 0) {
            return { exito: false, mensaje: "Este correo ya está registrado. Intenta iniciar sesión." };
        }

        if (data.session) {
            await supabaseClient.auth.signOut();
        }

        return { exito: true, user: data.user, nombre: nombreCompleto };
    } catch (error) {
        return { exito: false, mensaje: error.message };
    }
}
async function iniciarSesionDB(email, password) {
    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });
        if (error) throw error;

        const { data: clienteData } = await supabaseClient
            .from('clientes')
            .select('nombre_completo')
            .eq('id', data.user.id)
            .single();

        return { 
            exito: true, 
            user: data.user, 
            nombre: clienteData ? clienteData.nombre_completo : 'Artesano' 
        };
    } catch (error) {
        if (error.message && error.message.toLowerCase().includes("email not confirmed")) {
            return { exito: false, mensaje: "Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada o carpeta de spam." };
        }
        return { exito: false, mensaje: "Correo o contraseña incorrectos." };
    }
}

async function cerrarSesionDB() {
    await supabaseClient.auth.signOut();
}

async function obtenerSesionActual() {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data.session) return null;
    
    const { data: clienteData } = await supabaseClient
        .from('clientes')
        .select('nombre_completo')
        .eq('id', data.session.user.id)
        .single();
        
    return {
        id: data.session.user.id,
        email: data.session.user.email,
        nombre: clienteData ? clienteData.nombre_completo : 'Artesano'
    };
} // <--- Aquí cerraba obtenerSesionActual

// --- 4. HISTORIAL DE COMPRAS DEL USUARIO ---
async function obtenerComprasUsuarioDB(clienteId) {
    try {
        if (!clienteId) return [];

        const { data: ventas, error: ventasError } = await supabaseClient
            .from('ventas')
            .select('*')
            .eq('cliente_id', clienteId)
            .order('id', { ascending: false });

        if (ventasError) throw ventasError;
        if (!ventas || ventas.length === 0) return [];

        const ventaIds = ventas.map(v => v.id);
        const { data: detalles, error: detallesError } = await supabaseClient
            .from('detalle_ventas')
            .select('*')
            .in('venta_id', ventaIds);

        if (detallesError) throw detallesError;

        let catalogo = estadoApp.productosGlobales || [];
        if (catalogo.length === 0) {
            catalogo = await obtenerProductosDesdeDB();
        }

        return ventas.map(venta => {
            const itemsVenta = (detalles || [])
                .filter(d => d.venta_id === venta.id)
                .map(d => {
                    const prod = catalogo.find(p => p.id === d.producto_id);
                    return {
                        cantidad: d.cantidad,
                        precio_venta: Number(d.precio_venta) || 0,
                        nombre: prod ? prod.nombre : `Producto #${d.producto_id}`,
                        imagen: prod ? prod.imagen : '',
                        categoria: prod ? prod.categoria : 'Artesanía'
                    };
                });

            return {
                ...venta,
                items: itemsVenta
            };
        });
    } catch (error) {
        console.error("Error al obtener historial de compras:", error);
        return [];
    }

}

// =========================================================
// MESA DE AYUDA ITIL (Registro y Consulta de Tickets)
// =========================================================
async function registrarTicketSoporte(ticket) {
    const { data, error } = await supabaseClient
        .from("tickets_soporte")
        .insert([ticket])
        .select()
        .single();

    if (error) throw error;
    return data;
}

async function consultarTicketPorFolio(folio) {
    const { data, error } = await supabaseClient
        .from("tickets_soporte")
        .select("*")
        .eq("folio", folio.trim().toUpperCase())
        .maybeSingle();

    if (error) throw error;
    return data;
}
;
function renderHeader(cartCount = 0, usuarioActual = null) {
  const headerContainer = document.getElementById("header-container");
  if (!headerContainer) return;

  // Generar el HTML de autenticación dinámico (visible en móvil y escritorio)
  const authHTML = usuarioActual
    ? `
            <div class="flex flex-wrap items-center justify-between md:justify-start gap-2 md:gap-3 bg-orange-50 px-3 py-1.5 rounded-lg border border-orange-200 w-full md:w-auto">
                <span class="text-xs font-extrabold text-stone-700">Hola, <span class="text-orange-800">${usuarioActual.nombre.split(" ")[0]}</span></span>
                <div class="flex items-center gap-2.5 md:gap-3">
                    <span class="hidden md:inline text-stone-300" aria-hidden="true">|</span>
                    <button type="button" onclick="navegarAVista('mis-compras')" class="text-xs font-extrabold text-stone-700 hover:text-orange-800 transition flex items-center gap-1">
                        <i class="fa-solid fa-box-open" aria-hidden="true"></i> Mis Compras
                    </button>
                    <span class="text-stone-300" aria-hidden="true">|</span>
                    <a href="#" onclick="procesarCerrarSesion(); return false;" class="text-stone-700 hover:text-red-700 text-xs font-bold transition flex items-center gap-1">
                        <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Salir
                    </a>
                </div>
            </div>
          `
    : `
            <nav aria-label="Cuenta de usuario" class="flex items-center justify-between md:justify-start gap-3 text-xs font-extrabold w-full md:w-auto bg-stone-50 md:bg-transparent px-3 md:px-0 py-1.5 md:py-0 rounded-lg md:rounded-none border border-stone-200 md:border-0">
                <a href="#" onclick="navegarAVista('login'); return false;" class="text-orange-800 hover:text-orange-700 transition flex items-center gap-1.5">
                    <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Ingresa
                </a>
                <span class="text-stone-300" aria-hidden="true">|</span>
                <a href="#" onclick="navegarAVista('registro'); return false;" class="text-black hover:text-orange-800 transition flex items-center gap-1.5">
                    <i class="fa-solid fa-user-plus" aria-hidden="true"></i> Crea tu cuenta
                </a>
            </nav>
          `;

  headerContainer.innerHTML = `
        <header class="bg-white text-stone-800 shadow-md border-b-[3px] border-orange-600">
            <div class="max-w-7xl mx-auto px-4 py-3 space-y-3">
                <div class="flex flex-wrap md:flex-nowrap items-center justify-between gap-4">

                    <a href="#" onclick="filtrarPorCategoria('Todas'); return false;" class="flex items-center gap-3 shrink-0 group">
                        <div class="w-10 h-10 md:w-11 md:h-11 rounded-xl bg-orange-700 flex items-center justify-center text-white text-xl md:text-2xl shadow-lg shadow-orange-700/30 group-hover:scale-105 transition">
                            <i class="fa-solid fa-masks-theater" aria-hidden="true"></i>
                        </div>
                        <div>
                            <span class="text-lg md:text-xl font-black tracking-tight text-orange-700 block leading-none">Tradicion Xantolo</span>
                            <span class="text-[9px] md:text-[10px] uppercase tracking-widest text-stone-600 font-extrabold">Mercado Huasteco Oficial</span>
                        </div>
                    </a>

                    <button type="button" onclick="toggleCartDrawer(true)" aria-label="Abrir carrito" class="md:hidden relative p-2 text-stone-900 hover:text-orange-700 transition flex items-center justify-center">
                        <i class="fa-solid fa-cart-shopping text-2xl leading-none" aria-hidden="true"></i>
                        <span id="header-cart-badge-mobile" class="absolute -top-0.5 -right-0.5 bg-orange-700 text-white text-[10px] leading-none font-black min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center shadow-sm border-2 border-white">
                            ${cartCount}
                        </span>
                    </button>

                    <div class="relative w-full md:max-w-2xl order-last md:order-none">
                        <div class="relative flex items-center bg-white rounded-md shadow-inner overflow-hidden border border-stone-300 focus-within:border-orange-700 transition-colors">
                            <input type="text" id="global-search-input" aria-label="Buscar máscaras, sombreros y vestuario" placeholder="Buscar máscaras, sombreros..." class="w-full pl-4 pr-12 py-2.5 text-sm bg-white text-black font-bold placeholder-stone-500 focus:outline-none">
                            <button type="button" id="clear-search-btn" aria-label="Limpiar búsqueda" class="hidden absolute right-12 text-stone-600 hover:text-orange-700 px-2">
                                <i class="fa-solid fa-circle-xmark" aria-hidden="true"></i>
                            </button>
                            <button type="button" id="search-btn-trigger" aria-label="Buscar productos" class="bg-orange-700 hover:bg-orange-800 text-white px-4 py-2.5 transition shrink-0">
                                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                            </button>
                        </div>
                        <div id="search-results-dropdown" class="hidden absolute left-0 right-0 top-full mt-1 bg-white text-stone-900 font-bold border border-stone-300 rounded-lg shadow-2xl max-h-80 overflow-y-auto z-50 divide-y divide-stone-100"></div>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3 md:gap-4 pt-2 text-xs border-t border-stone-200">
                    <nav aria-label="Navegación principal" class="flex flex-nowrap overflow-x-auto items-center gap-4 md:gap-5 text-black font-extrabold pb-1 md:pb-0 scrollbar-hide w-full md:w-auto">
                        <a href="#" onclick="filtrarPorCategoria('Todas'); return false;" class="hover:text-orange-700 whitespace-nowrap transition">Catálogo Completo</a>
                        <a href="#" onclick="filtrarPorCategoria('Máscaras de Madera'); return false;" class="hover:text-orange-700 whitespace-nowrap transition">Máscaras de Madera</a>
                        <a href="#" onclick="filtrarPorCategoria('Kits de Cuadrilla'); return false;" class="hover:text-orange-700 whitespace-nowrap transition">Kits de Cuadrilla</a>
                        <a href="#" onclick="navegarAVista('blog'); return false;" class="hover:text-orange-700 whitespace-nowrap transition flex items-center gap-1.5">
                            <i class="fa-solid fa-newspaper text-orange-700" aria-hidden="true"></i> Blog
                        </a>
                        <button type="button" onclick="abrirModalVideoconferencia()" class="whitespace-nowrap bg-stone-900 hover:bg-black text-orange-400 border border-orange-400/50 font-extrabold px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 shrink-0">
                            <i class="fa-solid fa-video" aria-hidden="true"></i> Asesoría en Vivo
                        </button>
                        <button type="button" onclick="abrirModalMesaAyuda()" class="whitespace-nowrap bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-300 font-extrabold px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 shrink-0">
                            <i class="fa-solid fa-headset" aria-hidden="true"></i> Mesa de Ayuda
                        </button>
                    </nav>

                    <div class="flex items-center gap-4 md:gap-6 w-full md:w-auto">
                        ${authHTML}

                        <button type="button" onclick="toggleCartDrawer(true)" class="hidden md:flex relative bg-orange-700 hover:bg-orange-800 text-white font-extrabold px-3.5 py-1.5 rounded-lg items-center gap-2 transition shadow-sm">
                            <i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>
                            <span>Carrito</span>
                            <span id="header-cart-badge" class="bg-white text-orange-700 text-[11px] font-black px-1.5 py-0.5 rounded-full shadow-inner">
                                ${cartCount}
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        </header>
    `;
}
;
function renderSidebar(categoriaActiva = "Todas", ordenActual = "relevancia") {
    const categorias = ["Todas", "Máscaras de Madera", "Máscaras de Cartonería", "Vestuario de Viejos", "Sombreros y Chirriones", "Kits de Cuadrilla"];

    return `
        <aside class="w-full lg:w-64 shrink-0 space-y-4 md:space-y-6">
            <!-- RECUADRO CON BORDE NARANJA -->
            <div class="bg-white p-4 md:p-5 rounded-xl border-2 border-orange-300 shadow-sm space-y-3">
                <h2 class="font-black text-xs md:text-sm text-black uppercase tracking-wider border-b border-orange-200 pb-2">
                    Categorías
                </h2>
                <ul class="space-y-1 text-sm flex flex-col">
                    ${categorias.map(cat => `
                        <li>
                            <button type="button" onclick="filtrarPorCategoria('${cat}')" class="w-full text-left px-3 py-2 rounded-lg transition flex items-center justify-between ${categoriaActiva === cat ? 'bg-orange-100 text-orange-800 font-black border-l-4 border-orange-700' : 'text-stone-700 hover:bg-orange-50 hover:text-black font-bold'}">
                                <span class="text-xs md:text-sm">${cat}</span>
                                <i class="fa-solid fa-chevron-right text-[9px] opacity-40" aria-hidden="true"></i>
                            </button>
                        </li>
                    `).join('')}
                </ul>
            </div>

            <!-- RECUADRO CON BORDE NARANJA -->
            <div class="bg-white p-4 md:p-5 rounded-xl border-2 border-orange-300 shadow-sm space-y-3">
                <label for="orden-productos" class="block font-black text-xs md:text-sm text-black uppercase tracking-wider border-b border-orange-200 pb-2">
                    Ordenar Productos
                </label>
                <select id="orden-productos" aria-label="Ordenar productos" onchange="cambiarOrdenProductos(this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-xs md:text-sm text-black font-bold focus:outline-none focus:border-orange-700 cursor-pointer">
                    <option value="relevancia" ${ordenActual === 'relevancia' ? 'selected' : ''}>Más relevantes</option>
                    <option value="menor-precio" ${ordenActual === 'menor-precio' ? 'selected' : ''}>Menor precio</option>
                    <option value="mayor-precio" ${ordenActual === 'mayor-precio' ? 'selected' : ''}>Mayor precio</option>
                </select>
            </div>

            <div class="hidden lg:block bg-orange-50 text-stone-900 p-5 rounded-xl shadow-sm border-2 border-orange-300 space-y-2">
                <div class="flex items-center gap-2 text-orange-800 font-black text-sm">
                    <i class="fa-solid fa-award text-lg" aria-hidden="true"></i>
                    <span>Artesanía 100% Huasteca</span>
                </div>
                <p class="text-xs text-black font-medium leading-relaxed search-target">
                    Cada máscara es tallada por maestros artesanos de Tehuetlán, Chililico y Huejutla de Reyes.
                </p>
            </div>
        </aside>
    `;
}
;
function renderFooter() {
  const footerContainer = document.getElementById("footer-container");
  if (!footerContainer) return;

  footerContainer.innerHTML = `
        <footer class="bg-stone-950 text-stone-300 border-t-2 border-orange-600 mt-16">
            <div class="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 text-sm">
                
                <div class="space-y-3">
                    <div class="flex items-center gap-2 text-orange-400 font-black text-lg">
                        <i class="fa-solid fa-masks-theater" aria-hidden="true"></i>
                        <span class="search-target">Tradicion Xantolo</span>
                    </div>
                    <p class="text-xs text-stone-300 leading-relaxed search-target">
                        Plataforma líder de comercio electrónico dedicada a preservar y distribuir máscaras de madera e indumentaria de cuadrillas en la Huasteca Hidalguense.
                    </p>
                </div>

                <div>
                    <h2 class="text-stone-100 font-bold mb-3 uppercase text-xs tracking-wider">Categorías</h2>
                    <ul class="space-y-2 text-xs">
                        <li><a href="#" onclick="filtrarPorCategoria('Máscaras de Madera'); return false;" class="hover:text-orange-400 transition">Máscaras de Madera Pemuche</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Máscaras de Cartonería'); return false;" class="hover:text-orange-400 transition">Máscaras de Cartonería</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Vestuario de Viejos'); return false;" class="hover:text-orange-400 transition">Trajes de Viejos y Comineras</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Kits de Cuadrilla'); return false;" class="hover:text-orange-400 transition">Kits Completos de Cuadrilla</a></li>
                        <li><a href="#" onclick="navegarAVista('blog'); return false;" class="hover:text-orange-400 transition">Blog Cultural Xantolo</a></li>
                    </ul>
                </div>

                <div>
                    <h2 class="text-stone-100 font-bold mb-3 uppercase text-xs tracking-wider">Compra Protegida</h2>
                    <ul class="space-y-2 text-xs">
                        <li class="search-target"><i class="fa-solid fa-shield-halved text-orange-400 mr-1.5" aria-hidden="true"></i> Garantía de tallado artesanal</li>
                        <li class="search-target"><i class="fa-solid fa-truck-fast text-orange-400 mr-1.5" aria-hidden="true"></i> Envíos a toda la Huasteca</li>
                        <li class="search-target"><i class="fa-regular fa-credit-card text-orange-400 mr-1.5" aria-hidden="true"></i> Meses sin intereses con tarjetas</li>
                    </ul>
                </div>

                <div>
                    <h2 class="text-stone-100 font-bold mb-3 uppercase text-xs tracking-wider">Centro de Distribución</h2>
                    <p class="text-xs text-stone-300 search-target leading-relaxed">
                        Zona Centro, C.P. 43000<br>
                        Huejutla de Reyes, Hidalgo, México.<br>
                        Atención a cuadrillas y mayoreo.
                    </p>
                </div>

                <div class="space-y-3">
                    <h2 class="text-stone-100 font-bold uppercase text-xs tracking-wider">Comunicación y Redes</h2>
                    <p class="text-xs text-stone-300 leading-relaxed">
                        Síguenos en nuestras redes oficiales o conéctate por videoconferencia con nuestros asesores.
                    </p>
                    <div class="flex items-center gap-2 pt-1">
                        <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="Facebook Tradición Xantolo" title="Facebook Oficial"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-blue-700 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-facebook-f" aria-hidden="true"></i>
                        </a>
                        <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" aria-label="Instagram Tradición Xantolo" title="Instagram Oficial"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-pink-700 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-instagram" aria-hidden="true"></i>
                        </a>
                        <a href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" aria-label="YouTube Tradición Xantolo" title="Canal de YouTube"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-red-700 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-youtube" aria-hidden="true"></i>
                        </a>
                        <a href="https://wa.me/527710000000" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Business Tradición Xantolo" title="WhatsApp de Atención"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-emerald-700 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-whatsapp" aria-hidden="true"></i>
                        </a>
                    </div>
                    <div class="flex flex-col items-start gap-2 pt-1">
                        <button type="button" onclick="abrirModalVideoconferencia()"
                            class="inline-flex items-center gap-2 bg-orange-700 hover:bg-orange-800 text-white text-xs font-black px-3.5 py-2 rounded-lg transition shadow-sm">
                            <i class="fa-solid fa-video" aria-hidden="true"></i> Sala de Videoconferencia
                        </button>
                        <button type="button" onclick="abrirModalMesaAyuda()"
                            class="inline-flex items-center gap-2 bg-stone-800 hover:bg-stone-700 text-white border border-stone-600 text-xs font-black px-3.5 py-2 rounded-lg transition shadow-sm">
                            <i class="fa-solid fa-headset" aria-hidden="true"></i> Mesa de Ayuda (Tickets)
                        </button>
                    </div>
                </div>

            </div>
            <div class="bg-black/80 py-4 text-center text-[11px] text-stone-300 border-t border-stone-900">
                © 2026 Tradicion Xantolo S.A. de C.V. - Todos los derechos reservados | Proyecto E-commerce ISC - IT Huejutla.
            </div>
        </footer>
    `;
}
;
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
;
function cargarVideoXantolo(contenedor, videoId) {
    contenedor.innerHTML = `
        <iframe
            class="w-full h-full"
            src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1"
            title="Video Tradición Xantolo"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen>
        </iframe>
    `;
}

function renderVistaCatalogo(productosFiltrados, estadoFiltros) {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    mainContainer.innerHTML = `
        <section class="bg-orange-700 bg-papel-picado text-white border-b-2 border-orange-800 shadow-inner">
            <div class="max-w-7xl mx-auto px-4 py-10 md:py-12 flex flex-col lg:flex-row items-center justify-between gap-6 relative z-10">
                <div class="space-y-3 max-w-2xl text-center lg:text-left">
                    <h1 class="text-3xl md:text-5xl font-black leading-tight search-target drop-shadow-md text-white">
                        Máscaras y Vestuario Tradicional de Viejos
                    </h1>
                    <p class="text-white text-sm md:text-base search-target drop-shadow-sm font-bold">
                        Equipa tu cuadrilla con máscaras talladas en madera de pemuche y cedro, chirriones de cuero y sombreros de palma real.
                    </p>
                </div>
                <div class="hidden lg:block bg-black/25 backdrop-blur-md border border-white/50 p-5 rounded-2xl text-center shrink-0 shadow-lg">
                    <span class="text-xs uppercase tracking-widest text-white font-extrabold block drop-shadow">Trato Directo</span>
                    <span class="text-3xl font-black text-white block my-1 drop-shadow-md">Artesanos</span>
                    <span class="text-xs text-white block drop-shadow font-bold">100% de la Huasteca Hidalguense</span>
                </div>
            </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 -mt-6 relative z-20">
            <div class="bg-white rounded-xl shadow-md border border-orange-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
                <div class="flex flex-col sm:flex-row items-center sm:justify-center text-center sm:text-left gap-3 px-2 pt-1 sm:pt-0">
                    <div class="w-10 h-10 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-lg shrink-0">
                        <i class="fa-solid fa-truck-fast"></i>
                    </div>
                    <div>
                        <p class="text-xs font-black text-black search-target">Envíos Seguros</p>
                        <p class="text-[10px] text-stone-600 font-bold hidden sm:block">A toda la región Huasteca</p>
                    </div>
                </div>
                <div class="flex flex-col sm:flex-row items-center sm:justify-center text-center sm:text-left gap-3 px-2 pt-3 sm:pt-0 sm:pl-4">
                    <div class="w-10 h-10 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-lg shrink-0">
                        <i class="fa-solid fa-hand-holding-heart"></i>
                    </div>
                    <div>
                        <p class="text-xs font-black text-black search-target">Directo del Artesano</p>
                        <p class="text-[10px] text-stone-600 font-bold hidden sm:block">Madera de cedro real</p>
                    </div>
                </div>
                <div class="flex flex-col sm:flex-row items-center sm:justify-center text-center sm:text-left gap-3 px-2 pt-3 sm:pt-0 sm:pl-4">
                    <div class="w-10 h-10 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-lg shrink-0">
                        <i class="fa-solid fa-shield-cat"></i>
                    </div>
                    <div>
                        <p class="text-xs font-black text-black search-target">Compra Protegida</p>
                        <p class="text-[10px] text-stone-600 font-bold hidden sm:block">Garantía de satisfacción</p>
                    </div>
                </div>
            </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 py-8 flex flex-col lg:flex-row gap-6 lg:gap-8">
            ${renderSidebar(estadoFiltros.categoria, estadoFiltros.orden)}

            <div class="flex-1 space-y-4 min-w-0">
                <div class="bg-white px-4 md:px-5 py-3.5 rounded-xl border border-orange-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                    <h2 class="text-sm md:text-base font-black text-black">
                        Categoría: <span class="text-orange-700">${estadoFiltros.categoria}</span>
                        <span class="text-xs font-bold text-stone-600 ml-1">(${productosFiltrados.length} resultados)</span>
                    </h2>
                </div>

                ${productosFiltrados.length === 0
            ? `
                    <div class="bg-white rounded-2xl p-12 text-center border border-orange-300 shadow-sm space-y-3">
                        <i class="fa-solid fa-masks-theater text-4xl text-orange-700"></i>
                        <h3 class="text-lg font-black text-black">No encontramos productos con ese filtro</h3>
                        <button onclick="filtrarPorCategoria('Todas')" class="mt-2 bg-orange-700 hover:bg-orange-800 text-white font-bold text-xs px-4 py-2 rounded-lg transition shadow-sm">
                            Ver catálogo completo
                        </button>
                    </div>
                `
            : `
                    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-5">
                        ${productosFiltrados
                .map((prod, index) => {
                    const stockDisponible = Number(prod.stock) || 0;
                    const agotado = stockDisponible <= 0;
                    const cargaImagen = index === 0
                        ? 'loading="eager" fetchpriority="high"'
                        : 'loading="lazy"';

                    return `
                            <article class="ml-product-card bg-white rounded-xl overflow-hidden border-2 ${agotado ? "border-stone-300" : "border-orange-300 hover:border-orange-500"} flex flex-col justify-between group">
                                <div>
                                    <div class="relative h-48 md:h-56 bg-stone-50 overflow-hidden border-b ${agotado ? "border-stone-200" : "border-orange-200"}">
                                        <img src="${prod.imagen}" alt="${prod.alt}" title="${prod.title}" width="400" height="224" ${cargaImagen} decoding="async" class="w-full h-full object-cover ${agotado ? "grayscale opacity-60" : "group-hover:scale-105"} transition duration-500">
                                        
                                        <span class="absolute top-3 left-3 bg-white ${agotado ? "text-stone-700 border-stone-300" : "text-orange-700 border-orange-300"} text-[10px] font-black px-2.5 py-1 rounded-md border shadow-sm">
                                            ${prod.categoria}
                                        </span>

                                        ${agotado
                            ? `
                                            <div class="absolute inset-0 bg-black/40 flex items-center justify-center">
                                                <span class="bg-red-700 text-white text-xs font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-lg border-2 border-white">
                                                    <i class="fa-solid fa-circle-exclamation mr-1"></i> Agotado
                                                </span>
                                            </div>
                                        `
                            : ""
                        }
                                    </div>

                                    <div class="p-4 space-y-1.5">
                                        <p class="text-[10px] text-stone-600 font-extrabold uppercase tracking-wider search-target">${prod.artesano}</p>
                                        <h3 class="text-sm font-black ${agotado ? "text-stone-700" : "text-black"} line-clamp-2 leading-snug search-target">${prod.nombre}</h3>

                                        <div class="pt-2">
                                            <span class="text-[11px] text-stone-600 line-through block font-bold">$${prod.precioAnterior.toLocaleString("es-MX")}</span>
                                            <div class="flex items-baseline gap-2">
                                                <span class="text-2xl font-black ${agotado ? "text-stone-600" : "text-black"}">$${prod.precio.toLocaleString("es-MX")}</span>
                                                ${!agotado ? `<span class="text-[11px] font-black text-orange-700">${prod.descuento}</span>` : ""}
                                            </div>

                                            ${agotado
                            ? `
                                                <p class="text-[11px] font-black text-red-700 mt-1 flex items-center gap-1">
                                                    <i class="fa-solid fa-box-open"></i> Sin existencias por el momento
                                                </p>
                                            `
                            : stockDisponible <= 3
                                ? `
                                                <p class="text-[11px] font-extrabold text-amber-800 mt-1">
                                                    ¡Solo ${stockDisponible === 1 ? "queda 1 pieza" : `quedan ${stockDisponible} piezas`}!
                                                </p>
                                            `
                                : `
                                                <p class="text-[11px] font-bold text-emerald-700 mt-1">
                                                    ${stockDisponible} piezas disponibles
                                                </p>
                                            `
                        }
                                        </div>
                                    </div>
                                </div>

                                <div class="p-4 pt-2 space-y-2">
                                    ${agotado
                            ? `
                                        <button type="button" disabled class="w-full bg-stone-200 text-stone-700 font-black py-2.5 rounded-lg text-xs cursor-not-allowed flex items-center justify-center gap-1.5 border border-stone-300">
                                            <i class="fa-solid fa-ban"></i> No disponible
                                        </button>
                                    `
                            : `
                                        <button onclick="comprarAhora(${prod.id})" class="w-full bg-orange-700 hover:bg-orange-800 text-white font-bold py-2.5 rounded-lg text-xs transition shadow-sm">
                                            Comprar ahora
                                        </button>
                                        <button onclick="agregarAlCarrito(${prod.id})" class="w-full bg-orange-50 hover:bg-orange-100 text-orange-800 font-bold py-2 rounded-lg text-xs transition flex items-center justify-center gap-1.5 border border-orange-300">
                                            <i class="fa-solid fa-cart-plus"></i> Agregar
                                        </button>
                                    `
                        }
                                    <div class="pt-2 mt-1 border-t border-stone-100 flex items-center justify-between">
                                        <span class="text-[10px] font-extrabold text-stone-600 uppercase">Compartir</span>
                                        <div class="flex items-center gap-1.5">
                                            <button type="button" onclick="compartirEnRed('whatsapp', '${prod.nombre.replace(/'/g, "\\'")}', '#/catalogo/${generarSlug(prod.categoria)}?item=${prod.id}')"
                                                class="w-7 h-7 rounded-md bg-stone-100 hover:bg-emerald-700 text-stone-700 hover:text-white transition flex items-center justify-center text-xs"
                                                title="Compartir en WhatsApp" aria-label="Compartir en WhatsApp">
                                                <i class="fa-brands fa-whatsapp"></i>
                                            </button>
                                            <button type="button" onclick="compartirEnRed('facebook', '${prod.nombre.replace(/'/g, "\\'")}', '#/catalogo/${generarSlug(prod.categoria)}?item=${prod.id}')"
                                                class="w-7 h-7 rounded-md bg-stone-100 hover:bg-blue-700 text-stone-700 hover:text-white transition flex items-center justify-center text-xs"
                                                title="Compartir en Facebook" aria-label="Compartir en Facebook">
                                                <i class="fa-brands fa-facebook-f"></i>
                                            </button>
                                            <button type="button" onclick="compartirEnRed('x', '${prod.nombre.replace(/'/g, "\\'")}', '#/catalogo/${generarSlug(prod.categoria)}?item=${prod.id}')"
                                                class="w-7 h-7 rounded-md bg-stone-100 hover:bg-black text-stone-700 hover:text-white transition flex items-center justify-center text-xs"
                                                title="Compartir en X" aria-label="Compartir en X">
                                                <i class="fa-brands fa-x-twitter"></i>
                                            </button>
                                            <button type="button" onclick="copiarEnlaceCompartir('#/catalogo/${generarSlug(prod.categoria)}?item=${prod.id}', this)"
                                                class="w-7 h-7 rounded-md bg-stone-100 hover:bg-orange-700 text-stone-700 hover:text-white transition flex items-center justify-center text-[11px]"
                                                title="Copiar enlace del producto" aria-label="Copiar enlace del producto">
                                                <i class="fa-solid fa-link"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </article>
                            `;
                })
                .join("")}
                    </div>
                `
        }
            </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 pb-12">
            <div class="bg-stone-900 text-white rounded-2xl overflow-hidden border-2 border-orange-500 shadow-xl grid grid-cols-1 lg:grid-cols-12">
                <div class="lg:col-span-7 bg-black relative aspect-video lg:aspect-auto lg:min-h-[340px]">
                    <div class="relative w-full h-full overflow-hidden bg-stone-900 cursor-pointer group"
                         onclick="cargarVideoXantolo(this, 'v05IMmtIxOk')">
                        <img src="https://i.ytimg.com/vi/v05IMmtIxOk/hqdefault.jpg"
                             alt="Video Tradición Xantolo"
                             loading="lazy"
                             decoding="async"
                             width="480"
                             height="360"
                             class="w-full h-full object-cover opacity-90 group-hover:scale-105 transition duration-500">
                        <div class="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <button type="button" aria-label="Reproducir video"
                                    style="width:4rem;height:4rem;"
                                    class="rounded-full bg-orange-700 hover:bg-orange-800 text-white flex items-center justify-center shadow-xl transition">
                                <i class="fa-solid fa-play text-lg" style="margin-left:3px;"></i>
                            </button>
                        </div>
                    </div>
                </div>
                <div class="lg:col-span-5 p-6 md:p-8 flex flex-col justify-center space-y-4">
                    <span class="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-orange-400">
                        <i class="fa-solid fa-film"></i> Patrimonio Cultural Huasteco
                    </span>
                    <h2 class="text-2xl font-black leading-tight text-white">
                        El Arte del Tallado en Madera de Pemuche y Cedro
                    </h2>
                    <p class="text-xs md:text-sm text-stone-300 font-medium leading-relaxed">
                        Conoce cómo los maestros mascareros de Tempoal transforman la madera en piezas únicas para las comparsas y cuadrillas de viejos durante la fiesta de Xantolo.
                    </p>
                    <div class="pt-2 border-t border-stone-800 flex items-center justify-between text-[11px] text-stone-300 font-bold">
                        <span><i class="fa-solid fa-location-dot text-orange-400 mr-1"></i> Huasteca Veracruzana</span>
                        <span><i class="fa-regular fa-clock text-orange-400 mr-1"></i> Duración: 00:41 min</span>
                    </div>
                </div>
            </div>

            <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "VideoObject",
              "name": "El Arte del Tallado en Madera de Pemuche y Cedro - Tradición Xantolo",
              "description": "Proceso artesanal de tallado de máscaras de viejos y huehues por maestros artesanos de la Huasteca para la celebración de Xantolo.",
              "thumbnailUrl": [
                "https://img.youtube.com/vi/v05IMmtIxOk/hqdefault.jpg"
              ],
              "uploadDate": "2026-11-01T08:00:00-06:00",
              "duration": "PT1M30S",
              "contentUrl": "https://www.youtube.com/watch?v=v05IMmtIxOk",
              "embedUrl": "https://www.youtube.com/embed/v05IMmtIxOk"
            }
            </script>
        </section>
    `;
}
;
function renderCartDrawer(carrito = [], abierto = false) {
    const container = document.getElementById("cart-drawer-container");
    if (!container) return;

    const subtotal = carrito.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);

    container.innerHTML = `
        <div class="${abierto ? 'fixed' : 'hidden'} inset-0 z-50 overflow-hidden">
            <div onclick="toggleCartDrawer(false)" class="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"></div>
            <div class="fixed inset-y-0 right-0 w-[90vw] sm:w-full max-w-md flex">
                <div class="w-full h-full bg-white shadow-2xl flex flex-col justify-between border-l border-stone-200">
                    
                    <div class="p-4 sm:p-5 bg-stone-100 flex items-center justify-between gap-3 border-b-2 border-orange-500 shrink-0">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <i class="fa-solid fa-cart-shopping text-orange-500 text-xl shrink-0"></i>
                            <h2 class="font-black text-base sm:text-lg text-black truncate">Tu Carrito de Xantolo (${carrito.reduce((a, b) => a + b.cantidad, 0)})</h2>
                        </div>
                        <button onclick="toggleCartDrawer(false)" aria-label="Cerrar carrito" class="w-9 h-9 rounded-lg bg-white border border-stone-300 text-stone-700 hover:text-orange-600 hover:border-orange-400 flex items-center justify-center text-lg shrink-0 transition">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>

                    <div class="p-5 flex-1 overflow-y-auto divide-y divide-stone-200">
                        ${carrito.length === 0 ? `
                            <div class="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                                <div class="w-16 h-16 rounded-full bg-stone-100 border border-stone-200 text-stone-400 flex items-center justify-center text-2xl">
                                    <i class="fa-solid fa-masks-theater"></i>
                                </div>
                                <p class="font-black text-black text-sm">Tu carrito está vacío</p>
                                <p class="text-xs text-stone-600 font-bold max-w-xs">Explora las máscaras y trajes para agregarlos aquí.</p>
                            </div>
                        ` : carrito.map(item => {
                            const prodLive = (estadoApp.productosGlobales || []).find(p => p.id === item.id);
                            const stockMax = prodLive ? (Number(prodLive.stock) || 0) : (Number(item.stock) || 0);
                            const enLimite = item.cantidad >= stockMax;

                            return `
                            <div class="py-4 flex gap-3.5 items-center">
                                <img src="${item.imagen}" alt="${item.alt || item.nombre}" title="${item.title || item.nombre}" class="w-16 h-16 rounded-lg object-cover border border-stone-300 shrink-0">
                                <div class="flex-1 min-w-0">
                                    <h4 class="text-xs font-black text-black truncate">${item.nombre}</h4>
                                    <p class="text-sm font-black text-orange-600 mt-0.5">$${(item.precio * item.cantidad).toLocaleString('es-MX')} MXN</p>
                                    
                                    <div class="flex items-center gap-2 mt-2">
                                        <button onclick="cambiarCantidadCarrito(${item.id}, -1)" class="w-6 h-6 rounded bg-stone-100 hover:bg-stone-200 text-black font-black text-xs border border-stone-300">-</button>
                                        <span class="text-xs font-black px-1 text-black">${item.cantidad}</span>
                                        <button
                                            onclick="cambiarCantidadCarrito(${item.id}, 1)"
                                            ${enLimite ? 'disabled title="Stock máximo alcanzado"' : ''}
                                            class="w-6 h-6 rounded font-black text-xs border ${enLimite ? 'bg-stone-100 text-stone-300 border-stone-200 cursor-not-allowed' : 'bg-stone-100 hover:bg-stone-200 text-black border-stone-300'}">+</button>
                                        <span class="text-[10px] font-bold ${enLimite ? 'text-amber-600' : 'text-stone-400'}">
                                            ${enLimite ? `Máx. (${stockMax})` : `Disp: ${stockMax}`}
                                        </span>
                                        <button onclick="eliminarDelCarrito(${item.id})" class="ml-auto text-xs text-stone-500 hover:text-red-600 transition">
                                            <i class="fa-regular fa-trash-can"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            `;
                        }).join('')}
                    </div>

                    ${carrito.length > 0 ? `
                        <div class="p-5 bg-stone-50 border-t border-stone-200 space-y-4">
                            <div class="flex justify-between text-lg font-black text-black pt-1">
                                <span>Subtotal:</span>
                                <span class="text-orange-600">$${subtotal.toLocaleString('es-MX')} MXN</span>
                            </div>
                            <button onclick="toggleCartDrawer(false); navegarAVista('pago');" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3.5 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-lg">
                                <span>Continuar al Pago</span>
                                <i class="fa-solid fa-arrow-right"></i>
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}
;
// views/pago.js - Checkout con PayPal Sandbox, Mercado Pago Oficial y Control de Inventario

function renderVistaPago(carrito) {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    if (!carrito || carrito.length === 0) {
        mainContainer.innerHTML = `
            <div class="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
                <div class="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-2xl mx-auto">
                    <i class="fa-solid fa-basket-shopping"></i>
                </div>
                <h2 class="text-2xl font-black text-black">Tu carrito está vacío</h2>
                <p class="text-sm font-bold text-stone-500">Agrega máscaras o vestuario tradicional antes de proceder al pago.</p>
                <button onclick="navegarAVista('catalogo')" class="bg-orange-500 hover:bg-orange-600 text-white font-black px-6 py-3 rounded-xl text-sm transition shadow-md">
                    Volver al Catálogo
                </button>
            </div>
        `;
        return;
    }

    const totalPagar = carrito.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);
    const nombreUsuario = estadoApp.usuarioActual ? estadoApp.usuarioActual.nombre : "";
    const emailUsuario = estadoApp.usuarioActual ? estadoApp.usuarioActual.email : "";

    mainContainer.innerHTML = `
        <section class="max-w-6xl mx-auto px-4 py-8">
            <div class="mb-6">
                <a href="#" onclick="navegarAVista('catalogo'); return false;" class="text-xs font-extrabold text-orange-600 hover:underline flex items-center gap-1">
                    <i class="fa-solid fa-arrow-left"></i> Volver al catálogo
                </a>
                <h1 class="text-2xl md:text-3xl font-black text-black mt-2">Finalizar Compra</h1>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                <!-- COLUMNA IZQUIERDA -->
                <div class="lg:col-span-7 space-y-6">
                    
                    <!-- Paso 1: Dirección -->
                    <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                        <div class="flex items-center gap-2 border-b border-stone-200 pb-3">
                            <span class="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center">1</span>
                            <h2 class="text-base font-black text-black">Datos de Entrega en la Huasteca / México</h2>
                        </div>

                        <form id="form-datos-envio" class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <div class="sm:col-span-2">
                                <label class="font-extrabold text-stone-700 block mb-1">Nombre de quien recibe *</label>
                                <input type="text" id="envio-nombre" value="${nombreUsuario}" required class="w-full border border-stone-300 rounded-lg px-3 py-2.5 font-bold bg-stone-50">
                            </div>
                            <div>
                                <label class="font-extrabold text-stone-700 block mb-1">Correo Electrónico *</label>
                                <input type="email" id="envio-email" value="${emailUsuario}" readonly class="w-full border border-stone-200 rounded-lg px-3 py-2.5 font-bold bg-stone-100 text-stone-500">
                            </div>
                            <div>
                                <label class="font-extrabold text-stone-700 block mb-1">Teléfono de Contacto *</label>
                                <input type="tel" id="envio-telefono" required placeholder="Ej. 771 123 4567" class="w-full border border-stone-300 rounded-lg px-3 py-2.5 font-bold focus:outline-none focus:border-orange-500">
                            </div>
                            <div class="sm:col-span-2">
                                <label class="font-extrabold text-stone-700 block mb-1">Calle, Número y Colonia *</label>
                                <input type="text" id="envio-direccion" required placeholder="Ej. Av. Revolución #45, Col. Centro" class="w-full border border-stone-300 rounded-lg px-3 py-2.5 font-bold focus:outline-none focus:border-orange-500">
                            </div>
                            <div>
                                <label class="font-extrabold text-stone-700 block mb-1">Municipio / Ciudad *</label>
                                <input type="text" id="envio-ciudad" required value="Huejutla de Reyes, Hgo." class="w-full border border-stone-300 rounded-lg px-3 py-2.5 font-bold focus:outline-none focus:border-orange-500">
                            </div>
                            <div>
                                <label class="font-extrabold text-stone-700 block mb-1">Código Postal *</label>
                                <input type="text" id="envio-cp" required value="43000" class="w-full border border-stone-300 rounded-lg px-3 py-2.5 font-bold focus:outline-none focus:border-orange-500">
                            </div>
                        </form>
                    </div>

                    <!-- Paso 2: Pasarelas -->
                    <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-5">
                        <div class="flex items-center justify-between border-b border-stone-200 pb-3">
                            <div class="flex items-center gap-2">
                                <span class="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center">2</span>
                                <h2 class="text-base font-black text-black">Método de Pago (Modo Sandbox / Pruebas)</h2>
                            </div>
                            <span class="bg-amber-100 text-amber-800 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                                <i class="fa-solid fa-flask mr-1"></i> Entorno de Pruebas
                            </span>
                        </div>

                        <!-- Pestañas -->
                        <div class="grid grid-cols-2 gap-3">
                            <button type="button" id="tab-paypal" onclick="cambiarTabPago('paypal')" class="p-3 rounded-xl border-2 border-orange-500 bg-orange-50/50 text-left transition flex items-center gap-3">
                                <i class="fa-brands fa-paypal text-2xl text-blue-700"></i>
                                <div>
                                    <p class="text-xs font-black text-stone-900">PayPal Sandbox</p>
                                    <p class="text-[10px] font-bold text-stone-500">Cuenta PayPal o Tarjeta</p>
                                </div>
                            </button>

                            <button type="button" id="tab-mercadopago" onclick="cambiarTabPago('mercadopago')" class="p-3 rounded-xl border-2 border-stone-200 hover:border-stone-300 text-left transition flex items-center gap-3">
                                <i class="fa-solid fa-handshake-angle text-2xl text-sky-500"></i>
                                <div>
                                    <p class="text-xs font-black text-stone-900">Mercado Pago</p>
                                    <p class="text-[10px] font-bold text-stone-500">Checkout Oficial</p>
                                </div>
                            </button>
                        </div>

                        <!-- CONTENEDOR 1: PAYPAL -->
                        <div id="contenedor-pago-paypal" class="space-y-3 pt-2">
                            <p class="text-xs font-bold text-stone-600 bg-stone-100 p-3 rounded-lg">
                                <i class="fa-solid fa-circle-info text-blue-600 mr-1"></i>
                                Haz clic en el botón de <strong>PayPal</strong>. Asegúrate de llenar tu teléfono y dirección arriba.
                            </p>
                            <div id="paypal-button-container" class="min-h-[120px] flex items-center justify-center"></div>
                        </div>

                        <!-- CONTENEDOR 2: MERCADO PAGO OFICIAL -->
                        <div id="contenedor-pago-mercadopago" class="hidden space-y-4 pt-2">
                            <div class="bg-sky-50 border border-sky-200 p-4 rounded-xl text-xs space-y-2">
                                <p class="font-black text-sky-900 text-sm"><i class="fa-solid fa-shield-halved mr-1"></i> Checkout Pro de Mercado Pago</p>
                                <p class="font-bold text-sky-700">Serás redirigido a la plataforma oficial y segura de Mercado Pago para iniciar sesión en tu cuenta o ingresar los datos de tu tarjeta.</p>
                            </div>
                            <button type="button" id="btn-pagar-mp" onclick="simularPagoMercadoPago(${totalPagar})" class="w-full bg-sky-500 hover:bg-sky-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2">
                                <i class="fa-solid fa-up-right-from-square"></i> Ir a Pagar $${totalPagar.toLocaleString()} MXN
                            </button>
                        </div>

                    </div>
                </div>

                <!-- COLUMNA DERECHA: RESUMEN -->
                <div class="lg:col-span-5 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4 sticky top-6">
                    <h3 class="text-base font-black text-black border-b border-stone-200 pb-3">Resumen de tu Pedido</h3>
                    
                    <div class="divide-y divide-stone-200 max-h-80 overflow-y-auto pr-1">
                        ${carrito.map(item => `
                            <div class="py-3 flex items-center justify-between gap-3 text-xs">
                                <div class="flex items-center gap-3">
                                    <img src="${item.imagen}" alt="${item.alt || item.nombre}" class="w-12 h-12 rounded-lg object-cover border border-stone-200">
                                    <div>
                                        <p class="font-extrabold text-stone-900 line-clamp-1">${item.nombre}</p>
                                        <p class="text-stone-500 font-bold">Cantidad: ${item.cantidad} x $${item.precio.toLocaleString()}</p>
                                    </div>
                                </div>
                                <span class="font-black text-stone-900">$${(item.precio * item.cantidad).toLocaleString()}</span>
                            </div>
                        `).join('')}
                    </div>

                    <div class="border-t border-stone-200 pt-4 space-y-2 text-xs">
                        <div class="flex justify-between font-bold text-stone-600">
                            <span>Subtotal (${carrito.reduce((a, b) => a + b.cantidad, 0)} productos)</span>
                            <span>$${totalPagar.toLocaleString()} MXN</span>
                        </div>
                        <div class="flex justify-between font-bold text-emerald-600">
                            <span>Envío Regional Huasteca</span>
                            <span>GRATIS</span>
                        </div>
                        <div class="flex justify-between text-base font-black text-black pt-2 border-t border-stone-200">
                            <span>Total a Pagar</span>
                            <span class="text-orange-600">$${totalPagar.toLocaleString()} MXN</span>
                        </div>
                    </div>
                </div>

            </div>
        </section>
    `;

    setTimeout(() => {
        inicializarBotonesPayPal(totalPagar);
    }, 150);
}

function cambiarTabPago(metodo) {
    const tabPaypal = document.getElementById("tab-paypal");
    const tabMp = document.getElementById("tab-mercadopago");
    const contPaypal = document.getElementById("contenedor-pago-paypal");
    const contMp = document.getElementById("contenedor-pago-mercadopago");

    if (metodo === 'paypal') {
        tabPaypal.className = "p-3 rounded-xl border-2 border-orange-500 bg-orange-50/50 text-left transition flex items-center gap-3";
        tabMp.className = "p-3 rounded-xl border-2 border-stone-200 hover:border-stone-300 text-left transition flex items-center gap-3";
        contPaypal.classList.remove("hidden");
        contMp.classList.add("hidden");
    } else {
        tabMp.className = "p-3 rounded-xl border-2 border-sky-500 bg-sky-50/50 text-left transition flex items-center gap-3";
        tabPaypal.className = "p-3 rounded-xl border-2 border-stone-200 hover:border-stone-300 text-left transition flex items-center gap-3";
        contMp.classList.remove("hidden");
        contPaypal.classList.add("hidden");
    }
}

function obtenerYValidarDatosEnvio() {
    const telefono = document.getElementById("envio-telefono")?.value.trim();
    const direccion = document.getElementById("envio-direccion")?.value.trim();
    const ciudad = document.getElementById("envio-ciudad")?.value.trim();
    const cp = document.getElementById("envio-cp")?.value.trim();

    if (!telefono || !direccion || !ciudad || !cp) {
        alert("Por favor completa tu teléfono y dirección de entrega en el Paso 1 antes de realizar el pago.");
        document.getElementById("envio-telefono")?.focus();
        return null;
    }

    return { telefono, direccion, ciudad, cp };
}

function inicializarBotonesPayPal(totalPagar) {
    const container = document.getElementById("paypal-button-container");
    if (!container) return;

    if (typeof paypal === "undefined") {
        container.innerHTML = `<p class="text-xs font-bold text-red-600">No se pudo cargar el SDK de PayPal.</p>`;
        return;
    }

    container.innerHTML = "";

    paypal.Buttons({
        onClick: function(data, actions) {
            const datosEnvio = obtenerYValidarDatosEnvio();
            if (!datosEnvio) return actions.reject();
            return actions.resolve();
        },
        createOrder: function(data, actions) {
            return actions.order.create({
                purchase_units: [{
                    description: "Compra en Tradicion Xantolo",
                    amount: { currency_code: "MXN", value: totalPagar.toFixed(2) }
                }]
            });
        },
        onApprove: async function(data, actions) {
            const detallesPayPal = await actions.order.capture();
            const datosEnvio = obtenerYValidarDatosEnvio();
            await finalizarOrdenEnBaseDeDatos(datosEnvio, totalPagar, "PayPal Sandbox", detallesPayPal.id);
        },
        onError: function(err) {
            console.error("Error en PayPal:", err);
            alert("Ocurrió un error con la ventana de PayPal.");
        }
    }).render('#paypal-button-container');
}

// CONEXIÓN REAL A MERCADO PAGO CON VERIFICACIÓN DE PAGO APROBADO

async function simularPagoMercadoPago(totalPagar) {
    const datosEnvio = obtenerYValidarDatosEnvio();
    if (!datosEnvio) return;

    const btn = document.getElementById("btn-pagar-mp");
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Conectando con Mercado Pago...';

    // PEGA AQUÍ TU ACCESS TOKEN DE PRUEBA
    const ACCESS_TOKEN_MP = "APP_USR-8375438074552696-111716-8d37e82303ce429e88773d042554d46e-3856148936";
    const referenciaExterna = `TX-${Date.now()}`;

    try {
        const itemsParaMP = estadoApp.carrito.map(item => ({
            title: item.nombre.substring(0, 250),
            quantity: Number(item.cantidad),
            currency_id: "MXN",
            unit_price: Number(item.precio)
        }));

        const response = await fetch("https://api.mercadopago.com/checkout/preferences", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${ACCESS_TOKEN_MP}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                items: itemsParaMP,
                external_reference: referenciaExterna
            })
        });

        if (!response.ok) {
            throw new Error("Mercado Pago rechazó la petición");
        }

        const preferencia = await response.json();

        if (preferencia.init_point) {
            // Abre una ventana flotante centrada (NO una pestaña) y NO guarda nada todavía
            const ancho = 520;
            const alto = 720;
            const izquierda = (window.screen.width / 2) - (ancho / 2);
            const arriba = (window.screen.height / 2) - (alto / 2);

            const ventanaMP = window.open(
                preferencia.init_point,
                "MercadoPagoCheckout",
                `width=${ancho},height=${alto},top=${arriba},left=${izquierda},resizable=yes,scrollbars=yes`
            );

            // Cambiamos el botón a amarillo para confirmar que está en modo espera
            btn.className = "w-full bg-amber-500 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2";
            btn.innerHTML = '<i class="fa-solid fa-clock fa-spin"></i> Esperando que completes el pago en la ventana...';

            // Pregunta cada 3 segundos a Mercado Pago si ya se pagó
            const intervaloVerificacion = setInterval(async () => {
                try {
                    const resPago = await fetch(`https://api.mercadopago.com/v1/payments/search?external_reference=${referenciaExterna}`, {
                        headers: {
                            "Authorization": `Bearer ${ACCESS_TOKEN_MP}`
                        }
                    });

                    if (resPago.ok) {
                        const dataPago = await resPago.json();
                        const pagoAprobado = dataPago.results?.find(p => p.status === "approved");

                        // SOLO SI EL PAGO FUE APROBADO se registra en Supabase
                        if (pagoAprobado) {
                            clearInterval(intervaloVerificacion);
                            if (ventanaMP && !ventanaMP.closed) ventanaMP.close();

                            await finalizarOrdenEnBaseDeDatos(
                                datosEnvio,
                                totalPagar,
                                "Mercado Pago Oficial",
                                String(pagoAprobado.id)
                            );
                            return;
                        }
                    }

                    // Si cierras la ventana flotante sin pagar, se cancela y regresa el botón azul
                    if (ventanaMP && ventanaMP.closed) {
                        clearInterval(intervaloVerificacion);
                        btn.disabled = false;
                        btn.className = "w-full bg-sky-500 hover:bg-sky-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2";
                        btn.innerHTML = `<i class="fa-solid fa-up-right-from-square"></i> Ir a Pagar $${totalPagar.toLocaleString()} MXN`;
                    }
                } catch (errConsulta) {
                    console.error("Verificando pago...", errConsulta);
                }
            }, 3000);
        }

    } catch (error) {
        console.error("Error con Mercado Pago:", error);
        alert("Hubo un problema al conectar con Mercado Pago.");
        btn.disabled = false;
        btn.className = "w-full bg-sky-500 hover:bg-sky-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2";
        btn.innerHTML = `<i class="fa-solid fa-up-right-from-square"></i> Ir a Pagar $${totalPagar.toLocaleString()} MXN`;
    }
}

async function finalizarOrdenEnBaseDeDatos(datosEnvio, totalPagar, metodoPago, referenciaPago) {
    // Respaldamos carrito y datos del cliente antes de limpiar la vista
    const productosComprados = [...estadoApp.carrito];
    const correoCliente = estadoApp.usuarioActual?.email || document.getElementById("envio-email")?.value || "";
    const nombreCliente = estadoApp.usuarioActual?.nombre || document.getElementById("envio-nombre")?.value || "Cliente";

    const resultado = await procesarVenta(datosEnvio, productosComprados, totalPagar, metodoPago, referenciaPago);

    if (!resultado.exito) {
        alert("Error al guardar en base de datos: " + resultado.mensaje);
        return;
    }

    // Disparamos el envío del correo de confirmación
    enviarCorreoConfirmacion(
        correoCliente,
        nombreCliente,
        datosEnvio,
        productosComprados,
        totalPagar,
        metodoPago,
        resultado.folio,
        resultado.referencia
    );

    estadoApp.carrito = [];
    renderHeader(0, estadoApp.usuarioActual);

    const mainContainer = document.getElementById("main-view-container");
    mainContainer.innerHTML = `
        <section class="max-w-xl mx-auto px-4 py-12">
            <div class="bg-white p-8 rounded-2xl border-2 border-emerald-500 shadow-xl text-center space-y-5">
                <div class="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center text-3xl mx-auto">
                    <i class="fa-solid fa-check-double"></i>
                </div>
                <div>
                    <span class="bg-emerald-100 text-emerald-800 text-[10px] font-black px-3 py-1 rounded-full uppercase">Pago Aprobado • Inventario Actualizado</span>
                    <h2 class="text-2xl font-black text-black mt-2">¡Gracias por tu compra!</h2>
                    <p class="text-xs font-bold text-stone-500 mt-1">
                        Enviamos tu comprobante a <span class="text-stone-800">${correoCliente}</span>.
                    </p>
                </div>
                <div class="bg-stone-50 p-4 rounded-xl border border-stone-200 text-left text-xs space-y-2">
                    <div class="flex justify-between"><span class="text-stone-500 font-bold">Folio de Venta (BD):</span><span class="font-black text-stone-900">#${resultado.folio}</span></div>
                    <div class="flex justify-between"><span class="text-stone-500 font-bold">Método de Pago:</span><span class="font-black text-stone-900">${metodoPago}</span></div>
                    <div class="flex justify-between"><span class="text-stone-500 font-bold">Referencia:</span><span class="font-mono font-bold text-orange-600">${resultado.referencia}</span></div>
                    <div class="flex justify-between"><span class="text-stone-500 font-bold">Enviar a:</span><span class="font-bold text-stone-800">${datosEnvio.direccion}, ${datosEnvio.ciudad}</span></div>
                    <div class="border-t border-stone-200 pt-2 flex justify-between text-sm"><span class="font-black text-stone-900">Total Pagado:</span><span class="font-black text-emerald-600">$${totalPagar.toLocaleString()} MXN</span></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button onclick="navegarAVista('mis-compras')" class="w-full bg-stone-900 hover:bg-black text-white font-black py-3.5 rounded-xl text-sm transition shadow-md">
                        Ver Mis Compras
                    </button>
                    <button onclick="navegarAVista('catalogo')" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md">
                        Volver a la Tienda
                    </button>
                </div>
            </div>
        </section>
    `;
}

async function enviarCorreoConfirmacion(correoCliente, nombreCliente, datosEnvio, productosComprados, totalPagar, metodoPago, folio, referencia) {
    try {
        if (typeof emailjs === "undefined" || !correoCliente) return;

        const listaTexto = productosComprados
            .map(item => `• ${item.nombre} (x${item.cantidad}) - $${(item.precio * item.cantidad).toLocaleString()} MXN`)
            .join("\n");

        await emailjs.send("service_ybhi6zy", "template_1y5cwfl", {
            to_email: correoCliente,
            cliente_nombre: nombreCliente,
            folio: folio,
            metodo_pago: metodoPago,
            referencia: referencia,
            direccion: `${datosEnvio.direccion}, ${datosEnvio.ciudad}, C.P. ${datosEnvio.cp}`,
            productos_lista: listaTexto,
            total: totalPagar.toLocaleString()
        });

        console.log("Correo de confirmación enviado a:", correoCliente);
    } catch (error) {
        console.error("Error al enviar el correo con EmailJS:", error);
    }
}

;
function renderVistaLogin() {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    mainContainer.innerHTML = `
        <section class="max-w-md mx-auto px-4 py-16">
            <div class="bg-white p-8 rounded-2xl border-2 border-orange-300 shadow-lg space-y-6 text-center">
                <div class="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-3xl mx-auto shadow-inner">
                    <i class="fa-solid fa-user-lock"></i>
                </div>
                
                <div>
                    <h2 class="text-2xl font-black text-black">Inicia Sesión</h2>
                    <p class="text-xs font-bold text-stone-500 mt-1">Para continuar con tu compra de Xantolo</p>
                </div>

                <div id="login-error-msg" class="hidden bg-red-100 border border-red-300 text-red-700 text-xs font-bold p-3 rounded-lg text-left"></div>

                <form id="login-form" class="space-y-4 text-left" onsubmit="procesarLogin(event)">
                    <div>
                        <label class="font-extrabold text-black block mb-1 text-sm">Correo Electrónico</label>
                        <input type="email" id="login-email" required placeholder="tu@correo.com" class="w-full bg-white border border-stone-300 text-black font-bold rounded-lg px-4 py-3 focus:outline-none focus:border-orange-500 transition">
                    </div>
                    <div>
                        <label class="font-extrabold text-black block mb-1 text-sm">Contraseña</label>
                        <input type="password" id="login-password" required placeholder="••••••••" class="w-full bg-white border border-stone-300 text-black font-bold rounded-lg px-4 py-3 focus:outline-none focus:border-orange-500 transition">
                    </div>
                    
                    <button type="submit" id="btn-submit-login" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2">
                        Ingresar a mi cuenta <i class="fa-solid fa-arrow-right"></i>
                    </button>
                </form>

                <p class="text-xs font-bold text-stone-600 border-t border-stone-200 pt-4">
                    ¿No tienes cuenta? <a href="#" onclick="navegarAVista('registro'); return false;" class="text-orange-600 hover:text-orange-700 transition">Regístrate aquí</a>
                </p>
            </div>
        </section>
    `;
}
;
function renderVistaRegistro() {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    mainContainer.innerHTML = `
        <section class="max-w-md mx-auto px-4 py-16">
            <div class="bg-white p-8 rounded-2xl border-2 border-orange-300 shadow-lg space-y-6 text-center">
                <div class="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-3xl mx-auto shadow-inner">
                    <i class="fa-solid fa-user-plus"></i>
                </div>
                
                <div>
                    <h2 class="text-2xl font-black text-black">Crea tu Cuenta</h2>
                    <p class="text-xs font-bold text-stone-500 mt-1">Únete al mercado huasteco oficial</p>
                </div>

                <div id="registro-error-msg" class="hidden bg-red-100 border border-red-300 text-red-700 text-xs font-bold p-3 rounded-lg text-left"></div>

                <form id="registro-form" class="space-y-4 text-left" onsubmit="procesarRegistro(event)">
                    <div>
                        <label class="font-extrabold text-black block mb-1 text-sm">Nombre Completo</label>
                        <input type="text" id="registro-nombre" required placeholder="Ej. Juan Hernández" class="w-full bg-white border border-stone-300 text-black font-bold rounded-lg px-4 py-3 focus:outline-none focus:border-orange-500 transition">
                    </div>
                    <div>
                        <label class="font-extrabold text-black block mb-1 text-sm">Correo Electrónico</label>
                        <input type="email" id="registro-email" required placeholder="tu@correo.com" class="w-full bg-white border border-stone-300 text-black font-bold rounded-lg px-4 py-3 focus:outline-none focus:border-orange-500 transition">
                    </div>
                    <div>
                        <label class="font-extrabold text-black block mb-1 text-sm">Contraseña</label>
                        <input type="password" id="registro-password" required minlength="6" placeholder="Mínimo 6 caracteres" class="w-full bg-white border border-stone-300 text-black font-bold rounded-lg px-4 py-3 focus:outline-none focus:border-orange-500 transition">
                    </div>
                    
                    <button type="submit" id="btn-submit-registro" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3.5 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2">
                        Registrarme <i class="fa-solid fa-check"></i>
                    </button>
                </form>

                <p class="text-xs font-bold text-stone-600 border-t border-stone-200 pt-4">
                    ¿Ya tienes cuenta? <a href="#" onclick="navegarAVista('login'); return false;" class="text-orange-600 hover:text-orange-700 transition">Inicia sesión</a>
                </p>
            </div>
        </section>
    `;
}
;
// views/misCompras.js - Historial de pedidos del cliente autenticado

async function renderVistaMisCompras() {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;

    // Si no ha iniciado sesión, pedirle que entre a su cuenta
    if (!estadoApp.usuarioActual) {
        mainContainer.innerHTML = `
            <div class="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
                <div class="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-2xl mx-auto">
                    <i class="fa-solid fa-lock"></i>
                </div>
                <h2 class="text-2xl font-black text-black">Inicia sesión para ver tus compras</h2>
                <p class="text-sm font-bold text-stone-500">Aquí podrás consultar tus folios, comprobantes y productos adquiridos.</p>
                <button onclick="navegarAVista('login')" class="bg-orange-500 hover:bg-orange-600 text-white font-black px-6 py-3 rounded-xl text-sm transition shadow-md">
                    Ir a Iniciar Sesión
                </button>
            </div>
        `;
        return;
    }

    // Pantalla de carga mientras consulta Supabase
    mainContainer.innerHTML = `
        <div class="max-w-4xl mx-auto px-4 py-16 text-center space-y-3">
            <i class="fa-solid fa-spinner fa-spin text-3xl text-orange-500"></i>
            <p class="text-sm font-bold text-stone-600">Cargando tu historial de compras...</p>
        </div>
    `;

    const compras = await obtenerComprasUsuarioDB(estadoApp.usuarioActual.id);

    if (compras.length === 0) {
        mainContainer.innerHTML = `
            <div class="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
                <div class="w-16 h-16 bg-stone-100 text-stone-400 rounded-full flex items-center justify-center text-2xl mx-auto">
                    <i class="fa-solid fa-bag-shopping"></i>
                </div>
                <h2 class="text-2xl font-black text-black">Aún no tienes compras registradas</h2>
                <p class="text-sm font-bold text-stone-500">Cuando realices un pedido, aparecerá aquí con su folio y detalle.</p>
                <button onclick="navegarAVista('catalogo')" class="bg-orange-500 hover:bg-orange-600 text-white font-black px-6 py-3 rounded-xl text-sm transition shadow-md">
                    Explorar Catálogo
                </button>
            </div>
        `;
        return;
    }

    mainContainer.innerHTML = `
        <section class="max-w-4xl mx-auto px-4 py-8 space-y-6">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                    <a href="#" onclick="navegarAVista('catalogo'); return false;" class="text-xs font-extrabold text-orange-600 hover:underline flex items-center gap-1">
                        <i class="fa-solid fa-arrow-left"></i> Volver al catálogo
                    </a>
                    <h1 class="text-2xl md:text-3xl font-black text-black mt-1">Mis Compras</h1>
                </div>
                <span class="text-xs font-extrabold bg-stone-200 text-stone-700 px-3 py-1.5 rounded-full self-start sm:self-auto">
                    ${compras.length} ${compras.length === 1 ? 'pedido realizado' : 'pedidos realizados'}
                </span>
            </div>

            <div class="space-y-4">
                ${compras.map(venta => {
                    const fechaRaw = venta.fecha || venta.created_at;
                    const fechaTexto = fechaRaw
                        ? new Date(fechaRaw).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                        : 'Pedido registrado';

                    return `
                        <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                            <div class="bg-stone-50 px-5 py-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div class="flex flex-wrap items-center gap-4">
                                    <div>
                                        <span class="text-stone-400 font-bold block text-[10px] uppercase">Folio</span>
                                        <span class="font-black text-stone-900">#${venta.id}</span>
                                    </div>
                                    <div>
                                        <span class="text-stone-400 font-bold block text-[10px] uppercase">Fecha</span>
                                        <span class="font-bold text-stone-700">${fechaTexto}</span>
                                    </div>
                                    <div>
                                        <span class="text-stone-400 font-bold block text-[10px] uppercase">Método de pago</span>
                                        <span class="font-bold text-stone-700">${venta.metodo_pago || 'En línea'}</span>
                                    </div>
                                    ${venta.referencia_pago ? `
                                        <div>
                                            <span class="text-stone-400 font-bold block text-[10px] uppercase">Referencia</span>
                                            <span class="font-mono font-bold text-orange-600">${venta.referencia_pago}</span>
                                        </div>
                                    ` : ''}
                                </div>

                                <div class="flex items-center gap-3">
                                    <span class="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                                        <i class="fa-solid fa-check mr-1"></i>${venta.estado || 'Pagado'}
                                    </span>
                                    <span class="text-base font-black text-black">$${Number(venta.total || 0).toLocaleString()} MXN</span>
                                </div>
                            </div>

                            <div class="p-5 divide-y divide-stone-100">
                                ${venta.items.length > 0 ? venta.items.map(item => `
                                    <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs">
                                        <div class="flex items-center gap-3">
                                            ${item.imagen
                                                ? `<img src="${item.imagen}" alt="${item.alt || item.nombre}" title="${item.title || item.nombre}" class="w-16 h-16 rounded-lg object-cover border border-stone-300 shrink-0">`
                                                : `<div class="w-14 h-14 rounded-xl bg-stone-100 flex items-center justify-center text-stone-400"><i class="fa-solid fa-mask"></i></div>`
                                            }
                                            <div>
                                                <p class="font-extrabold text-stone-900 text-sm">${item.nombre}</p>
                                                <p class="text-stone-500 font-bold">${item.categoria} • Cantidad: ${item.cantidad} x $${item.precio_venta.toLocaleString()}</p>
                                            </div>
                                        </div>
                                        <span class="font-black text-stone-800 whitespace-nowrap">$${(item.precio_venta * item.cantidad).toLocaleString()} MXN</span>
                                    </div>
                                `).join('') : `<p class="text-xs font-bold text-stone-400">Sin detalle de productos registrado.</p>`}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </section>
    `;
}
;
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
;
// js/app.js - ARCHIVO COMPLETO
const estadoApp = {
    vistaActual: "catalogo", 
    carrito: [], 
    carritoAbierto: false,
    filtros: { categoria: "Todas", orden: "relevancia", busqueda: "" },
    productosGlobales: [], 
    cargando: true,
    usuarioActual: null // Guarda si el usuario inició sesión
};


const CATEGORIAS_CATALOGO = [
    "Máscaras de Madera",
    "Máscaras de Cartonería",
    "Vestuario de Viejos",
    "Sombreros y Chirriones",
    "Kits de Cuadrilla"
];

function generarSlug(texto) {
    return String(texto)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-");
}

function aplicarRutaDesdeHash() {
    const hash = window.location.hash.replace(/^#\/?/, "");
    if (!hash) return;

    if (hash.startsWith("catalogo/")) {
        const slugCategoria = hash.replace("catalogo/", "");
        const encontrada = CATEGORIAS_CATALOGO.find(cat => generarSlug(cat) === slugCategoria);
        estadoApp.vistaActual = "catalogo";
        estadoApp.filtros.categoria = encontrada || "Todas";
    } else if (hash === "blog" || hash.startsWith("blog/")) {
        estadoApp.vistaActual = "blog";
    } else if (["catalogo", "pago", "login", "registro", "mis-compras"].includes(hash)) {
        estadoApp.vistaActual = hash;
    }
}

function actualizarTituloSEO() {
    const titulos = {
        "catalogo": estadoApp.filtros.categoria !== "Todas"
            ? `${estadoApp.filtros.categoria} | Tradición Xantolo`
            : "Tradición Xantolo | Máscaras de Madera y Vestuario Huasteco",
        "pago": "Finalizar Compra Segura | Tradición Xantolo",
        "mis-compras": "Mis Compras | Tradición Xantolo",
        "login": "Iniciar Sesión | Tradición Xantolo",
        "registro": "Crear Cuenta | Tradición Xantolo",
        "blog": "Blog Cultural y Guías de Xantolo | Tradición Xantolo",
    };
    document.title = titulos[estadoApp.vistaActual] || "Tradición Xantolo";
    if (typeof gtag === "function") {
        gtag("event", "page_view", {
            page_title: document.title,
            page_location: window.location.href,
            page_path: window.location.pathname + (window.location.hash || "#/catalogo")
        });
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    aplicarRutaDesdeHash();
    actualizarInterfazCompleta(); 
    
    // Verificar si el usuario ya había iniciado sesión antes
    estadoApp.usuarioActual = await obtenerSesionActual();
    estadoApp.productosGlobales = await obtenerProductosDesdeDB();
    estadoApp.cargando = false;
    actualizarInterfazCompleta();
});

window.addEventListener("hashchange", () => {
    aplicarRutaDesdeHash();
    actualizarInterfazCompleta();
});

function actualizarInterfazCompleta() {
    const totalItems = estadoApp.carrito.reduce((acc, item) => acc + item.cantidad, 0);
    
    actualizarTituloSEO();
    renderHeader(totalItems, estadoApp.usuarioActual);
    renderFooter();

    if (estadoApp.vistaActual === "catalogo") {
        if (estadoApp.cargando) {
            renderVistaCargando();
        } else {
            const productosFiltrados = obtenerProductosFiltrados();
            renderVistaCatalogo(productosFiltrados, estadoApp.filtros);
        }
    } else if (estadoApp.vistaActual === "pago") {
        renderVistaPago(estadoApp.carrito);
    } else if (estadoApp.vistaActual === "login") {
        renderVistaLogin();
    } else if (estadoApp.vistaActual === "registro") {
        renderVistaRegistro();
    } else if (estadoApp.vistaActual === "mis-compras") {
        renderVistaMisCompras();
    } else if (estadoApp.vistaActual === "blog") {
    renderVistaBlog();
    }

    // Siempre activo en Catálogo, Mis Compras, Pago, Login y Registro
    inicializarBuscadorGlobal();
    renderCartDrawer(estadoApp.carrito, estadoApp.carritoAbierto);
}

// VISTA DE CARGA
function renderVistaCargando() {
    const mainContainer = document.getElementById("main-view-container");
    if (!mainContainer) return;
    
    mainContainer.innerHTML = `
        <div class="max-w-7xl mx-auto px-4 py-20 text-center flex flex-col items-center justify-center min-h-[50vh]">
             <i class="fa-solid fa-spinner fa-spin text-4xl text-orange-500 mb-4"></i>
             <h2 class="text-xl font-black text-black">Conectando con el taller artesanal...</h2>
             <p class="text-stone-500 mt-2">Cargando catálogo de productos desde la base de datos.</p>
        </div>
    `;
}

// PROTECCIÓN DE RUTAS Y NAVEGACIÓN
function navegarAVista(nombreVista, subSlug = "") {
    if ((nombreVista === "pago" || nombreVista === "mis-compras") && !estadoApp.usuarioActual) {
        alert("¡Hola! Necesitas iniciar sesión para acceder a esta sección.");
        estadoApp.vistaActual = "login";
        subSlug = "";
    } else {
        estadoApp.vistaActual = nombreVista;
    }

    const rutaFinal = subSlug ? `#/${estadoApp.vistaActual}/${subSlug}` : `#/${estadoApp.vistaActual}`;

    // ESCUDO: Evita que el navegador colapse si se abre con doble clic (file:///)
    try {
        window.history.pushState(null, '', rutaFinal);
    } catch (error) {
        console.warn("Ejecutando en archivo local, URLs amigables pausadas por seguridad.");
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
    actualizarInterfazCompleta();
}

// --- LOGICA DE FORMULARIOS DE AUTENTICACION ---
async function procesarRegistro(event) {
    event.preventDefault(); 
    const btn = document.getElementById("btn-submit-registro");
    const errorBox = document.getElementById("registro-error-msg");
    const nombre = document.getElementById("registro-nombre").value.trim();
    const email = document.getElementById("registro-email").value.trim();
    const password = document.getElementById("registro-password").value;

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Registrando...';
    errorBox.classList.add("hidden");

    const resultado = await registrarUsuarioDB(email, password, nombre);
    
    if (resultado.exito) {
        mostrarModalConfirmacionRegistro(email);
    } else {
        errorBox.textContent = "Error: " + resultado.mensaje;
        errorBox.classList.remove("hidden");
        btn.disabled = false;
        btn.innerHTML = 'Registrarme <i class="fa-solid fa-check"></i>';
    }
}

function mostrarModalConfirmacionRegistro(email) {
    const modalPrevio = document.getElementById("modal-confirmacion-registro");
    if (modalPrevio) modalPrevio.remove();

    const modal = document.createElement("div");
    modal.id = "modal-confirmacion-registro";
    modal.className = "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4";
    modal.innerHTML = `
        <div class="bg-white rounded-2xl max-w-md w-full p-6 md:p-8 shadow-2xl border-2 border-orange-400 text-center space-y-5">
            <div class="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-3xl mx-auto">
                <i class="fa-solid fa-envelope-circle-check"></i>
            </div>
            <div class="space-y-2">
                <h3 class="text-xl font-black text-black">¡Revisa tu correo!</h3>
                <p class="text-xs font-bold text-stone-600 leading-relaxed">
                    Se ha enviado un correo de confirmación a tu bandeja de entrada:
                </p>
                <p id="modal-registro-email" class="text-sm font-black text-orange-600 bg-orange-50 py-2 px-3 rounded-lg border border-orange-200 break-all"></p>
                <p class="text-[11px] font-bold text-stone-500">
                    Abre el enlace que te enviamos (revisa también spam) y después inicia sesión con tu cuenta.
                </p>
            </div>
            <button id="btn-okey-registro" type="button" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3 rounded-xl text-sm transition shadow-md">
                Okey
            </button>
        </div>
    `;

    document.body.appendChild(modal);
    document.getElementById("modal-registro-email").textContent = email;

    document.getElementById("btn-okey-registro").addEventListener("click", () => {
        modal.remove();
        navegarAVista("login");
    });
}

async function procesarLogin(event) {
    event.preventDefault();
    const btn = document.getElementById("btn-submit-login");
    const errorBox = document.getElementById("login-error-msg");
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verificando...';
    errorBox.classList.add("hidden");

    const resultado = await iniciarSesionDB(email, password);
    
    if (resultado.exito) {
        estadoApp.usuarioActual = { id: resultado.user.id, email: email, nombre: resultado.nombre };
        navegarAVista(estadoApp.carrito.length > 0 ? 'pago' : 'catalogo');
    } else {
        errorBox.textContent = resultado.mensaje;
        errorBox.classList.remove("hidden");
        btn.innerHTML = 'Ingresar a mi cuenta <i class="fa-solid fa-arrow-right"></i>';
    }
}

async function procesarCerrarSesion() {
    await cerrarSesionDB();
    estadoApp.usuarioActual = null;
    navegarAVista('catalogo');
}

// --- FILTROS, CARRITO Y BUSCADOR ---
function obtenerProductosFiltrados() {
    let lista = [...estadoApp.productosGlobales];
    if (estadoApp.filtros.categoria !== "Todas") {
        lista = lista.filter(p => p.categoria === estadoApp.filtros.categoria);
    }
    if (estadoApp.filtros.busqueda.trim() !== "") {
        const q = estadoApp.filtros.busqueda.toLowerCase();
        lista = lista.filter(p => 
            p.nombre.toLowerCase().includes(q) ||
            (p.descripcion && p.descripcion.toLowerCase().includes(q)) ||
            p.categoria.toLowerCase().includes(q) ||
            (p.artesano && p.artesano.toLowerCase().includes(q))
        );
    }
    if (estadoApp.filtros.orden === "menor-precio") {
        lista.sort((a, b) => a.precio - b.precio);
    } else if (estadoApp.filtros.orden === "mayor-precio") {
        lista.sort((a, b) => b.precio - a.precio);
    }
    return lista;
}

function filtrarPorCategoria(categoria) {
    estadoApp.filtros.categoria = categoria;
    const slug = categoria === "Todas" ? "" : generarSlug(categoria);
    navegarAVista("catalogo", slug);
}

function cambiarOrdenProductos(orden) {
    estadoApp.filtros.orden = orden;
    actualizarInterfazCompleta();
}

function toggleCartDrawer(estado) {
    estadoApp.carritoAbierto = estado;
    renderCartDrawer(estadoApp.carrito, estadoApp.carritoAbierto);
}

function agregarAlCarrito(productoId) {
    const prod = estadoApp.productosGlobales.find(p => p.id === productoId);
    if (!prod) return;

    const stockDisponible = Number(prod.stock) || 0;
    if (stockDisponible <= 0) {
        alert("Lo sentimos, este producto se encuentra agotado.");
        return;
    }

    const existente = estadoApp.carrito.find(item => item.id === productoId);
    if (existente) {
        if (existente.cantidad >= stockDisponible) {
            alert(`Solo tenemos ${stockDisponible} ${stockDisponible === 1 ? 'pieza disponible' : 'piezas disponibles'} de "${prod.nombre}".`);
            estadoApp.carritoAbierto = true;
            actualizarInterfazCompleta();
            return;
        }
        existente.cantidad += 1;
    } else {
        estadoApp.carrito.push({ ...prod, cantidad: 1 });
    }

    estadoApp.carritoAbierto = true;
    actualizarInterfazCompleta();
}

function comprarAhora(productoId) {
    const prod = estadoApp.productosGlobales.find(p => p.id === productoId);
    if (!prod) return;

    const stockDisponible = Number(prod.stock) || 0;
    if (stockDisponible <= 0) {
        alert("Lo sentimos, este producto se encuentra agotado.");
        return;
    }

    const existente = estadoApp.carrito.find(item => item.id === productoId);
    if (!existente) {
        estadoApp.carrito.push({ ...prod, cantidad: 1 });
    } else if (existente.cantidad > stockDisponible) {
        existente.cantidad = stockDisponible;
    }

    estadoApp.carritoAbierto = false;
    navegarAVista("pago");
}

function cambiarCantidadCarrito(productoId, delta) {
    const item = estadoApp.carrito.find(i => i.id === productoId);
    if (!item) return;

    if (delta > 0) {
        const prodLive = estadoApp.productosGlobales.find(p => p.id === productoId);
        const stockDisponible = prodLive ? (Number(prodLive.stock) || 0) : (Number(item.stock) || 0);

        if (item.cantidad + delta > stockDisponible) {
            alert(`Solo hay ${stockDisponible} ${stockDisponible === 1 ? 'pieza disponible' : 'piezas disponibles'} en inventario.`);
            return;
        }
    }

    item.cantidad += delta;
    if (item.cantidad <= 0) {
        estadoApp.carrito = estadoApp.carrito.filter(i => i.id !== productoId);
    }
    actualizarInterfazCompleta();
}

function eliminarDelCarrito(productoId) {
    estadoApp.carrito = estadoApp.carrito.filter(i => i.id !== productoId);
    actualizarInterfazCompleta();
}

function inicializarBuscadorGlobal() {
    const searchInput = document.getElementById("global-search-input");
    const clearBtn = document.getElementById("clear-search-btn");
    const searchBtn = document.getElementById("search-btn-trigger");
    const dropdown = document.getElementById("search-results-dropdown");
    const targetElements = document.querySelectorAll(".search-target");

    if (!searchInput) return;

    searchInput.value = estadoApp.filtros.busqueda;
    if (searchInput.value.length > 0 && clearBtn) clearBtn.classList.remove("hidden");

    targetElements.forEach(el => {
        if (!el.dataset.originalContent) el.dataset.originalContent = el.textContent;
    });

    const ejecutarBusquedaYRedirigir = () => {
        estadoApp.filtros.busqueda = searchInput.value;
        estadoApp.filtros.categoria = "Todas";
        if (dropdown) dropdown.classList.add("hidden");
        navegarAVista("catalogo");
    };

    searchInput.addEventListener("input", (e) => {
        const query = e.target.value.trim().toLowerCase();
        estadoApp.filtros.busqueda = e.target.value;
        if (query.length > 0) {
            if (clearBtn) clearBtn.classList.remove("hidden");
            ejecutarResaltadoYDropdown(query, targetElements, dropdown);
        } else {
            limpiarResaltado(targetElements, dropdown, clearBtn);
        }
    });

    searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            ejecutarBusquedaYRedirigir();
        }
    });

    if (searchBtn) {
        searchBtn.addEventListener("click", () => {
            ejecutarBusquedaYRedirigir();
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            estadoApp.filtros.busqueda = "";
            searchInput.value = "";
            limpiarResaltado(targetElements, dropdown, clearBtn);
            if (estadoApp.vistaActual === "catalogo") {
                actualizarInterfazCompleta();
            }
        });
    }
}

function ejecutarResaltadoYDropdown(query, elements, dropdown) {
    if (!dropdown) return;
    dropdown.innerHTML = "";
    let matchCount = 0;

    estadoApp.productosGlobales.forEach(prod => {
        if (prod.nombre.toLowerCase().includes(query) || prod.categoria.toLowerCase().includes(query)) {
            matchCount++;
            const item = document.createElement("div");
            item.className = "p-3 hover:bg-stone-100 cursor-pointer text-xs flex items-center justify-between transition";
            item.innerHTML = `
                <div class="flex items-center gap-2.5">
                    <img src="${prod.imagen}" alt="${prod.alt || prod.nombre}" title="${prod.title || prod.nombre}" class="w-8 h-8 rounded object-cover border border-stone-200">
                    <div>
                        <p class="font-bold text-black">${prod.nombre}</p>
                        <p class="text-[11px] text-orange-600 font-bold">$${prod.precio} MXN • ${prod.categoria}</p>
                    </div>
                </div>
                <span class="text-[10px] bg-white text-stone-500 px-2 py-0.5 rounded font-bold border border-stone-200">Ver</span>
            `;
            item.addEventListener("click", () => {
                estadoApp.filtros.busqueda = prod.nombre;
                estadoApp.filtros.categoria = "Todas";
                navegarAVista("catalogo");
            });
            dropdown.appendChild(item);
        }
    });

    elements.forEach(el => {
        const text = el.dataset.originalContent;
        if (text && text.toLowerCase().includes(query)) {
            const regex = new RegExp(`(${escapeRegex(query)})`, "gi");
            el.innerHTML = text.replace(regex, `<mark class="search-highlight">$1</mark>`);
        } else if (text) {
            el.innerHTML = text;
        }
    });

    if (matchCount > 0) dropdown.classList.remove("hidden");
    else {
        dropdown.innerHTML = '<div class="p-3 text-xs text-stone-500 text-center font-bold">Presiona Enter para buscar en la tienda</div>';
        dropdown.classList.remove("hidden");
    }
}

function limpiarResaltado(elements, dropdown, clearBtn) {
    clearBtn.classList.add("hidden");
    dropdown.classList.add("hidden");
    elements.forEach(el => {
        if (el.dataset.originalContent) el.innerHTML = el.dataset.originalContent;
    });
}

function escapeRegex(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// --- SHARE SOCIAL (FACEBOOK, WHATSAPP, X Y COPIAR ENLACE) ---
function obtenerUrlAbsoluta(rutaRelativa) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}${rutaRelativa || '#/catalogo'}`;
}

function compartirEnRed(red, titulo, rutaRelativa) {
    const url = encodeURIComponent(obtenerUrlAbsoluta(rutaRelativa));
    const texto = encodeURIComponent(`${titulo} — Descúbrelo en Tradición Xantolo:`);
    let enlace = "";

    if (red === "whatsapp") {
        enlace = `https://wa.me/?text=${texto}%20${url}`;
    } else if (red === "facebook") {
        enlace = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
    } else if (red === "x") {
        enlace = `https://twitter.com/intent/tweet?text=${texto}&url=${url}`;
    }

    if (enlace) {
        window.open(enlace, "_blank", "noopener,noreferrer,width=640,height=520");
    }
}

async function copiarEnlaceCompartir(rutaRelativa, boton) {
    const urlFinal = obtenerUrlAbsoluta(rutaRelativa);
    try {
        await navigator.clipboard.writeText(urlFinal);
        if (boton) {
            const iconoOriginal = boton.innerHTML;
            boton.innerHTML = '<i class="fa-solid fa-check"></i>';
            setTimeout(() => { boton.innerHTML = iconoOriginal; }, 1800);
        }
    } catch {
        prompt("Copia este enlace para compartir:", urlFinal);
    }
}

// --- CONFERENCIAS WEB (WEBCONFERENCE: JITSI MEET / GOOGLE MEET) ---
function abrirModalVideoconferencia() {
    const existente = document.getElementById("modal-webconference");
    if (existente) existente.remove();

    const salaJitsi = "https://meet.jit.si/TradicionXantolo-AsesoriaCuadrillas";
    const enlaceWhatsAppCita = "https://wa.me/527710000000?text=" + encodeURIComponent(
        "Hola Tradición Xantolo, me gustaría agendar una videollamada por Google Meet para cotizar máscaras o un kit de cuadrilla."
    );

    const modal = document.createElement("div");
    modal.id = "modal-webconference";
    modal.className = "fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4";
    modal.innerHTML = `
        <div class="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border-2 border-orange-500">
            <div class="bg-stone-900 text-white px-6 py-4 flex items-center justify-between border-b border-orange-500">
                <div class="flex items-center gap-2.5">
                    <span class="w-9 h-9 rounded-lg bg-orange-500 flex items-center justify-center text-white">
                        <i class="fa-solid fa-video"></i>
                    </span>
                    <div>
                        <h3 class="text-sm font-black">Asesoría Artesanal por Videoconferencia</h3>
                        <p class="text-[11px] text-orange-400 font-bold">Atención a cuadrillas y pedidos especiales</p>
                    </div>
                </div>
                <button onclick="cerrarModalVideoconferencia()" class="text-stone-400 hover:text-white text-lg" aria-label="Cerrar">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>

            <div class="p-6 space-y-4 text-xs text-stone-700">
                <p class="font-semibold leading-relaxed">
                    Elige el canal de conferencia web que prefieras para conversar en vivo con el equipo de <strong>Tradición Xantolo</strong> y ver las piezas en tiempo real:
                </p>

                <div class="p-4 rounded-xl bg-orange-50 border border-orange-200 space-y-2">
                    <p class="font-black text-stone-900 text-sm flex items-center gap-2">
                        <i class="fa-solid fa-tower-broadcast text-orange-600"></i> Sala Instantánea (Jitsi Meet)
                    </p>
                    <p class="text-stone-600">Ingresa directo desde tu navegador o celular sin instalar aplicaciones ni crear cuenta.</p>
                    <a href="${salaJitsi}" target="_blank" rel="noopener noreferrer"
                        class="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-black px-4 py-2.5 rounded-lg transition shadow-sm">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir Sala de Videollamada
                    </a>
                </div>

                <div class="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                    <p class="font-black text-stone-900 text-sm flex items-center gap-2">
                        <i class="fa-brands fa-google text-emerald-600"></i> Agendar sesión por Google Meet
                    </p>
                    <p class="text-stone-600">Horario de atención en vivo: lunes a sábado de 10:00 a 19:00 h (Hora Centro).</p>
                    <div class="flex flex-wrap gap-2 pt-1">
                        <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer"
                            class="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-black text-white font-bold px-3.5 py-2 rounded-lg transition">
                            <i class="fa-solid fa-video"></i> Crear reunión en Google Meet
                        </a>
                        <a href="${enlaceWhatsAppCita}" target="_blank" rel="noopener noreferrer"
                            class="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-lg transition">
                            <i class="fa-brands fa-whatsapp"></i> Solicitar cita
                        </a>
                    </div>
                </div>
            </div>
        </div>
    `;

    modal.addEventListener("click", (e) => {
        if (e.target === modal) cerrarModalVideoconferencia();
    });
    document.body.appendChild(modal);
}

function cerrarModalVideoconferencia() {
    const modal = document.getElementById("modal-webconference");
    if (modal) modal.remove();
}