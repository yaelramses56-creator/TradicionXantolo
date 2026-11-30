function renderFooter() {
  const footerContainer = document.getElementById("footer-container");
  if (!footerContainer) return;

  footerContainer.innerHTML = `
        <footer class="bg-stone-950 text-stone-400 border-t-2 border-orange-600 mt-16">
            <div class="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 text-sm">
                
                <div class="space-y-3">
                    <div class="flex items-center gap-2 text-orange-500 font-black text-lg">
                        <i class="fa-solid fa-masks-theater"></i>
                        <span class="search-target">Tradicion Xantolo</span>
                    </div>
                    <p class="text-xs text-stone-500 leading-relaxed search-target">
                        Plataforma líder de comercio electrónico dedicada a preservar y distribuir máscaras de madera e indumentaria de cuadrillas en la Huasteca Hidalguense.
                    </p>
                </div>

                <div>
                    <h4 class="text-stone-200 font-bold mb-3 uppercase text-xs tracking-wider">Categorías</h4>
                    <ul class="space-y-2 text-xs">
                        <li><a href="#" onclick="filtrarPorCategoria('Máscaras de Madera'); return false;" class="hover:text-orange-500 transition">Máscaras de Madera Pemuche</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Máscaras de Cartonería'); return false;" class="hover:text-orange-500 transition">Máscaras de Cartonería</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Vestuario de Viejos'); return false;" class="hover:text-orange-500 transition">Trajes de Viejos y Comineras</a></li>
                        <li><a href="#" onclick="filtrarPorCategoria('Kits de Cuadrilla'); return false;" class="hover:text-orange-500 transition">Kits Completos de Cuadrilla</a></li>
                        <li><a href="#" onclick="navegarAVista('blog'); return false;" class="hover:text-orange-500 transition">Blog Cultural Xantolo</a></li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-stone-200 font-bold mb-3 uppercase text-xs tracking-wider">Compra Protegida</h4>
                    <ul class="space-y-2 text-xs">
                        <li class="search-target"><i class="fa-solid fa-shield-halved text-orange-600 mr-1.5"></i> Garantía de tallado artesanal</li>
                        <li class="search-target"><i class="fa-solid fa-truck-fast text-orange-600 mr-1.5"></i> Envíos a toda la Huasteca</li>
                        <li class="search-target"><i class="fa-regular fa-credit-card text-orange-600 mr-1.5"></i> Meses sin intereses con tarjetas</li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-stone-200 font-bold mb-3 uppercase text-xs tracking-wider">Centro de Distribución</h4>
                    <p class="text-xs text-stone-500 search-target leading-relaxed">
                        Zona Centro, C.P. 43000<br>
                        Huejutla de Reyes, Hidalgo, México.<br>
                        Atención a cuadrillas y mayoreo.
                    </p>
                </div>

                <div class="space-y-3">
                    <h4 class="text-stone-200 font-bold uppercase text-xs tracking-wider">Comunicación y Redes</h4>
                    <p class="text-xs text-stone-500 leading-relaxed">
                        Síguenos en nuestras redes oficiales o conéctate por videoconferencia con nuestros asesores.
                    </p>
                    <div class="flex items-center gap-2 pt-1">
                        <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="Facebook Tradición Xantolo" title="Facebook Oficial"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-blue-600 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-facebook-f"></i>
                        </a>
                        <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" aria-label="Instagram Tradición Xantolo" title="Instagram Oficial"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-pink-600 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-instagram"></i>
                        </a>
                        <a href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" aria-label="YouTube Tradición Xantolo" title="Canal de YouTube"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-red-600 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-youtube"></i>
                        </a>
                        <a href="https://wa.me/527710000000" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Business Tradición Xantolo" title="WhatsApp de Atención"
                            class="w-9 h-9 rounded-lg bg-stone-800 hover:bg-emerald-600 text-white flex items-center justify-center transition">
                            <i class="fa-brands fa-whatsapp"></i>
                        </a>
                    </div>
                    <button onclick="abrirModalVideoconferencia()"
                        class="mt-2 inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black px-3.5 py-2 rounded-lg transition shadow-sm">
                        <i class="fa-solid fa-video"></i> Sala de Videoconferencia
                    </button>
                </div>

            </div>
            <div class="bg-black/80 py-4 text-center text-[11px] text-stone-600 border-t border-stone-900">
                © 2026 Tradicion Xantolo S.A. de C.V. - Todos los derechos reservados | Proyecto E-commerce ISC - IT Huejutla.
            </div>
        </footer>
    `;
}