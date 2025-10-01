// script.js — adaptado para mostrar MUNICIPIOS (NOMGEO)

// 1. Inicializar el mapa y centrarlo en Guerrero
const map = L.map('map').setView([17.6, -99.5], 8);

// 2. Añadir capa base OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

// Variables globales
let geojsonLayer = null;
let selectedLayer = null;

// --- Estilos (sin cambios) ---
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

// CAMBIO 1: Actualizamos el panel de información para mostrar el nombre del municipio.
info.update = function (props) {
    const name = props?.NOMGEO || '—'; // Leemos la propiedad NOMGEO
    this._div.innerHTML = `<h4>Municipio de Guerrero</h4>` + (props ? `<b>${name}</b>` : 'Pasa el mouse sobre un municipio');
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

    if (selectedLayer && selectedLayer !== layer) {
        geojsonLayer.resetStyle(selectedLayer);
    }

    if (selectedLayer === layer) {
        selectedLayer = null;
        geojsonLayer.resetStyle(layer);
        map.closePopup();
        info.update();
    } else {
        selectedLayer = layer;
        layer.setStyle(selectedStyle());
        layer.bringToFront();
        info.update(layer.feature.properties);

        // CAMBIO 2: Actualizamos el popup para mostrar el nombre del municipio.
        const props = layer.feature.properties || {};
        const mun = props?.NOMGEO ? props.NOMGEO : 'Municipio desconocido';
        layer.bindPopup(`<strong>${mun}</strong>`, { maxWidth: 300 }).openPopup();

        map.fitBounds(layer.getBounds(), { maxZoom: 13 });
    }
}

function onEachFeature(feature, layer) {
    layer.on({
        mouseover: highlightFeature,
        mouseout: resetHighlight,
        click: zoomToFeature
    });
    layer.on('add', () => {
        if (layer._path) layer._path.style.cursor = 'pointer';
    });
}

// --- CARGA ROBUSTA DEL GEOJSON LOCAL ---
// CAMBIO 3: Apuntamos a tu nuevo archivo "Guerrero.geojson".
const geojsonURL = 'groo.json';

fetch(geojsonURL)
  .then(resp => {
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return resp.json(); // Ahora podemos parsear como JSON directamente
  })
  .then(data => {
    if (!data || !data.features) throw new Error('GeoJSON no tiene la estructura esperada.');
    
    console.log('GeoJSON de municipios cargado. Primer feature.properties =>', data.features[0].properties);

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
    console.error(`Error al cargar o parsear ${geojsonURL}:`, err);
    alert(`No se pudo cargar "${geojsonURL}". Verifica la consola (F12) y asegúrate de usar un servidor local.`);
  });