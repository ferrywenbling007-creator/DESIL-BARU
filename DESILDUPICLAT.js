var map = L.map('map').setView([-0.2238, 100.6319], 13);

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

var layerSpasialAktif = L.layerGroup().addTo(map);
var dataGeoJSONDesil = null;

// Fungsi Penentu Warna Berdasarkan Kategori Desil
function getWarnaDesil(desil) {
    switch (parseInt(desil)) {
        case 1: return "#dc2626"; // Merah (Desil 1 - Sangat Miskin)
        case 2: return "#ea580c"; // Oranye (Desil 2 - Miskin)
        case 3: return "#eab308"; // Kuning (Desil 3 - Hampir Miskin)
        case 4: return "#16a34a"; // Hijau (Desil 4 - Rentan Miskin)
        default: return "#3b82f6";
    }
}


//DIATAS MERUPAKAN CARA MEMBUAT BASEMAP SECARA MULTI BASEMAP

// =========================================================================
// 2. LOGIKA UTAMA: MEMUAT DATA GEOJSON DENGAN $.getJSON
// =========================================================================
function muatDataDesil() {
    // GANTI nama file ini sesuai dengan file GeoJSON milikmu yang sudah berhasil terbaca
    $.getJSON("./DATA/DesilKeseluruhan.geojson", function(data) {
        dataGeoJSONDesil = data;
        hitungRincianDesil(data);
        filterPetaDesil("all");
    });
}

// 4. Menampilkan Data & Menghitung Jumlah Terpilih
function filterPetaDesil(kategoriDesil) {
    if (!dataGeoJSONDesil) return;

    layerSpasialAktif.clearLayers();
    var jumlahTerpilih = 0;

    var layerDesilAktif = L.geoJSON(dataGeoJSONDesil, {
        filter: function(feature) {
            var p = feature.properties || {};
            var nilaiDesil = p.desil || p.DESIL || p.Desil;
            var cocok = (kategoriDesil == "all") || (nilaiDesil == kategoriDesil);
            if (cocok) jumlahTerpilih++;
            return cocok;
        },
        pointToLayer: function(feature, latlng) {
            var p = feature.properties || {};
            var nilaiDesil = p.desil || p.DESIL || p.Desil;
            return L.circleMarker(latlng, {
                radius: 5,
                color: "#ffffff",
                weight: 1,
                fillColor: getWarnaDesil(nilaiDesil),
                fillOpacity: 0.85
            });
        },
        style: function(feature) {
            var p = feature.properties || {};
            var nilaiDesil = p.desil || p.DESIL || p.Desil;
            return {
                color: "#ffffff",
                weight: 1.5,
                fillColor: getWarnaDesil(nilaiDesil),
                fillOpacity: 0.75
            };
        },
        onEachFeature: function(feature, layer) {
            var p = feature.properties || {};
            var nama = p.nama || p.NAMA || p.nama_kk || p.NAMA_KK || p.kelurahan || p.KELURAHAN || "-";
            var kecamatan = p.kecamatan || p.KECAMATAN || "-";
            var desil = p.desil || p.DESIL || p.Desil || "-";

            layer.bindPopup(
                "<table style='width:100%; border-collapse:collapse; font-size:13px;'>" +
                "<tr><th colspan='2' style='text-align:left; padding-bottom:6px; border-bottom:1px solid #ccc;'>Detail Data Desil</th></tr>" +
                "<tr><td style='padding:4px 0;'><b>Nama/Wilayah</b></td><td>: " + nama + "</td></tr>" +
                "<tr><td style='padding:4px 0;'><b>Kecamatan</b></td><td>: " + kecamatan + "</td></tr>" +
                "<tr><td style='padding:4px 0;'><b>Kategori</b></td><td>: <b style='color:" + getWarnaDesil(desil) + ";'>Desil " + desil + "</b></td></tr>" +
                "</table>"
            );
        }
    });

    layerSpasialAktif.addLayer(layerDesilAktif);
    $("#jumlahTerpilih").text(jumlahTerpilih);

    if (layerDesilAktif.getBounds().isValid()) {
        map.fitBounds(layerDesilAktif.getBounds());
    }

    if (!$("#toggleLayerDesil").is(":checked")) {
        map.removeLayer(layerSpasialAktif);
    }
}

function hitungRincianDesil(data) {
    var hitungan = { 1: 0, 2: 0, 3: 0, 4: 0 };
    $.each(data.features, function(i, feature) {
        var p = feature.properties || {};
        var d = parseInt(p.desil || p.DESIL || p.Desil);
        if (hitungan[d] !== undefined) hitungan[d]++;
    });
    $("#count-1").text(hitungan[1]);
    $("#count-2").text(hitungan[2]);
    $("#count-3").text(hitungan[3]);
    $("#count-4").text(hitungan[4]);
}

