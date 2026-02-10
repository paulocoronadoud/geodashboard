class GeoDashboardMap {
  constructor(mapDivId = "map") {
    this.mapDivId = mapDivId;

    this.map = null;
    this.baseLayer = null;

    this.geojsonLayer = null;

    this.rotationTimer = null;
    this.rotationIndex = 0;
    this.rotationList = [];
  }

  /**
   * 1) Carga un mapa centrado en Bogotá
   */
  cargarMapaBogota() {
    // Bogotá (aprox.)
    const bogotaLatLng = [4.7110, -74.0721];
    const zoom = 12;

    // Crear mapa
    this.map = L.map(this.mapDivId).setView(bogotaLatLng, zoom);

    // Capa base (OpenStreetMap)
    this.baseLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap contributors'
    });

    this.baseLayer.addTo(this.map);
    return this.map;
  }

  /**
   * 2) Carga un GeoJSON por URL y lo dibuja
   *    - Reemplaza el layer anterior si existía
   *    - Ajusta el mapa al bounds del nuevo GeoJSON (si aplica)
   */
  async cargarGeojson(url) {
    if (!this.map) {
      throw new Error("Primero debes ejecutar cargarMapaBogota() para inicializar el mapa.");
    }

    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`No se pudo cargar GeoJSON (${res.status}) desde: ${url}`);
    }

    const data = await res.json();

    // Remover GeoJSON anterior
    if (this.geojsonLayer) {
      this.map.removeLayer(this.geojsonLayer);
      this.geojsonLayer = null;
    }

    // Crear layer GeoJSON nuevo
    this.geojsonLayer = L.geoJSON(data, {
      // style: (feature) => ({ weight: 2 }), // opcional
      onEachFeature: (feature, layer) => {
        // Popup básico (opcional)
        if (feature && feature.properties) {
          layer.bindPopup(
            `<pre style="margin:0;white-space:pre-wrap;">${JSON.stringify(feature.properties, null, 2)}</pre>`
          );
        }
      }
    }).addTo(this.map);

    // Ajustar vista al contenido
    try {
      const bounds = this.geojsonLayer.getBounds();
      if (bounds && bounds.isValid()) {
        this.map.fitBounds(bounds, { padding: [20, 20] });
      }
    } catch (_) {
      // Si no hay bounds (p.ej. geojson vacío), no hacemos nada
    }

    return this.geojsonLayer;
  }

  /**
   * 3) Rota la carga de GeoJSON desde una lista, cada N ms (por defecto 3000 ms)
   *    - Si quieres "cambiar el nombre" del GeoJSON, aquí asumimos que eso significa
   *      cambiar la URL/archivo a cargar desde la lista.
   */
  iniciarRotacionGeojson(listaUrls, cadaMs = 3000) {
    if (!Array.isArray(listaUrls) || listaUrls.length === 0) {
      throw new Error("listaUrls debe ser un array no vacío de URLs/rutas a GeoJSON.");
    }

    this.rotationList = listaUrls;
    this.rotationIndex = 0;

    // Si ya había rotación, la detenemos
    this.detenerRotacionGeojson();

    // Cargar el primero inmediatamente
    this.cargarGeojson(this.rotationList[this.rotationIndex]).catch(console.error);

    // Programar rotación
    this.rotationTimer = setInterval(() => {
      this.rotationIndex = (this.rotationIndex + 1) % this.rotationList.length;
      const nextUrl = this.rotationList[this.rotationIndex];

      this.cargarGeojson(nextUrl).catch(console.error);
    }, cadaMs);

    return this.rotationTimer;
  }

  detenerRotacionGeojson() {
    if (this.rotationTimer) {
      clearInterval(this.rotationTimer);
      this.rotationTimer = null;
    }
  }
}
