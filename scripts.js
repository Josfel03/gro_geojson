// script.js — mostrar CP (d_codigo) y manejo robusto de GeoJSON

// 1. Inicializar el mapa y centrarlo en Guerrero
const map = L.map('map').setView([17.6, -99.5], 8);

// 2. Añadir capa base OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

// Variables globales
let geojsonLayer = null;
let selectedLayer = null;

// --- Estilos ---
function style(feature) {
    return {
        fillColor: '#3388ff',
        weight: 1,
        opacity: 1,
        color: 'white',
        dashArray: '3',
        fillOpacity: 0.6
    };
}
function highlightStyle() {
    return {
        weight: 3,
        color: '#333',
        dashArray: '',
        fillOpacity: 0.85
    };
}
function selectedStyle() {
    return {
        fillColor: '#ff9933',
        weight: 3,
        color: '#cc5500',
        dashArray: '',
        fillOpacity: 0.9
    };
}

// --- Control de info (topright) ---
const info = L.control({ position: 'topright' });

info.onAdd = function (map) {
    this._div = L.DomUtil.create('div', 'info');
    this.update();
    return this._div;
};

info.update = function (props) {
    // Mostramos CP como prioridad
    const cp = props?.d_codigo ? `CP ${props.d_codigo}` : null;
    const name = cp || '—';
    const extra = props?.municipio ? `<br/>Municipio: ${props.municipio}` : '';
    this._div.innerHTML = `<h4>Código Postal (Guerrero)</h4>` + (props ? `<b>${name}</b>${extra}` : 'Pasa el mouse sobre un polígono');
};

info.addTo(map);

// --- Eventos por feature ---
function highlightFeature(e) {
    const layer = e.target;
    if (selectedLayer && layer === selectedLayer) return;
    layer.setStyle(highlightStyle());
    layer.bringToFront();
    info.update(layer.feature.properties);
}

function resetHighlight(e) {
    const layer = e.target;
    if (selectedLayer && layer === selectedLayer) {
        layer.setStyle(selectedStyle());
        return;
    }
    geojsonLayer.resetStyle(layer);
    info.update();
}

function zoomToFeature(e) {
    const layer = e.target;

    // Toggle selección
    if (selectedLayer && selectedLayer !== layer) {
        geojsonLayer.resetStyle(selectedLayer);
    }

    if (selectedLayer === layer) {
        // Deseleccionar
        selectedLayer = null;
        geojsonLayer.resetStyle(layer);
        map.closePopup();
        info.update();
    } else {
        // Seleccionar nuevo
        selectedLayer = layer;
        layer.setStyle(selectedStyle());
        layer.bringToFront();
        info.update(layer.feature.properties);

        // Popup mostrando CP (y municipio si existe)
        const props = layer.feature.properties || {};
        const cp = props?.d_codigo ? `CP ${props.d_codigo}` : 'CP desconocido';
        const mun = props?.municipio ? `<br/>Municipio: ${props.municipio}` : '';
        layer.bindPopup(`<strong>${cp}</strong>${mun}`, { maxWidth: 300 }).openPopup();

        map.fitBounds(layer.getBounds(), { maxZoom: 13 });
    }
}

function onEachFeature(feature, layer) {
    layer.on({
        mouseover: highlightFeature,
        mouseout: resetHighlight,
        click: zoomToFeature
    });
    // cursor pointer
    layer.on('add', () => {
        if (layer._path) layer._path.style.cursor = 'pointer';
    });
}

// --- CARGA ROBUSTA DEL GEOJSON LOCAL ---
// Asegúrate de que 'guerrero.geojson' está en la misma carpeta que index.html
const geojsonURL = 'gro.geojson';

fetch(geojsonURL)
  .then(resp => {
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return resp.text(); // trabajamos con texto para poder intentar reparar si hace falta
  })
  .then(text => {
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      console.warn('JSON inválido — intentando normalizar texto para construir FeatureCollection...', err);
      // Intento de reparación: unir features pegados
      const joined = text.replace(/}\s*,?\s*{\s*/g, '},{');
      const fixed = `{"type":"FeatureCollection","features":[${joined}]}`;
      try {
        data = JSON.parse(fixed);
        console.info('Archivo reparado como FeatureCollection (provisional).');
      } catch (err2) {
        console.error('No se pudo parsear ni reparar el GeoJSON.', err2);
        throw err2;
      }
    }

    // Normalizar a FeatureCollection
    if (!data) throw new Error('GeoJSON vacío o inválido.');
    if (data.type === 'Feature') data = { type: 'FeatureCollection', features: [data] };
    else if (Array.isArray(data)) data = { type: 'FeatureCollection', features: data };
    else if (data.type === 'FeatureCollection' && Array.isArray(data.features)) { /* ok */ }
    else if (data.features && Array.isArray(data.features)) { /* ok */ }
    else throw new Error('Estructura GeoJSON desconocida.');

    if (!data.features || data.features.length === 0) throw new Error('GeoJSON no tiene features.');

    console.log('Primer feature.properties =>', data.features[0].properties);

    // Crear capa con los CP
    geojsonLayer = L.geoJson(data, {
        style: style,
        onEachFeature: onEachFeature
    }).addTo(map);

    try {
        map.fitBounds(geojsonLayer.getBounds());
    } catch (err) {
        console.warn('No se pudo ajustar bounds del GeoJSON:', err);
    }
  })
  .catch(err => {
    console.error('Error al cargar o parsear guerrero.geojson:', err);
    alert('No se pudo cargar "guerrero.geojson". Verifica la consola (F12). También asegúrate de servir los archivos con un servidor local, p. ej.: python -m http.server');
  });
