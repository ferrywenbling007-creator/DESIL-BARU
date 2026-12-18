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

var layerSpasialAktif = L.layerGroup().addTo(map);
var layerKondisiHunian = L.layerGroup();
var dataGeoJSONDesil = null;

// Fungsi Penentu Warna Berdasarkan Kategori Desil (Warna Tetap)
function getWarnaDesil(desil) {
    switch (parseInt(desil)) {
        case 1: return "#dc2626"; // Merah (Desil 1 - Sangat Miskin)
        case 2: return "#ea580c"; // Oranye (Desil 2 - Miskin)
        case 3: return "#eab308"; // Kuning (Desil 3 - Hampir Miskin)
        case 4: return "#16a34a"; // Hijau (Desil 4 - Rentan Miskin)
        default: return "#3b82f6";
    }
}

// Helper Pop-up Tabel Informasi (Sesuai Kolom GeoJSON DesilKeseluruhan)
function buatPopupHTML(p) {
    var nama = p.NAMOBJ || p.nama || p.NAMA || "-";
    var noKK = p.NO_KK || "-";
    var kelurahan = p.KELURAHAN || p.kelurahan || "-";
    var alamat = p.ALAMAT || "-";
    var desil = p.DESIL || p.desil || "-";
    var jkk = p.JKK || "1";
    var remark = p.REMARK ? p.REMARK : "-";

    return (
        "<table style='width:100%; border-collapse:collapse; font-size:13px;'>" +
        "<tr><th colspan='2' style='text-align:left; padding-bottom:6px; border-bottom:1px solid #ccc;'>Detail Data Desil</th></tr>" +
        "<tr><td style='padding:4px 0;'><b>Nama KK</b></td><td>: " + nama + "</td></tr>" +
        "<tr><td style='padding:4px 0;'><b>No. KK</b></td><td>: " + noKK + "</td></tr>" +
        "<tr><td style='padding:4px 0;'><b>Kelurahan</b></td><td>: " + kelurahan + "</td></tr>" +
        "<tr><td style='padding:4px 0;'><b>Alamat</b></td><td>: " + alamat + "</td></tr>" +
        "<tr><td style='padding:4px 0;'><b>Jumlah KK</b></td><td>: " + jkk + " KK</td></tr>" +
        "<tr><td style='padding:4px 0;'><b>Desil</b></td><td>: <b style='color:" + getWarnaDesil(desil) + ";'>Desil " + desil + "</b></td></tr>" +
        "<tr><td style='padding:4px 0;'><b>Catatan</b></td><td>: <b>" + remark + "</b></td></tr>" +
        "</table>"
    );
}

// =========================================================================
// 2. LOGIKA UTAMA: MEMUAT DATA GEOJSON DENGAN $.getJSON
// =========================================================================
function muatDataDesil() {
    $.getJSON("./DATA/DesilKeseluruhan.geojson", function(data) {
        dataGeoJSONDesil = data;
        hitungRincianDesil(data);
        filterPetaDesil("all");
        muatLayerKondisiHunian();
    });
}

