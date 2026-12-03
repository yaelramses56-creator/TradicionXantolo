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