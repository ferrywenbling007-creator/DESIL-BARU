var map = L.map('map', {
    center: [-0.2238, 100.6319],
    zoom: 13,
    preferCanvas: true
});

// 2. Basemap OpenStreetMap (Default)
var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// 3. Basemap Google Maps via GoogleMutant
var googleRoadmap = L.gridLayer.googleMutant({ type: 'roadmap' });
var googleSatellite = L.gridLayer.googleMutant({ type: 'satellite' });
var googleHybrid = L.gridLayer.googleMutant({ type: 'hybrid' });
var googleTerrain = L.gridLayer.googleMutant({ type: 'terrain' });

// 4. Kelompokkan Semua Basemap ke Layer Switcher
var baseMaps = {
    "OpenStreetMap": osm,
    "Google Streets": googleRoadmap,
    "Google Satellite": googleSatellite,
    "Google Hybrid": googleHybrid,
    "Google Terrain": googleTerrain
};

L.control.layers(baseMaps, null, { position: 'topright' }).addTo(map);

// 5. Kontrol Pencarian Alamat (Geocoder)
L.Control.geocoder({
    position: 'topright',
    defaultMarkGeocode: true,
    placeholder: "Cari lokasi..."
}).addTo(map);

var dataGeoJSONHeatmap = null;
var heatLayerAktif = null;
var layerKDE = null;

// Pembobotan intensitas panas (Desil 1 menghasilkan warna paling merah)
function hitungBobotIntensitas(desil) {
    switch (parseInt(desil)) {
        case 1: return 1.0; // Sangat Miskin -> Paling tinggi
        case 2: return 0.8; // Miskin
        case 3: return 0.5; // Hampir Miskin
        case 4: return 0.3; // Rentan Miskin
        default: return 0.4;
    }
}

// =========================================================================
// 2. MEMUAT FILE GEOJSON DENGAN $.getJSON
// =========================================================================
function muatRasterKDE(urlTiff) {
    if (layerKDE) {
        map.removeLayer(layerKDE);
    }

    fetch(urlTiff)
        .then(response => {
            if (!response.ok) {
                throw new Error("File " + urlTiff + " tidak ditemukan (Status " + response.status + ")");
            }
            return response.arrayBuffer();
        })
        .then(arrayBuffer => {
            parseGeoraster(arrayBuffer).then(georaster => {
                const min = georaster.mins[0];
                const max = georaster.maxs[0];
                const range = max - min;

                // Gradasi warna Heatmap (Biru -> Hijau -> Kuning -> Oranye -> Merah)
                const scale = chroma.scale(['#2563eb', '#16a34a', '#eab308', '#ea580c', '#dc2626']);

                layerKDE = new GeoRasterLayer({
                    georaster: georaster,
                    opacity: 0.75,
                    resolution: 256,
                    pixelValuesToColorFn: function(pixelValues) {
                        const nilai = pixelValues[0];

                        // Piksel bernilai 0 atau NoData dibuat transparan
                        if (nilai <= min || isNaN(nilai) || nilai === georaster.noDataValue) {
                            return null;
                        }

                        const rasio = (nilai - min) / range;
                        return scale(rasio).hex();
                    }
                });

                layerKDE.addTo(map);

                if (layerKDE.getBounds().isValid()) {
                    map.fitBounds(layerKDE.getBounds());
                }
            });
        })
        .catch(error => {
            console.error("Gagal memuat file GeoTIFF KDE:", error);
        });
}

// =========================================================================
// 3. MENGHITUNG STATISTIK TITIK DARI DesilKeseluruhan.geojson UNTUK SIDEBAR
// =========================================================================
function hitungStatistikTitik(kategoriFilter) {
    $.getJSON("./DATA/DesilKeseluruhan.geojson", function(data) {
        var total = 0;
        $.each(data.features, function(i, feature) {
            var p = feature.properties || {};
            var nilaiDesil = String(p.DESIL || p.desil || "");
            var isiRemark  = p.REMARK ? String(p.REMARK).toLowerCase() : "";
            var jmlKK      = parseInt(p.JKK || 1);

            if (kategoriFilter === "all") total++;
            else if (kategoriFilter === "kk_ganda" && (jmlKK >= 2 || isiRemark.includes("satu rumah"))) total++;
            else if (nilaiDesil === kategoriFilter) total++;
        });
        $("#jumlahTitikHeat").text(total);
    });
}

// =========================================================================
// 4. EVENT LISTENER SAAT HALAMAN SIAP
// =========================================================================
$(document).ready(function() {
    // Memuat file Kernel.tif utama
    muatRasterKDE("./DATA/Kernel.tif");
    hitungStatistikTitik("all");

    // Jika dropdown filter diganti (jika kamu punya file .tif per desil, bisa disesuaikan di sini)
    $("#filterHeatmapDesil").on("change", function() {
        var pilihan = $(this).val();
        hitungStatistikTitik(pilihan);
    });

    // Menggunakan slider Radius untuk mengatur Transparansi (Opacity) Layer KDE
    $("#radiusSlider").on("input", function() {
        var val = parseInt($(this).val());
        $("#radiusVal").text(val);
        if (layerKDE) {
            // Mengubah nilai slider (5 - 50) menjadi opacity (0.1 - 1.0)
            var opacityBaru = Math.min(1, Math.max(0.1, val / 50));
            layerKDE.setOpacity(opacityBaru);
        }
    });
});