// =========================================================================
// 3. MENAMPILKAN DATA & MENGHITUNG JUMLAH TERPILIH (DESIL & REMARK KK GANDA)
// =========================================================================
function filterPetaDesil(kategoriDesil) {
    if (!dataGeoJSONDesil) return;

    layerSpasialAktif.clearLayers();
    var jumlahTerpilih = 0;

    var layerDesilAktif = L.geoJSON(dataGeoJSONDesil, {
        filter: function(feature) {
            var p = feature.properties || {};
            var nilaiDesil = String(p.desil || p.DESIL || p.Desil || "");
            var isiRemark  = p.REMARK ? String(p.REMARK).toLowerCase() : "";
            var jmlKK      = parseInt(p.JKK || 1);

            var cocok = false;

            if (kategoriDesil == "all") {
                cocok = true;
            } else if (kategoriDesil.startsWith("desil_")) {
                var targetDesil = kategoriDesil.replace("desil_", "");
                cocok = (nilaiDesil == targetDesil);
            } else if (kategoriDesil == "kk_2") {
                cocok = isiRemark.includes("satu rumah 2 kk") || (jmlKK === 2);
            } else if (kategoriDesil == "kk_3") {
                cocok = isiRemark.includes("satu rumah 3 kk") || (jmlKK === 3);
            } else if (kategoriDesil == "kk_4") {
                cocok = isiRemark.includes("satu rumah 4 kk") || (jmlKK === 4);
            } else if (kategoriDesil == "kk_5") {
                cocok = isiRemark.includes("satu rumah 5 kk") || (jmlKK === 5);
            } else if (kategoriDesil == "rem_luar") {
                cocok = isiRemark.includes("diluar batas");
            } else if (kategoriDesil == "rem_meninggal") {
                cocok = isiRemark.includes("meninggal");
            } else if (kategoriDesil == "rem_mampu"){
                cocok =isiRemark.includes("mampu");
            } else if (kategoriDesil == "rem_pindah") {
                cocok = isiRemark.includes("pindah");
            } else if (kategoriDesil == "rem_belum") {
                cocok = isiRemark.includes("belum ada bangunan");
            } else if (kategoriDesil == "rem_ragu") {
                cocok = isiRemark.includes("ragu");
            } else if (kategoriDesil == "rem_pegawai") {
                cocok = isiRemark.includes("pegawai");
            } else {
                // Fallback jika HTML masih memakai value "1", "2", "3", "4"
                cocok = (nilaiDesil == kategoriDesil);
            }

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
                fillColor: getWarnaDesil(nilaiDesil), // Warna tetap warna Desil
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
            layer.bindPopup(buatPopupHTML(feature.properties || {}));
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

// =========================================================================
// 4. LAYER KHUSUS CHECKBOX "KONDISI HUNIAN" (#toggleLayerRemark)
// =========================================================================
var totalDataHunian = 0;

// 1. Fungsi Memuat & Menghitung Layer Kondisi Hunian (KK Ganda)
function muatLayerKondisiHunian(kategoriDesil = "all") {
    if (!dataGeoJSONDesil) return;

    layerKondisiHunian.clearLayers();
    var jumlahHunian = 0;

    var layerHunian = L.geoJSON(dataGeoJSONDesil, {
        filter: function(feature) {
            var p = feature.properties || {};
            var isiRemark  = (p.REMARK && p.REMARK !== "NULL") ? String(p.REMARK).toLowerCase() : "";
            var jmlKK      = parseInt(p.JKK || p.KK || 1);
            var nilaiDesil = String(p.DESIL || p.desil || "");

            // Cek apakah termasuk KK Ganda (JKK >= 2 atau REMARK mengandung "2 kk", "3 kk", dst.)
            var isKKGanda = (jmlKK >= 2) || isiRemark.includes("2 kk") || isiRemark.includes("3 kk") || isiRemark.includes("4 kk") || isiRemark.includes("5 kk");

            // Cek juga jika dropdown sedang memfilter Desil tertentu (misal desil_1)
            var cocokDesil = true;
            if (kategoriDesil.startsWith("desil_")) {
                cocokDesil = (nilaiDesil === kategoriDesil.replace("desil_", ""));
            }

            var cocok = isKKGanda && cocokDesil;
            if (cocok) jumlahHunian++;
            return cocok;
        },
        pointToLayer: function(feature, latlng) {
            var p = feature.properties || {};
            var nilaiDesil = p.DESIL || p.desil;
            return L.circleMarker(latlng, {
                radius: 6,
                color: "#000000",
                weight: 1.5,
                fillColor: getWarnaDesil(nilaiDesil), // Tetap memakai warna Desil
                fillOpacity: 0.95
            });
        },
        onEachFeature: function(feature, layer) {
            layer.bindPopup(buatPopupHTML(feature.properties || {}));
        }
    });

    layerKondisiHunian.addLayer(layerHunian);
    totalDataHunian = jumlahHunian;

    // Jika checkbox Kondisi Hunian dalam keadaan dicentang, langsung perbarui angka di sidebar
    if ($("#toggleLayerRemark").is(":checked")) {
        $("#jumlahTerpilih").text(totalDataHunian);
    }
}

// 2. Event Listener Lengkap di dalam $(document).ready
$(document).ready(function() {
    muatDataDesil();

    // Saat dropdown filter diganti
    $("#filterDesil").on("change", function() {
        var pilihan = $(this).val();
        filterPetaDesil(pilihan);
        muatLayerKondisiHunian(pilihan); // Ikut memperbarui hitungan Kondisi Hunian
    });

    // Saat checkbox "Sebaran Data Desil" diklik
    $("#toggleLayerDesil").on("change", function() {
        if ($(this).is(":checked")) {
            map.addLayer(layerSpasialAktif);
            if (!$("#toggleLayerRemark").is(":checked")) {
                filterPetaDesil($("#filterDesil").val());
            }
        } else {
            map.removeLayer(layerSpasialAktif);
            // Jika Kondisi Hunian sedang aktif, tampilkan jumlah Kondisi Hunian
            if ($("#toggleLayerRemark").is(":checked")) {
                $("#jumlahTerpilih").text(totalDataHunian);
            } else {
                $("#jumlahTerpilih").text(0);
            }
        }
    });

    // Saat checkbox "Kondisi Hunian" (#toggleLayerRemark) diklik
    $("#toggleLayerRemark").on("change", function() {
        if ($(this).is(":checked")) {
            map.addLayer(layerKondisiHunian);
            // Langsung tampilkan jumlah KK ganda di kotak "Jumlah Terpilih"
            $("#jumlahTerpilih").text(totalDataHunian);
        } else {
            map.removeLayer(layerKondisiHunian);
            // Kembalikan hitungan ke layer Sebaran Desil jika masih aktif
            if ($("#toggleLayerDesil").is(":checked")) {
                filterPetaDesil($("#filterDesil").val());
            } else {
                $("#jumlahTerpilih").text(0);
            }
        }
    });
});
// =========================================================================
// 5. HITUNG RINCIAN DESIL 1 - 4 DI SIDEBAR
// =========================================================================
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

// =========================================================================
// 6. EVENT LISTENER SAAT HALAMAN SIAP
// =========================================================================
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

    $("#toggleLayerRemark").on("change", function() {
        if ($(this).is(":checked")) {
            map.addLayer(layerKondisiHunian);
            if (!$("#toggleLayerDesil").is(":checked") && layerKondisiHunian.getLayers().length > 0) {
                var totalHunian = layerKondisiHunian.getLayers()[0].getLayers().length;
                $("#jumlahTerpilih").text(totalHunian);
            }
        } else {
            map.removeLayer(layerKondisiHunian);
            filterPetaDesil($("#filterDesil").val());
        }
    });
});