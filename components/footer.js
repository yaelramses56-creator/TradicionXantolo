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