$(document).ready(function() {
    muatDataDesil();

    $("#filterDesil").on("change", function() {
        filterPetaDesil($(this).val());
    });

    $("#toggleLayerDesil").on("change", function() {
        if ($(this).is(":checked")) {
            map.addLayer(layerSpasialAktif);
        } else {
            map.removeLayer(layerSpasialAktif);
        }
    });
});

// =========================================================================
// 3. FUNGSI FILTER & HITUNG JUMLAH DESIL YANG DIPILIH
// =========================================================================
function filterPetaDesil(kategoriDesil) {
    if (!dataGeoJSONDesil) return;

    layerSpasialAktif.clearLayers(); // Bersihkan layer lama (seperti kodemu)

    var jumlahTerpilih = 0;

    var konversiKoordinat = function(coords) {
        return new L.LatLng(coords[1], coords[0]);
    };

    var layerDesilAktif = L.geoJSON(dataGeoJSONDesil, {
        coordsToLatLng: konversiKoordinat,

        // Menyaring data sesuai pilihan dropdown
        filter: function(feature) {
            var nilaiDesil = feature.properties.desil || feature.properties.DESIL;
            var cocok = (kategoriDesil == "all") || (nilaiDesil == kategoriDesil);
            if (cocok) {
                jumlahTerpilih++;
            }
            return cocok;
        },

        // Gaya jika data berbentuk TITIK (Point)
        pointToLayer: function(feature, latlng) {
            var nilaiDesil = feature.properties.desil || feature.properties.DESIL;
            return L.circleMarker(latlng, {
                radius: 7,
                color: "#ffffff",
                weight: 1.5,
                fillColor: getWarnaDesil(nilaiDesil),
                fillOpacity: 0.9
            });
        },

        // Gaya jika data berbentuk POLIGON / WILAYAH (Polygon)
        style: function(feature) {
            var nilaiDesil = feature.properties.desil || feature.properties.DESIL;
            return {
                color: "#ffffff",
                weight: 1.5,
                fillColor: getWarnaDesil(nilaiDesil),
                fillOpacity: 0.75
            };
        },

        // Pop-up Tabel Informasi (Mengadaptasi format tabel dari kodemu)
        onEachFeature: function(feature, layer) {
            var p = feature.properties;
            var nama = p.nama || p.NAMA || p.nama_kk || p.kelurahan || "-";
            var kecamatan = p.kecamatan || p.KECAMATAN || "-";
            var desil = p.desil || p.DESIL || "-";

            layer.bindPopup(
                "<table style='width:100%; border-collapse:collapse; font-size:13px;'>" +
                "<tr><th colspan='2' style='text-align:left; padding-bottom:6px; border-bottom:1px solid #ccc;'>Informasi Data Desil</th></tr>" +
                "<tr><td style='padding:4px 0;'><b>Nama/Wilayah</b></td><td>: " + nama + "</td></tr>" +
                "<tr><td style='padding:4px 0;'><b>Kecamatan</b></td><td>: " + kecamatan + "</td></tr>" +
                "<tr><td style='padding:4px 0;'><b>Kategori</b></td><td>: <b style='color:" + getWarnaDesil(desil) + ";'>Desil " + desil + "</b></td></tr>" +
                "</table>",
                { maxWidth: 300, minWidth: 220 }
            );
        }
    });

    // Masukkan ke grup layer aktif
    layerSpasialAktif.addLayer(layerDesilAktif);

    // Perbarui angka jumlah data yang diselect pada sidebar
    $("#jumlahTerpilih").text(jumlahTerpilih);

    // Cek status checkbox TOC di sidebar
    if (!$("#toggleLayerDesil").is(":checked")) {
        map.removeLayer(layerSpasialAktif);
    }
}

// =========================================================================
// 4. MENGHITUNG RINCIAN TIAP KATEGORI (DESIL 1 - 4)
// =========================================================================
function hitungRincianDesil(data) {
    var hitungan = { 1: 0, 2: 0, 3: 0, 4: 0 };

    $.each(data.features, function(i, feature) {
        var d = parseInt(feature.properties.desil || feature.properties.DESIL);
        if (hitungan[d] !== undefined) {
            hitungan[d]++;
        }
    });

    $("#count-1").text(hitungan[1]);
    $("#count-2").text(hitungan[2]);
    $("#count-3").text(hitungan[3]);
    $("#count-4").text(hitungan[4]);
}

// =========================================================================
// 5. EVENT LISTENER & INISIALISASI SAAT HALAMAN SIAP
// =========================================================================
$(document).ready(function() {
    // Muat data pertama kali
    muatDataDesil();

    // Saat dropdown filter desil diganti
    $("#filterDesil").on("change", function() {
        var pilihan = $(this).val();
        filterPetaDesil(pilihan);
    });

    // Saat checkbox layer di Table of Contents dicentang/dihapus
    $("#toggleLayerDesil").on("change", function() {
        if ($(this).is(":checked")) {
            map.addLayer(layerSpasialAktif);
        } else {
            map.removeLayer(layerSpasialAktif);
        }
    });
});
