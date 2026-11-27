
// ============================================================
// KONFIGURASI
// ============================================================
const CORRECT_PASSWORD = '000000';
const LOADING_DURATION_MS = 3000;
 
// ============================================================
// REFERENSI ELEMEN
// ============================================================
const loadingScreen = document.getElementById('loading-screen');
const passwordPage  = document.getElementById('password-page');
const mainPage      = document.getElementById('main-page');
 
const passwordForm  = document.getElementById('password-form');
const passwordCard  = document.getElementById('password-card');
const passwordError = document.getElementById('password-error');
 
// ============================================================
// UTIL: pindah antar sesi (SPA manual via display none)
// ============================================================
const sceneTransitionEl = document.getElementById('scene-transition');
 
function showSection(section) {
  section.classList.remove('hidden-section');
  section.classList.add('scene-reveal');
}
 
function hideSection(section) {
  section.classList.add('hidden-section');
  section.classList.remove('scene-reveal', 'fade-in');
}
 
// ============================================================
// FLOWER CURTAIN TRANSITION (JATUH & BERPUTAR KELUAR)
// ============================================================
const FLOWER_TRANSITION_CONFIG = {
fallDurationMs: 1100,
holdDurationMs: 150,
scatterDurationMs: 900,
scatterStaggerMaxMs: 150 // Rentang jeda antar bunga saat terbang
};


const FLOWER_TYPES = [
  { name: "peony", src: "assets/flowers/peony.png", weight: 30, minSize: 90, maxSize: 140 },
  { name: "sakura", src: "assets/flowers/sakura.png", weight: 20, minSize: 70, maxSize: 110 },
  { name: "daisy", src: "assets/flowers/daisy.png", weight: 20, minSize: 60, maxSize: 100 }
];

// Fallback visual SVG bunga pastel
const RAW_FLOWER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFF0ED"/><stop offset="55%" stop-color="#D6A6A0"/><stop offset="100%" stop-color="#C9A66B"/></radialGradient></defs><g fill="url(#g)"><path d="M50 12 C58 2, 76 8, 75 24 C74 38, 58 45, 50 50 C42 45, 26 38, 25 24 C24 8, 42 2, 50 12 Z"/><path d="M50 88 C58 98, 76 92, 75 76 C74 62, 58 55, 50 50 C42 55, 26 62, 25 76 C24 92, 42 98, 50 88 Z"/><path d="M12 50 C2 42, 8 24, 24 25 C38 26, 45 42, 50 50 C45 58, 38 74, 24 75 C8 76, 2 58, 12 50 Z"/><path d="M88 50 C98 42, 92 24, 76 25 C62 26, 55 42, 50 50 C55 58, 62 74, 76 75 C92 76, 98 58, 88 50 Z"/></g><circle cx="50" cy="50" r="13" fill="#C9A66B" stroke="#D6A6A0" stroke-width="1.5"/></svg>`;
const DEFAULT_FLOWER_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(RAW_FLOWER_SVG);

function preloadFlowerAssets() {
  FLOWER_TYPES.forEach(flower => {
    const img = new Image();
    img.src = flower.src;
  });
}
// Eksekusi preload saat browser idle (menghindari lag awal)
if ('requestIdleCallback' in window) {
  requestIdleCallback(preloadFlowerAssets);
} else {
  setTimeout(preloadFlowerAssets, 1000);
}

// Fungsi Weighted Random Selection O(n)
function getWeightedRandomFlower() {
  const totalWeight = FLOWER_TYPES.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  
  for (const flower of FLOWER_TYPES) {
    if (random < flower.weight) return flower;
    random -= flower.weight;
  }
  return FLOWER_TYPES[0]; // Fallback aman
}


function getCinematicFlowerSize() {
 const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
  const baseScale = vw > 768 ? 1.3 : 1.1; // Skala lebih besar di desktop

  const rand = Math.random();
  // 45% Sangat Besar (Menutup area luas)
  if (rand < 0.45) return (280 + Math.random() * 120) * baseScale; 
  // 35% Besar (Tumpukan menengah)
  if (rand < 0.80) return (180 + Math.random() * 100) * baseScale; 
  // 20% Sedang (Penutup celah kecil, tidak ada yang terlalu kecil)
  return (130 + Math.random() * 50) * baseScale;                // 100px - 140px
}

// ============================================================
// ANTRIAN TRANSISI & LOGIKA ANIMASI
// ============================================================
let isFlowerTransitioning = false;
let flowerTransitionQueue = [];
let flowerCycleTimers = [];

function flowerTransition(callback) {
  if (isFlowerTransitioning) {
    flowerTransitionQueue.push(callback);
    return;
  }
  runFlowerCycle(callback);
}

function runFlowerCycle(callback) {
  isFlowerTransitioning = true;
  flowerCycleTimers.forEach(id => clearTimeout(id));
  flowerCycleTimers = [];

  const overlay = document.getElementById('flower-transition-overlay');
  const stage = document.getElementById('flower-transition-stage');

  if (!overlay || !stage) {
    if (callback) callback();
    isFlowerTransitioning = false;
    advanceFlowerQueue();
    return;
  }

  stage.innerHTML = '';
  // Pastikan class sisa scatter dihapus sebelum mulai
  overlay.classList.remove('is-scattering-now');
  overlay.classList.add('active');

  const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
  const vh = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);
  const centerX = vw / 2;
  const centerY = vh / 2;
  const maxRadius = Math.sqrt(centerX * centerX + centerY * centerY) || 1;

  // KALKULASI GRID DINAMIS (Memastikan Coverage 100%)
  // Target: ~24 bunga di mobile, ~45 di desktop
  const targetCount = vw > 768 ? 45 : 24;
  const aspect = vw / vh;
  
  // Hitung jumlah baris dan kolom mendekati target
  let rows = Math.round(Math.sqrt(targetCount / aspect));
  let cols = Math.round(targetCount / rows);

  // Tambah ekstra grid di luar layar (-1 dan +1) agar pinggiran tidak bocor
  rows += 1;
  cols += 1;

  const cellW = vw / (cols - 1);
  const cellH = vh / (rows - 1);

  const flowers = [];
  const fragment = document.createDocumentFragment();

  // Generate bunga berdasarkan Grid Area
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const flowerData = getWeightedRandomFlower();
      const img = document.createElement('img');
      img.className = 'flower-curtain';
      img.alt = flowerData.name;

      const size = getCinematicFlowerSize();
      const halfSize = size / 2;
      const finalRotation = (Math.random() - 0.5) * 60; 
      
      // 1. POSISI END: Titik dasar grid + Random Offset
      // Offset besar (hingga 1.5x ukuran grid) menipu mata agar tidak terlihat seperti catur
      const baseX = (c * cellW) - (cellW / 2);
      const baseY = (r * cellH) - (cellH / 2);
      
      const endX = baseX + ((Math.random() - 0.5) * (cellW * 1.5));
      const endY = baseY + ((Math.random() - 0.5) * (cellH * 1.5));

      // 2. POSISI START (Jatuh dari atas layar)
      const startX = endX + ((Math.random() - 0.5) * 150);
      const startY = -size - (Math.random() * 400) - 100;

      // 3. POSISI SCATTER (Meledak keluar radial dari tengah)
      const dx = endX - centerX;
      const dy = endY - centerY;
      const scatterAngle = Math.atan2(dy, dx);
      const radius = Math.sqrt(dx * dx + dy * dy);
      
      const scatterDist = Math.max(vw, vh) + size + 150; 
      const scatterX = centerX + Math.cos(scatterAngle) * scatterDist;
      const scatterY = centerY + Math.sin(scatterAngle) * scatterDist;
      
      const scatterRot = -(180 + Math.random() * 360);

      // 4. STAGGER DELAY 
      const fallDelay = (Math.random() * 0.4).toFixed(3); 
      const scatterDelay = ((radius / maxRadius) * FLOWER_TRANSITION_CONFIG.scatterStaggerMaxMs / 1000).toFixed(3);

      // Terapkan Styling via CSS Variables
      img.style.width = `${size}px`;
      img.style.height = `${size}px`;
      img.style.marginLeft = `-${halfSize}px`;
      img.style.marginTop = `-${halfSize}px`;

      img.style.setProperty('--start-x', `${startX}px`);
      img.style.setProperty('--start-y', `${startY}px`);
      img.style.setProperty('--end-x', `${endX}px`);
      img.style.setProperty('--end-y', `${endY}px`);
      img.style.setProperty('--scatter-x', `${scatterX}px`);
      img.style.setProperty('--scatter-y', `${scatterY}px`);
      img.style.setProperty('--end-rot', `${finalRotation}deg`);
      img.style.setProperty('--rot', `${scatterRot}deg`);
      
      img.style.setProperty('--fall-delay', `${fallDelay}s`);
      img.style.setProperty('--scatter-delay', `${scatterDelay}s`);
      
      img.style.setProperty('--fall-dur', `${FLOWER_TRANSITION_CONFIG.fallDurationMs / 1000}s`);
      img.style.setProperty('--scatter-dur', `${FLOWER_TRANSITION_CONFIG.scatterDurationMs / 1000}s`);

      img.onerror = function() {
        this.onerror = null;
        this.src = DEFAULT_FLOWER_SVG;
      };
      img.src = flowerData.src;

      fragment.appendChild(img);
      flowers.push(img);
    }
  }

stage.appendChild(fragment);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      flowers.forEach(f => f.classList.add('is-falling'));
    });
  });

  const totalFallTimeMs = FLOWER_TRANSITION_CONFIG.fallDurationMs + 400; 

  const revealTimer = setTimeout(() => {
    try {
      if (callback) callback(); 
    } catch (error) {
      console.error("Error pada eksekusi callback:", error);
    }

    // KUNCI PERBAIKAN UX:
    // Tambahkan class ini agar CSS langsung mematikan blur secara instan
    overlay.classList.add('is-scattering-now');

    flowers.forEach(f => {
      f.classList.remove('is-falling');
      f.classList.add('is-scattering');
    });

    const totalScatterTimeMs = FLOWER_TRANSITION_CONFIG.scatterDurationMs + FLOWER_TRANSITION_CONFIG.scatterStaggerMaxMs;

    const cleanupTimer = setTimeout(() => {
      overlay.classList.remove('active', 'is-scattering-now');
      stage.innerHTML = '';
      isFlowerTransitioning = false;
      advanceFlowerQueue();
    }, totalScatterTimeMs); 
    
    flowerCycleTimers.push(cleanupTimer);

  }, totalFallTimeMs + FLOWER_TRANSITION_CONFIG.holdDurationMs);
  
  flowerCycleTimers.push(revealTimer);
}

function advanceFlowerQueue() {
  if (flowerTransitionQueue.length === 0) return;
  const nextCallback = flowerTransitionQueue.shift();
  runFlowerCycle(nextCallback);
}

function sceneTransition(callback) {
  flowerTransition(callback);
}

function lightTransition(callback, durationMs = 550) {
  const blackout = document.getElementById('scene-transition');
  blackout.classList.add('fade-in-black');
  
  setTimeout(() => {
    // Jalankan pergantian halaman saat layar gelap total
    if (callback) callback();
    
    // Jeda sejenak agar DOM render selesai, lalu fade-out
    setTimeout(() => {
      blackout.classList.remove('fade-in-black');
    }, 50);
  }, durationMs);
}

// ============================================================
// 1. LOADING SCREEN -> PASSWORD PAGE
// ============================================================
window.addEventListener('load', () => {
  setTimeout(() => {
    lightTransition(() => {
      hideSection(loadingScreen);
      showSection(passwordPage);
      const firstPin = document.querySelector('.pin-input');
      if (firstPin) firstPin.focus();
    });
  }, LOADING_DURATION_MS);
});

// ============================================================
// 2. VALIDASI PASSWORD -> MAIN PAGE
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  const pinDots = document.querySelectorAll('.pin-dot');
  const numpadBtns = document.querySelectorAll('.numpad-btn[data-val]');
  const backspaceBtn = document.getElementById('btn-backspace');
  const passwordFormEl = document.getElementById('password-form');
  
  let currentPin = '';
  const MAX_PIN_LENGTH = 6;

  // Update visual indikator lingkaran
  function updatePinDisplay() {
    pinDots.forEach((dot, index) => {
      if (index < currentPin.length) {
        dot.classList.add('filled');
      } else {
        dot.classList.remove('filled');
      }
    });
  }

  // Logika saat tombol angka ditekan
  numpadBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (currentPin.length < MAX_PIN_LENGTH) {
        currentPin += btn.getAttribute('data-val');
        updatePinDisplay();
        
        // Auto-submit saat mencapai batas maksimal
        if (currentPin.length === MAX_PIN_LENGTH) {
          validatePin();
        }
      }
    });
  });

  // Logika saat tombol backspace ditekan
  backspaceBtn.addEventListener('click', () => {
    if (currentPin.length > 0) {
      currentPin = currentPin.slice(0, -1);
      updatePinDisplay();
    }
  });

  // Logika saat form disubmit (tombol "Buka Kado")
  if (passwordFormEl) {
    passwordFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      validatePin();
    });
  }

  // Fungsi Validasi Utama
  function validatePin() {
    setTimeout(() => {
      if (currentPin === CORRECT_PASSWORD) {
        sceneTransition(() => {
          hideSection(passwordPage);
          showSection(document.getElementById('section-intro'));
          startTypingStory(); // Panggil Typing Story
        });
      } else {
        triggerPasswordError();
      }
    }, 150);
  }

  // Modifikasi fungsi error agar mengosongkan state currentPin
  window.triggerPasswordError = function() {
    passwordError.classList.add('show');

    passwordCard.classList.remove('shake', 'shake-error');
    void passwordCard.offsetWidth;
    passwordCard.classList.add('shake', 'shake-error');

    setTimeout(() => {
      passwordCard.classList.remove('shake');
    }, 420);
    setTimeout(() => {
      passwordCard.classList.remove('shake-error');
    }, 1400);

    // Reset state & UI
    currentPin = '';
    updatePinDisplay();
  };
});

function triggerPasswordError() {
  passwordError.classList.add('show');

  // Remove both classes to allow re-trigger on repeated wrong attempts
  passwordCard.classList.remove('shake', 'shake-error');

  // force reflow supaya animasi shake bisa di-retrigger
  void passwordCard.offsetWidth;

  passwordCard.classList.add('shake', 'shake-error');

  // Strip shake class after animation (400ms) so it can re-trigger next time
  // Leave shake-error a bit longer so the glow ring is visible with the error text
  setTimeout(() => {
    passwordCard.classList.remove('shake');
  }, 420);
  setTimeout(() => {
    passwordCard.classList.remove('shake-error');
  }, 1400);

  passwordInput.value = '';
  passwordInput.focus();
}

// ============================================================
// 3. MAIN MENU — ikon Kalender, Galeri, Pesan
// (listener dipasang di bagian bawah bersama logika galeri)
// ============================================================

// ============================================================
// 4. SECTION CAKE — KUE, LILIN (TEKAN & TAHAN), WISHES
// ============================================================

const HOLD_DURATION_MS   = 2500; // lama tekan-tahan sampai lilin padam
const IGNITE_DELAY_MS    = 700;  // jeda sebelum lilin otomatis menyala
const RING_CIRCUMFERENCE = 169.6; // 2 * PI * r(27), harus sinkron dengan style.css

const WISHES = [
  "Semoga Isma Saskinaa selalu diberikan kemudahann, kelancaran, dan kebahagiaan.",
  "Semoga Isma Saskinaa sukses dunia dan akhiratt.",
  "Semoga Isma Saskinaa jadi ibu BCA PRIORITASS sama APIP DONNGG",
  "Semoga Isma Saskinaa diberikan umur berkahh dan semua doa doa kamu dikabulkan."
];
const cakeSection      = document.getElementById('section-cake');
const cakeDimOverlay   = document.getElementById('cake-dim-overlay');
const cakeImg          = document.getElementById('cake-img');
const cakeFallback     = document.getElementById('cake-fallback');
const holdTarget       = document.getElementById('hold-target');
const candleFlame      = document.getElementById('candle-flame');
const candleStick      = document.getElementById('candle-stick');
const matchStick       = document.getElementById('match-stick');
const holdRingProgress = document.getElementById('hold-ring-progress');
const holdHint         = document.getElementById('hold-hint');
const holdFailPopup    = document.getElementById('hold-fail-popup');
const holdFailText     = document.getElementById('hold-fail-text');
const petalsLayer      = document.getElementById('petals-layer');
const backToMenuBtn    = document.getElementById('back-to-menu-btn');

// Variasi pesan saat hold dilepas kepagian / lepas-lepas — dipilih acak tiap kali
const HOLD_FAIL_MESSAGES = [
  'Yah, nafasnya kurang panjang 😢',
  'Belum padam, ayo coba lagi 😮\u200d💨',
  'Dikit lagi tuh, tahan terus ya 🕯️',
  'Hampir! Jangan keburu dilepas 😅',
  'Wah keburu lepas, ulangi yuk 🎂',
];

// Cegah menu konteks (long-press) muncul di atas panggung kue pada browser
// yang masih memunculkannya walau pointer-events gambar sudah dimatikan.
holdTarget.addEventListener('contextmenu', (e) => e.preventDefault());

// Section blown & wish terpisah
const blownSection     = document.getElementById('section-blown');
const wishSection      = document.getElementById('section-wish');
const wishesContainer  = document.getElementById('wishes-container');
const wishPopup        = document.getElementById('wish-popup');
const wishBackBtn      = document.getElementById('wish-back-btn');

// Referensi timer/RAF/state — semua wajib direset lewat resetCakeSection()
let igniteTimer      = null;
let holdWarningTimer = null;
let holdFailTimer    = null;
let blownTextTimer   = null;
let extinguishTimer  = null; // setTimeout 500ms (padam -> blackout -> section-blown) di holdSuccess() — sebelumnya tidak disimpan di variabel apa pun, jadi tidak bisa dibatalkan resetCakeSection() kalau user re-entry ke section cake sebelum timer ini sempat jalan
let holdRAF          = null;
let holdStartTime    = null;
let candleIsLit          = false;
let candleIsExtinguished = false;
let wishAlreadyPicked    = false;

// Fallback: kalau kue.png gagal dimuat, tampilkan versi CSS/emoji
// supaya section ini gak pernah keliatan "rusak" ke penerima.
cakeImg.addEventListener('error', () => {
  cakeImg.classList.add('hidden-section');
  cakeFallback.classList.remove('hidden-section');
});

// ---- Ignite otomatis (menggantikan tombol "Nyalakan Lilin") ----
// Urutan barunya: batang lilin muncul & diam dulu di kue -> korek muncul & "menyentuh" sumbu -> api menyala.
function startIgniteSequence() {
  igniteTimer = setTimeout(showCandleStick, IGNITE_DELAY_MS);
}

function showCandleStick() {
  if (candleStick) candleStick.classList.add('visible');

  // Kasih jeda supaya lilin kelihatan sudah "ada" dulu sebelum koreknya muncul,
  // biar kesannya korek datang buat menyalakan lilin — bukan memunculkannya.
  igniteTimer = setTimeout(startMatchStrike, 500);
}

function startMatchStrike() {
  if (matchStick) {
    matchStick.classList.remove('striking');
    void matchStick.offsetWidth; // reflow supaya animasi bisa retrigger
    matchStick.classList.add('striking');
  }

  // Api menyala tepat saat korek "menyentuh" sumbu (~55% dari animasi 650ms)
  igniteTimer = setTimeout(igniteCandle, 358);
}

function igniteCandle() {
  cakeSection.classList.add('lit');
  candleFlame.classList.add('visible');
  candleIsLit = true;

  holdHint.textContent = '👆 Tekan & tahan lilinnya sampai padam';
  holdHint.classList.remove('warning');
  holdHint.classList.remove('hidden-section');
}

// ---- Tekan & tahan untuk memadamkan lilin ----
function setRingProgress(fraction) {
  holdRingProgress.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - fraction);
}

// Spawns percikan api kecil dari posisi lilin, intensitas makin tinggi sesuai progress
let sparkInterval = null;

function startSparkEffect() {
  if (sparkInterval) return;
  // Spawn secara berkala; makin sering saat progress naik
  sparkInterval = setInterval(() => {
    if (!candleIsLit || candleIsExtinguished) return;
    spawnFireSparks(2);
  }, 90);
}

function stopSparkEffect() {
  clearInterval(sparkInterval);
  sparkInterval = null;
}

function spawnFireSparks(count) {
  const candleWrap = document.querySelector('.candle-wrap');
  for (let i = 0; i < count; i++) {
    const spark = document.createElement('span');
    spark.className = 'fire-spark';

    // Warna api: kuning, oranye, atau merah-oranye
    const colors = ['#FFE566', '#F3A93E', '#FF6B2B', '#FFD700'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = 3 + Math.random() * 5;

    // Arah tiupan: dominan ke kanan-atas, sedikit acak
    const tx = 15 + Math.random() * 35;            // ke kanan
    const ty = -(10 + Math.random() * 30);          // ke atas

    const dur = (0.35 + Math.random() * 0.35).toFixed(2);

    spark.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      top: 50%;
      left: 50%;
      margin-top: -${size / 2}px;
      margin-left: -${size / 2}px;
      --tx: ${tx}px;
      --ty: ${ty}px;
      --dur: ${dur}s;
      box-shadow: 0 0 4px 1px ${color}88;
    `;

    candleWrap.appendChild(spark);
    // Hapus setelah animasi selesai
    spark.addEventListener('animationend', () => spark.remove());
  }
}

function spawnSmokePuffs() {
  const candleWrap = document.querySelector('.candle-wrap');
  for (let i = 0; i < 4; i++) {
    const smoke = document.createElement('span');
    smoke.className = 'smoke-puff';
    const size = 8 + Math.random() * 10;
    const dx = (Math.random() * 20 - 10).toFixed(1);
    const dur = (0.9 + Math.random() * 0.6).toFixed(2);
    const delay = (i * 0.1).toFixed(2);

    smoke.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      bottom: 60%;
      --dx: ${dx}px;
      --dur: ${dur}s;
      animation-delay: ${delay}s;
    `;
    candleWrap.appendChild(smoke);
    smoke.addEventListener('animationend', () => smoke.remove());
  }
}

function startHold() {
  if (!candleIsLit || candleIsExtinguished) return;

  clearTimeout(holdWarningTimer);
  holdHint.classList.remove('warning');
  holdHint.textContent = 'Terus... tahan...';

  // Mulai efek tiupan pada api
  candleFlame.classList.remove('blowing');
  void candleFlame.offsetWidth; // reflow
  candleFlame.classList.add('blowing');
  startSparkEffect();

  holdStartTime = performance.now();
  holdRAF = requestAnimationFrame(updateHold);
}

function updateHold(now) {
  const progress = Math.min((now - holdStartTime) / HOLD_DURATION_MS, 1);
  setRingProgress(progress);

  holdTarget.style.setProperty('--hold-progress', progress.toFixed(3));

  // Kue membesar perlahan: dari skala 1 → 1.15 seiring progress
  const scale = 1 + progress * 0.15;
  holdTarget.style.setProperty('--cake-scale', scale.toFixed(4));

  // Layar makin gelap: opacity 0 → 0.72 (tidak sampai hitam penuh, itu saat padam)
  const dim = progress * 0.72;
  cakeSection.style.setProperty('--dim-opacity', dim.toFixed(4));

  // Spawn lebih banyak percikan saat progress > 60%
  if (progress > 0.6 && Math.random() < 0.4) {
    spawnFireSparks(1);
  }

  if (progress >= 1) {
    holdSuccess();
  } else {
    holdRAF = requestAnimationFrame(updateHold);
  }
}

// Dipanggil saat tekanan dilepas (pointerup/leave/cancel), baik sebelum
// maupun sesudah selesai. Kalau dilepas kepagian, tampilkan pesan gagal.
function cancelHold() {
  if (holdStartTime === null || candleIsExtinguished) return;

  const elapsed = performance.now() - holdStartTime;
  cancelAnimationFrame(holdRAF);
  holdRAF = null;
  holdStartTime = null;
  setRingProgress(0);

  holdTarget.style.setProperty('--hold-progress', '0');

  // Reset skala kue dan overlay dim
  holdTarget.style.setProperty('--cake-scale', '1');
  cakeSection.style.setProperty('--dim-opacity', '0');

  // Hentikan efek tiupan, kembalikan api ke animasi flicker
  stopSparkEffect();
  candleFlame.classList.remove('blowing', 'extinguishing');
  void candleFlame.offsetWidth;
  if (!candleIsExtinguished) {
    candleFlame.classList.add('visible');
  }

  // Kembalikan teks hint ke instruksi normal (sempat diganti "Terus... tahan..."
  // saat startHold() dipicu) — status gagal/berhasil ditampilkan lewat popup terpisah
  holdHint.textContent = '👆 Tekan & tahan lilinnya sampai padam';

  if (elapsed < HOLD_DURATION_MS) {
    showHoldFailPopup();
  }
}

// Popup terpisah untuk hold yang kurang sempurna — tidak menimpa hold-hint,
// teksnya dipilih acak tiap kali, dan hilang otomatis setelah ~2.2 detik.
function showHoldFailPopup() {
  const msg = HOLD_FAIL_MESSAGES[Math.floor(Math.random() * HOLD_FAIL_MESSAGES.length)];
  holdFailText.textContent = msg;
  holdFailPopup.classList.add('show');

  clearTimeout(holdFailTimer);
  holdFailTimer = setTimeout(() => {
    holdFailPopup.classList.remove('show');
  }, 2200);
}

function holdSuccess() {
  candleIsExtinguished = true;
  holdStartTime = null;
  cancelAnimationFrame(holdRAF);
  holdRAF = null;
  stopSparkEffect();

  candleFlame.classList.remove('blowing');
  candleFlame.classList.add('extinguishing');
  spawnSmokePuffs();

  extinguishTimer = setTimeout(() => {
    candleFlame.classList.remove('visible', 'extinguishing');
    holdTarget.style.setProperty('--cake-scale', '1');

    if (stopCakeAmbient) { stopCakeAmbient(); stopCakeAmbient = null; }

    // FADE TO BLACK MURNI (Tanpa transisi bunga)
    const blackout = document.getElementById('scene-transition');
    blackout.classList.add('fade-in-black'); 
    
    setTimeout(() => {
      cakeSection.style.setProperty('--dim-opacity', '0');
      hideSection(cakeSection);
      
      // Ubah teks Blown agar lebih emosional
      const blownText = document.getElementById('blown-text-screen');
      if(blownText) blownText.innerHTML = "Apinya padam...<br><span class='text-xl sm:text-2xl text-rose/80 mt-4 block'>Semoga semua harapanmu ikut terbang malam ini ✨</span>";
      
      showSection(blownSection);
      blackout.classList.remove('fade-in-black'); 
    }, 600); 

  }, 500);

blownTextTimer = setTimeout(() => {
  lightTransition(() => {
    hideSection(blownSection);
    renderWishes();
    showSection(wishSection);
    wishSection.scrollTop = 0;
  });
}, 4800);
}

// Pointer Events menyatukan mouse & touch dalam satu API
holdTarget.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startHold();
});
holdTarget.addEventListener('pointerup', cancelHold);
holdTarget.addEventListener('pointerleave', cancelHold);
holdTarget.addEventListener('pointercancel', cancelHold);

// ---- Wishes: SATU PERMOHONAN SAJA — tag label vintage ----
function makePetalFlower() {
  // Buat elemen bunga cherry blossom CSS murni
  const wrap = document.createElement('div');
  wrap.className = 'wish-tag-flower';
  wrap.setAttribute('aria-hidden', 'true');

  // 5 kelopak
  for (let p = 0; p < 5; p++) {
    const petal = document.createElement('span');
    petal.className = 'wish-tag-petal';
    wrap.appendChild(petal);
  }
  // Pusat bunga
  const center = document.createElement('span');
  center.className = 'wish-tag-center';
  wrap.appendChild(center);
  // 2 daun
  for (let l = 0; l < 2; l++) {
    const leaf = document.createElement('span');
    leaf.className = 'wish-tag-leaf';
    wrap.appendChild(leaf);
  }
  return wrap;
}


// ============================================================
// WISH SECTION: PREMIUM HANGING TAGS LOGIC
// ============================================================

function renderWishes() {
  const container = document.getElementById('wishes-container');
  const header = document.getElementById('wish-header');
  if (!container) return;
  
  container.innerHTML = '';
  wishAlreadyPicked = false;
  if (header) header.style.opacity = '1';

  // Sembunyikan popup jika sebelumnya terbuka
  const popup = document.getElementById('wish-popup');
  const popupBackdrop = document.getElementById('wish-popup-backdrop');
  const popupCard = document.getElementById('wish-popup-card');
  if (popup) popup.classList.add('hidden-section');
  if (popupBackdrop) popupBackdrop.classList.add('opacity-0');
  if (popupCard) {
    popupCard.classList.remove('opacity-100', 'scale-100', 'translate-y-0');
    popupCard.classList.add('opacity-0', 'scale-95', 'translate-y-4');
  }

  WISHES.forEach((label, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'wish-tag-wrapper is-idle';
    
    // Stagger animasi ayunan agar terlihat natural (tidak bergerak bersamaan)
    wrapper.style.animationDelay = `${index * -0.8}s`;
    
    // Offset vertikal agar tinggi tali bervariasi secara elegan
    wrapper.style.marginTop = index % 2 === 0 ? '0px' : '12px';

    wrapper.innerHTML = `
      <div class="wish-string"></div>
      <div class="wish-tag">
        <div class="wish-tag-hole"></div>
        <span class="wish-tag-text">${label}</span>
      </div>
      <div class="wish-star-entity">✦</div>
    `;

    wrapper.addEventListener('click', () => handleWishClick(wrapper, container));
    container.appendChild(wrapper);
  });

  // Efek ambient malam (Jika kamu pakai efek kunang-kunang/bunga)
  if (stopWishAmbient) stopWishAmbient();
  stopWishAmbient = startAmbientPetals(wishSection, 3);
}

function handleWishClick(selectedWrapper, container) {
  if (wishAlreadyPicked) return;
  wishAlreadyPicked = true;

  // 1. Pudarkan teks header perlahan
  const header = document.getElementById('wish-header');
  if (header) header.style.opacity = '0';

  // ==============================================================
  // FIX: ABSOLUTE CLONING (Mencegah Clipping & Posisi Tergantung Row)
  // ==============================================================
  const rect = selectedWrapper.getBoundingClientRect();
  const flyingClone = selectedWrapper.cloneNode(true);

  // Set clone menjadi fixed relative ke viewport browser (bebas overflow)
  flyingClone.style.position = 'fixed';
  flyingClone.style.left = `${rect.left}px`;
  flyingClone.style.top = `${rect.top}px`;
  flyingClone.style.width = `${rect.width}px`;
  flyingClone.style.height = `${rect.height}px`;
  flyingClone.style.margin = '0'; // Buang offset margin staggered bawaan
  flyingClone.style.zIndex = '9999'; // Pastikan di atas segalanya
  flyingClone.style.pointerEvents = 'none';

  flyingClone.classList.remove('is-idle');
  document.body.appendChild(flyingClone); // Lempar ke root body

  // 2. Pudarkan SEMUA tag asli di dalam container (termasuk yang di-klik)
  const allWrappers = container.querySelectorAll('.wish-tag-wrapper');
  allWrappers.forEach((wrapper) => {
    wrapper.classList.remove('is-idle');
    wrapper.classList.add('is-fading');
  });

  // 3. Trigger animasi pada clone dengan jeda rendering
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      flyingClone.classList.add('is-selected');
    });
  });

  // 4. Tampilkan Popup SETELAH animasi bintang selesai total
  // Animasi total = 4.2s. Kita trigger di 4.5s (menambahkan jeda napas 300ms)
  setTimeout(() => {
    const popup = document.getElementById('wish-popup');
    const popupBackdrop = document.getElementById('wish-popup-backdrop');
    const popupCard = document.getElementById('wish-popup-card');

    if (popup) popup.classList.remove('hidden-section');
    requestAnimationFrame(() => {
      if (popupBackdrop) popupBackdrop.classList.remove('opacity-0');
      if (popupCard) {
        popupCard.classList.remove('opacity-0', 'scale-95', 'translate-y-4');
        popupCard.classList.add('opacity-100', 'scale-100', 'translate-y-0');
      }
    });
  }, 4500); 

  // 5. Transisi ke Galeri (Sesuai kesepakatan flower curtain hanya di sini)
  setTimeout(() => {
    flyingClone.remove(); // Bersihkan DOM

    sceneTransition(() => {
  if (stopWishAmbient) { stopWishAmbient(); stopWishAmbient = null; }
  hideSection(wishSection);
  
  const popup = document.getElementById('wish-popup');
  if (popup) popup.classList.add('hidden-section');

  // TRIGGER SCRAPBOOK
  buildScrapbook(); 
  showSection(document.getElementById('section-scrapbook'));
});
  }, 9500); // 4.5s animasi + 5s durasi membaca popup
}

// Sparkle Effect Generator
function spawnWishSparkles(targetCard, container) {
  const rect = targetCard.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();

  // Hitung pusat kartu terhadap container
  const centerX = rect.left + rect.width / 2 - containerRect.left;
  const centerY = rect.top + rect.height / 2 - containerRect.top;

  for (let i = 0; i < 20; i++) {
    const particle = document.createElement('div');
    particle.className = 'wish-sparkle-particle';

    const size = 4 + Math.random() * 6;
    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * 80;

    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;

    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    particle.style.left = `${centerX}px`;
    particle.style.top = `${centerY}px`;
    particle.style.setProperty('--dx', `${dx}px`);
    particle.style.setProperty('--dy', `${dy}px`);
    particle.style.animationDelay = `${Math.random() * 0.2}s`;

    container.appendChild(particle);

    setTimeout(() => particle.remove(), 1400);
  }
}

// Kelopak bunga berjatuhan — dirender ke dalam section wish
function spawnPetals(count) {
  // Buat layer petal sementara di dalam wish section
  let layer = wishSection.querySelector('.petals-layer-wish');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'petals-layer petals-layer-wish';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden;';
    wishSection.appendChild(layer);
  }
  layer.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const petal = document.createElement('span');
    petal.className = 'petal-fall';
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.setProperty('--drift', `${(Math.random() * 80 - 40).toFixed(0)}px`);
    petal.style.animationDuration = `${(3 + Math.random() * 2.5).toFixed(2)}s`;
    petal.style.animationDelay = `${(Math.random() * 1.2).toFixed(2)}s`;
    layer.appendChild(petal);
  }
}

/**
 * Ambient continuous petals — petals drift through a container indefinitely.
 * Returns a stop function to clean up.
 */
function startAmbientPetals(container, intensity = 8) {
  let stopped = false;
  let ambientLayer = container.querySelector('.petals-ambient-layer');
  if (!ambientLayer) {
    ambientLayer = document.createElement('div');
    ambientLayer.className = 'petals-ambient-layer';
    ambientLayer.setAttribute('aria-hidden', 'true');
    ambientLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1;';
    container.appendChild(ambientLayer);
  }

  function spawnOne() {
    if (stopped) return;
    const petal = document.createElement('span');
    petal.className = 'petal-fall ambient';
    petal.style.left = `${Math.random() * 110 - 5}%`;
    petal.style.top = '-8%';
    petal.style.setProperty('--drift', `${(Math.random() * 70 - 35).toFixed(0)}px`);
    const dur = (4 + Math.random() * 4).toFixed(2);
    petal.style.animationDuration = dur + 's';
    petal.style.animationDelay = '0s';
    // Vary size slightly
    const size = 8 + Math.random() * 8;
    petal.style.width = size + 'px';
    petal.style.height = size + 'px';
    petal.style.opacity = (0.5 + Math.random() * 0.4).toFixed(2);
    ambientLayer.appendChild(petal);
    // Remove after animation
    setTimeout(() => petal.remove(), parseFloat(dur) * 1000 + 500);
    // Schedule next petal — rate based on intensity
    const interval = (600 + Math.random() * (2400 / intensity));
    setTimeout(spawnOne, interval);
  }

  // Seed initial petals
  for (let i = 0; i < intensity; i++) {
    setTimeout(() => spawnOne(), Math.random() * 3000);
  }

  return function stop() {
    stopped = true;
    if (ambientLayer) ambientLayer.remove();
  };
}

// Track ambient stop functions
let stopCakeAmbient = null;
let stopWishAmbient = null;
let stopGalleryAmbient = null;
let stopMessageAmbient = null;

// Reset total section-cake — wajib dipanggil tiap kali section ini dibuka,
// biar gak kebawa state (lilin nyala, wish kepilih, dll) dari sesi sebelumnya.
function resetCakeSection() {
  clearTimeout(igniteTimer);
  clearTimeout(blownTextTimer);
  clearTimeout(holdWarningTimer);
  clearTimeout(holdFailTimer);
  clearTimeout(extinguishTimer);
  cancelAnimationFrame(holdRAF);
  stopSparkEffect();

  holdRAF = null;
  holdStartTime = null;
  candleIsLit = false;
  candleIsExtinguished = false;
  wishAlreadyPicked = false;

  cakeSection.classList.remove('lit');
  candleFlame.classList.remove('visible', 'blowing', 'extinguishing');
  if (candleStick) candleStick.classList.remove('visible');
  if (matchStick) matchStick.classList.remove('striking');
  setRingProgress(0);

  // Reset efek hold
  holdTarget.style.setProperty('--cake-scale', '1');
  cakeSection.style.setProperty('--dim-opacity', '0');

  holdTarget.style.setProperty('--hold-progress', '0');

  holdHint.classList.add('hidden-section');
  holdHint.classList.remove('warning');
  if (holdFailPopup) holdFailPopup.classList.remove('show');

  hideSection(blownSection);
  hideSection(wishSection);
  if (wishPopup) wishPopup.classList.add('hidden-section');
  if (petalsLayer) petalsLayer.innerHTML = '';

  // Stop ambient petals
  if (stopCakeAmbient) { stopCakeAmbient(); stopCakeAmbient = null; }
  if (stopWishAmbient) { stopWishAmbient(); stopWishAmbient = null; }
}

backToMenuBtn.addEventListener('click', () => {
  lightTransition(() => {
    resetCakeSection();
    hideSection(cakeSection);
    showSection(mainPage);
  });
});

// Back dari Wish
wishBackBtn.addEventListener('click', () => {
  lightTransition(() => {
    if (stopWishAmbient) { stopWishAmbient(); stopWishAmbient = null; }
    hideSection(wishSection);
    showSection(mainPage);
  });
});

// ============================================================
// 5. SECTION GALLERY — GALERI LOVE (FASE 3)
// ============================================================

const gallerySection   = document.getElementById('section-gallery');
const galleryArena     = document.getElementById('gallery-heart-arena');
const galleryCaption   = document.getElementById('gallery-caption');
const galleryLetterBtn = document.getElementById('gallery-letter-btn');
const galleryBackBtn   = document.getElementById('gallery-back-btn');

// Lightbox
const lightbox         = document.getElementById('lightbox');
const lightboxImg      = document.getElementById('lightbox-img');
const lightboxClose    = document.getElementById('lightbox-close');
const lightboxBackdrop = document.getElementById('lightbox-backdrop');

// ============================================================
// MEMORY EXHIBITION GALLERY LOGIC
// ============================================================

// Data 15 Foto Pameran Kenangan
const EXHIBITION_DATA = [
  {
    id: 1,
    src: 'foto1.jpg',
    tag: 'EXHIBIT 01 — AWAL KISAH',
    title: 'Awal Pertemuan',
    desc: 'Hari di mana semuanya dimulai tanpa kita sadari.',
    type: 'feature-hero'
  },
  {
    id: 2,
    src: 'foto2.jpg',
    tag: 'EXHIBIT 02 — TAWA PERTAMA',
    title: 'Senyum yang Selalu Sama',
    desc: 'Tawa kecilmu yang selalu berhasil menenangkan hari.',
    type: 'portrait-single'
  },
  {
    id: 3,
    src: 'foto3.jpg',
    tag: 'EXHIBIT 03 — PERJALANAN',
    title: 'Jejak Langkah Bersama',
    desc: 'Menyusuri jalanan biasa yang terasa istimewa bersamamu.',
    type: 'landscape-wide'
  },
  {
    id: 4,
    src: 'foto4.jpg',
    tag: 'EXHIBIT 04 — KEBERSAMAAN I',
    title: 'Sore yang Tenang',
    desc: 'Tidak perlu banyak kata, cukup ada kamu di sampingku.',
    type: 'dual-1'
  },
  {
    id: 5,
    src: 'foto5.jpg',
    tag: 'EXHIBIT 05 — KEBERSAMAAN II',
    title: 'Sudut Favorit',
    desc: 'Tempat kecil yang menyimpan ribuan cerita kita.',
    type: 'dual-2'
  },
  {
    id: 6,
    src: 'foto6.jpg',
    tag: 'EXHIBIT 06 — SEMENTARA',
    title: 'Menatap Masa Depan',
    desc: 'Melihat jauh ke depan dengan menggenggam tanganmu.',
    type: 'portrait-single'
  },
  {
    id: 7,
    src: 'foto7.jpg',
    tag: 'EXHIBIT 07 — SEDERHANA',
    title: 'Momen Sederhana',
    desc: 'Hal biasa yang terasa sempurna karena kamu yang melakukan.',
    type: 'landscape-wide'
  },
  {
    id: 8,
    src: 'foto8.jpg',
    tag: 'EXHIBIT 08 — CATATAN KECIL',
    title: 'Cerita Tanpa Suara',
    desc: 'Tatapan mata yang selalu mengerti tanpa perlu dijelaskan.',
    type: 'feature-hero'
  },
  {
    id: 9,
    src: 'foto9.jpg',
    tag: 'EXHIBIT 09 — PELUKAN HANGAT',
    title: 'Rumah Terbaik',
    desc: 'Di mana pun kita berada, bersamamu adalah tempat pulang.',
    type: 'portrait-single'
  },
  {
    id: 10,
    src: 'foto10.jpg',
    tag: 'EXHIBIT 10 — HARI ITU',
    title: 'Hari yang Dikenang',
    desc: 'Satu dari sekian banyak hari yang ingin kuulang kembali.',
    type: 'landscape-wide'
  },
  {
    id: 11,
    src: 'foto11.jpg',
    tag: 'EXHIBIT 11 — HARAPAN',
    title: 'Doa dalam Diam',
    desc: 'Selalu mendoakan kebahagiaanmu di setiap langkah.',
    type: 'dual-1'
  },
  {
    id: 12,
    src: 'foto12.jpg',
    tag: 'EXHIBIT 12 — LANGKAH BARU',
    title: 'Tumbuh Bersama',
    desc: 'Belajar dan makin dewasa di setiap fase kehidupan.',
    type: 'dual-2'
  },
  {
    id: 13,
    src: 'foto13.jpg',
    tag: 'EXHIBIT 13 — CAHAYA',
    title: 'Binar Mata Itu',
    desc: 'Cahaya favorit yang tidak pernah pudar.',
    type: 'portrait-single'
  },
  {
    id: 14,
    src: 'foto14.jpg',
    tag: 'EXHIBIT 14 — BERSAMAMU',
    title: 'Hari-Hari Terbaik',
    desc: 'Setiap lembar waktu yang ditulis indah oleh kehadiranmu.',
    type: 'landscape-wide'
  },
  {
    id: 15,
    src: 'foto15.jpg',
    tag: 'EXHIBIT 15 — UNTUK SELAMANYA',
    title: 'Isma Saskina.',
    desc: 'Terima kasih sudah ada, tumbuh, dan menjadi bagian terindah dalam hidupku.',
    type: 'climax'
  }
];

let exhibitionObserver = null;

// ============================================================
// SCRAPBOOK ENGINE (MOBILE SCROLL & DESKTOP SPREADS)
// ============================================================

let isDesktopScrapbook = window.innerWidth >= 768;
let currentSpreadIndex = 0;
let totalSpreads = 0;

function buildScrapbook() {
  const container = document.getElementById('sb-pages-container');
  if (!container) return;
  container.innerHTML = '';
  isDesktopScrapbook = window.innerWidth >= 768;

  // Daftar Konten Halaman Custom
  const pages = [
    // HALAMAN 1: Pembuka Surat
    `<div class="sb-page-bg w-full h-full p-6 sm:p-10 flex flex-col justify-center left-page sb-page">
      <h3 class="font-script text-3xl sm:text-4xl text-[#8C4A44] mb-6">My Dear Isma,</h3>
      <p class="sb-handwritten text-lg sm:text-xl leading-relaxed opacity-80">
        Buku kecil ini dibuat untuk merayakan kita. <br><br>
        Bukan hanya tentang momen besar, tapi juga hal-hal kecil yang sering terlewat, yang justru membuat segalanya terasa sempurna. <br><br>
        Selamat membuka lembaran cerita kita.
      </p>
    </div>`,
    
    // HALAMAN 2: Momen Pertama (Dari Data Index 0)
    `<div class="sb-kraft-bg w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center right-page sb-page">
      <div class="sb-polaroid rotate-2 transition-transform hover:rotate-0 hover:scale-105">
        <div class="sb-tape -top-3 left-1/2 -translate-x-1/2 rotate-[-2deg]"></div>
        <img src="${EXHIBITION_DATA[0].src}" class="w-48 h-48 sm:w-64 sm:h-64 object-cover" alt="First Moment">
        <p class="font-script text-xl mt-4 text-center text-[#4A3520]">${EXHIBITION_DATA[0].title}</p>
      </div>
      <p class="font-body text-sm mt-8 text-center text-white/90 bg-black/20 p-3 rounded-md backdrop-blur-sm shadow-md italic">
        "${EXHIBITION_DATA[0].desc}"
      </p>
    </div>`,
    
    // HALAMAN 3: Foto Favorit (Index 1 & 2)
    `<div class="sb-page-bg w-full h-full p-6 flex flex-col items-center justify-center left-page sb-page">
       <div class="relative w-full max-w-[300px] h-[400px]">
         <div class="absolute top-0 left-0 sb-polaroid -rotate-3 z-10 scale-90">
            <div class="sb-tape -top-2 left-4 rotate-[15deg] w-12"></div>
            <img src="${EXHIBITION_DATA[1].src}" class="w-32 h-32 object-cover">
         </div>
         <div class="absolute bottom-10 right-0 sb-polaroid rotate-6 z-20 scale-95 shadow-xl">
            <div class="sb-tape -top-2 right-4 rotate-[-10deg] w-12"></div>
            <img src="${EXHIBITION_DATA[2].src}" class="w-40 h-40 object-cover">
         </div>
         <!-- Bunga hiasan SVG murni -->
         <svg class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 opacity-30 text-[#D6A6A0]" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C12 2 10 7 6 7C2 7 2 12 2 12C2 12 7 14 7 18C7 22 12 22 12 22C12 22 14 17 18 17C22 17 22 12 22 12C22 12 17 10 17 6C17 2 12 2 12 2Z"/></svg>
       </div>
    </div>`,

    // HALAMAN 4: Things I Like About You
    `<div class="sb-kraft-bg w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center right-page sb-page">
      <h3 class="font-display text-2xl sm:text-3xl text-white font-bold mb-6 tracking-wide drop-shadow-md">Things I Like About You</h3>
      <div class="flex flex-col gap-4 w-full max-w-[250px]">
        <div class="sb-sticky-note rotate-[-2deg]">♥ Cara kamu tersenyum saat menatapku</div>
        <div class="sb-sticky-note rotate-[3deg] ml-4 bg-[#F2C4C4]">♥ Perhatian kecil yang selalu kamu lakukan</div>
        <div class="sb-sticky-note rotate-[-1deg] mr-4 bg-[#CDE0C4]">♥ Bagaimana hadirmu selalu menenangkan</div>
      </div>
    </div>`,

    // HALAMAN 5: Lagu Kita
    `<div class="sb-page-bg w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center left-page sb-page">
      <div class="w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-black shadow-2xl p-2 animate-[spin_10s_linear_infinite] mb-6 border-4 border-gray-800">
        <img src="${EXHIBITION_DATA[3].src}" class="w-full h-full rounded-full object-cover opacity-80 mix-blend-screen" alt="Vinyl Cover">
      </div>
      <h4 class="font-display text-2xl font-bold text-[#4A3520]">Perfect</h4>
      <p class="font-body text-sm text-[#8C4A44] tracking-widest uppercase mb-6">Ed Sheeran</p>
      
      <button class="px-6 py-2 bg-[#A66E68] text-white rounded-full font-body text-sm tracking-wide shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center gap-2">
        <svg viewBox="0 0 24 24" class="w-4 h-4 fill-current"><path d="M8 5v14l11-7z"/></svg> Putar Lagu Kita
      </button>
    </div>`,

    // HALAMAN 6: Penutup (Surat Link)
    `<div class="sb-page-bg w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center right-page sb-page text-center relative">
      <svg class="w-24 h-24 text-[#D6A6A0] mb-6 drop-shadow-md" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
      <h3 class="font-script text-4xl text-[#4A3520] mb-2">Kamu & Aku</h3>
      <p class="font-body italic text-sm text-[#4A3520]/70 mb-10 max-w-xs">"Terima kasih sudah menjadi bagian terindah dalam hidupku."</p>
      
      <button id="scrapbook-letter-btn" class="px-8 py-3 bg-gradient-to-r from-[#D6A6A0] to-[#C9A66B] text-[#241D18] rounded-full font-body font-bold text-sm tracking-widest uppercase shadow-[0_8px_20px_rgba(214,166,160,0.4)] hover:scale-105 active:scale-95 transition-all">
        Lanjut ke Surat ❤️
      </button>
    </div>`
  ];

  if (isDesktopScrapbook) {
    // Mode Desktop: Bungkus tiap 2 halaman menjadi 1 Spread (Kiri & Kanan)
    for (let i = 0; i < pages.length; i += 2) {
      const spread = document.createElement('div');
      spread.className = `sb-spread ${i === 0 ? 'active' : 'next'}`;
      spread.dataset.index = i / 2;
      spread.innerHTML = `
        ${pages[i] || ''}
        ${pages[i + 1] || '<div class="sb-page right-page sb-page-bg"></div>'}
      `;
      container.appendChild(spread);
    }
    totalSpreads = Math.ceil(pages.length / 2);
    updateDesktopNavigation();
  } else {
    // Mode Mobile: Tumpuk Vertikal untuk Scroll Snap
    pages.forEach(pageHTML => {
      container.insertAdjacentHTML('beforeend', pageHTML);
    });
  }

  // Pasang Listener tombol Surat di akhir buku
  setTimeout(() => {
    const letterBtn = document.getElementById('scrapbook-letter-btn');
    if (letterBtn) {
      letterBtn.addEventListener('click', () => {
        lightTransition(() => {
          hideSection(document.getElementById('section-scrapbook'));
          openMessageSection();
        });
      });
    }
  }, 100);
}

// --------------------------------------------------
// INTERAKSI COVER & NAVIGASI
// --------------------------------------------------
const sbCover = document.getElementById('sb-cover');
const sbPagesContainer = document.getElementById('sb-pages-container');

sbCover.addEventListener('click', () => {
  if (isDesktopScrapbook) {
    sbCover.classList.add('is-open-desktop');
    setTimeout(() => {
      sbPagesContainer.classList.add('!opacity-100', '!pointer-events-auto');
    }, 400); // Sinkron dengan pertengahan animasi flip cover
  } else {
    sbCover.classList.add('is-open-mobile');
    sbPagesContainer.classList.add('!opacity-100', '!pointer-events-auto');
  }
});

// Logika Pindah Halaman Desktop (CSS Spreads)
document.getElementById('sb-prev-btn').addEventListener('click', () => navigateDesktop(-1));
document.getElementById('sb-next-btn').addEventListener('click', () => navigateDesktop(1));

function navigateDesktop(direction) {
  const newIndex = currentSpreadIndex + direction;
  if (newIndex < 0 || newIndex >= totalSpreads) return;

  const spreads = document.querySelectorAll('.sb-spread');
  spreads[currentSpreadIndex].className = `sb-spread ${direction > 0 ? 'prev' : 'next'}`;
  currentSpreadIndex = newIndex;
  spreads[currentSpreadIndex].className = 'sb-spread active';
  updateDesktopNavigation();
}

function updateDesktopNavigation() {
  document.getElementById('sb-prev-btn').style.display = currentSpreadIndex === 0 ? 'none' : 'flex';
  document.getElementById('sb-next-btn').style.display = currentSpreadIndex === totalSpreads - 1 ? 'none' : 'flex';
}

// Tombol Kembali utama untuk keluar dari Scrapbook
document.getElementById('scrapbook-back-btn').addEventListener('click', () => {
  lightTransition(() => {
    // Reset state saat keluar
    sbCover.classList.remove('is-open-desktop', 'is-open-mobile');
    sbPagesContainer.classList.remove('!opacity-100', '!pointer-events-auto');
    currentSpreadIndex = 0;
    
    hideSection(document.getElementById('section-scrapbook'));
    showSection(document.getElementById('main-page'));
  });
});

// Navigasi Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  const galleryBackBtn = document.getElementById('gallery-back-btn');
  const galleryLetterBtn = document.getElementById('gallery-letter-btn');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxBackdrop = document.getElementById('lightbox-backdrop');

if (galleryBackBtn) {
  galleryBackBtn.addEventListener('click', () => {
    lightTransition(() => {
      resetGallery();
      hideSection(document.getElementById('section-gallery'));
      showSection(document.getElementById('main-page'));
    });
  });
}

if (galleryLetterBtn) {
  galleryLetterBtn.addEventListener('click', () => {
    lightTransition(() => {
      resetGallery();
      hideSection(document.getElementById('section-gallery'));
      openMessageSection();
    });
  });
}

});


function openMessageSection() {
  showSection(msgSection);
  // Scroll ke atas setiap kali section dibuka
  msgSection.scrollTop = 0;

  // Staggered letter lines reveal
  const lines = msgSection.querySelectorAll('.letter-line, .letter-sign');
  lines.forEach((line, i) => {
    line.classList.remove('line-revealed');
    setTimeout(() => line.classList.add('line-revealed'), 200 + i * 100);
  });

  // Closing card + buttons stagger after letter finishes
  const closingCard = msgSection.querySelector('.closing-card');
  const openBtn = document.getElementById('open-flower-btn');
  const letterDelay = 200 + lines.length * 100 + 200;

  if (closingCard) {
    closingCard.classList.remove('card-revealed');
    setTimeout(() => closingCard.classList.add('card-revealed'), letterDelay);
  }
  if (openBtn) {
    openBtn.classList.remove('btn-revealed');
    setTimeout(() => openBtn.classList.add('btn-revealed'), letterDelay + 180);
  }

  // Start ambient petals
  if (stopMessageAmbient) stopMessageAmbient();
  stopMessageAmbient = startAmbientPetals(msgSection, 5);
}

// ── Sambungkan ke menu utama ─────────────────────────────────
document.querySelectorAll('.menu-icon').forEach((btn) => {
  btn.addEventListener('click', () => {
    const menu = btn.dataset.menu;
    if (menu === 'kalender') {
      sceneTransition(() => {
        hideSection(mainPage);
        resetCakeSection();
        showSection(cakeSection);
        // Start ambient petals on cake stage
        stopCakeAmbient = startAmbientPetals(cakeSection, 4);
        startIgniteSequence();
      });
    } else if (menu === 'galeri') {
      openGallery();
      } else if (menu === 'pesan') {
      lightTransition(() => {
        hideSection(mainPage);
        openMessageSection();
      });
    } else {
      console.log(`Menu "${menu}" diklik`);
    }
  });
});

// ============================================================
// 6. SECTION MESSAGE — SURAT & PENUTUP (FASE 4)
// ============================================================

const msgSection      = document.getElementById('section-message');
const msgBackBtn      = document.getElementById('msg-back-btn');
const openFlowerBtn   = document.getElementById('open-flower-btn');

// ── Modal buket bunga ────────────────────────────────────────
const flowerModal        = document.getElementById('flower-modal');
const flowerModalBackdrop= document.getElementById('flower-modal-backdrop');
const flowerBackBtn      = document.getElementById('flower-back-btn');
const flowerBouquetWrap  = document.querySelector('.flower-bouquet-wrap');

function openFlowerModal() {
  flowerModal.classList.remove('hidden-section');
  flowerBackBtn.focus();
  document.addEventListener('keydown', onFlowerModalKey);
}

function closeFlowerModal() {
  flowerModal.classList.add('hidden-section');
  document.removeEventListener('keydown', onFlowerModalKey);
}

function onFlowerModalKey(e) {
  if (e.key === 'Escape') closeFlowerModal();
}

openFlowerBtn.addEventListener('click', openFlowerModal);

// Klik backdrop modal menutup modal
flowerModalBackdrop.addEventListener('click', closeFlowerModal);

// Kembali ke surat dari modal
flowerBackBtn.addEventListener('click', closeFlowerModal);

// Ulangi dari awal — reload halaman

// Tap buket → efek kecil (goyangan lebih kuat sementara)
if (flowerBouquetWrap) {
  flowerBouquetWrap.addEventListener('click', () => {
    flowerBouquetWrap.style.transition = 'transform 0.15s ease';
    flowerBouquetWrap.style.transform  = 'scale(1.1) translateY(-12px) rotate(3deg)';
    setTimeout(() => {
      flowerBouquetWrap.style.transform = '';
    }, 300);
  });
}

msgBackBtn.addEventListener('click', () => {
  closeFlowerModal();
  lightTransition(() => {
    if (stopMessageAmbient) { stopMessageAmbient(); stopMessageAmbient = null; }
    hideSection(msgSection);
    showSection(mainPage);
  });
});

function triggerMessageSectionSequence() {
  const msgSection = document.getElementById('section-message'); // Pastikan ID sesuai dengan HTML
  if (!msgSection) return;

  // 1. Bersihkan state animasi lama jika ada penayangan ulang
  msgSection.classList.remove('section-message-active');

  // 2. Kalkulasi stagger delay secara dinamis untuk tiap paragraf
  const lines = msgSection.querySelectorAll('.letter-line');
  const staggerDelay = 180; // Delay antar paragraf dalam milidetik

  lines.forEach((line, index) => {
    line.style.animationDelay = `${index * staggerDelay}ms`;
  });

  // 3. Set delay .closing-card agar muncul setelah paragraf terakhir selesai beranimasi
  const closingCard = msgSection.querySelector('.closing-card');
  if (closingCard) {
    const cardDelay = (lines.length * staggerDelay) + 100;
    closingCard.style.animationDelay = `${cardDelay}ms`;
  }

  // 4. Tampilkan section menggunakan sistem transisi bawaanmu
  showSection(msgSection);

  // 5. Suntikkan kelas trigger menggunakan double requestAnimationFrame 
  // untuk memastikan perubahan display ter-render penuh oleh browser sebelum animasi dimulai
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      msgSection.classList.add('section-message-active');
    });
  });
}

// ============================================================
// ALAT BANTU KALIBRASI POSISI LILIN (dev tool, tidak aktif untuk pengunjung biasa)
// ============================================================
// Kenapa ada ini: posisi lilin (--candle-base) dihitung sebagai persentase
// dari tinggi kue.png. Angka yang pas beda-beda tergantung proporsi gambar
// kue masing-masing orang, jadi tidak bisa ditebak dari luar tanpa melihat
// gambar aslinya secara langsung.
//
// Cara pakai: buka halaman dengan ?calibrate=1 di belakang URL
// (contoh: index.html?calibrate=1). Halaman akan langsung loncat ke
// section kue & menyalakan lilin. Pakai tombol panah ATAS/BAWAH untuk
// menggeser lilin sampai pas duduk di permukaan kue. Angka akhirnya
// muncul di layar — salin angka itu ke variabel --candle-base di
// style.css (cari komentar "SATU ANGKA INI" di bagian .cake-stage),
// lalu hapus ?calibrate=1 dari URL untuk kembali ke alur normal.
if (new URLSearchParams(window.location.search).get('calibrate') === '1') {
  window.addEventListener('DOMContentLoaded', () => {
    const stage = document.querySelector('.cake-stage');
    const cakeSectionEl = document.getElementById('section-cake');
    const loadingEl = document.getElementById('loading-screen');
    const passwordEl = document.getElementById('password-page');

    // Loncat langsung ke section kue, lewati loading & password
    loadingEl.classList.add('hidden-section');
    passwordEl.classList.add('hidden-section');
    cakeSectionEl.classList.remove('hidden-section');
    cakeSectionEl.classList.add('lit');

    // Nyalakan lilin langsung tanpa animasi korek, biar cepat kelihatan
    const stick = document.getElementById('candle-stick');
    const flame = document.getElementById('candle-flame');
    if (stick) stick.classList.add('visible');
    if (flame) flame.classList.add('visible');

    let base = parseFloat(getComputedStyle(stage).getPropertyValue('--candle-base')) || 34;

    const readout = document.createElement('div');
    readout.style.cssText = `
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
      z-index: 999; background: #000; color: #fff; padding: 8px 16px;
      border-radius: 10px; font: 14px/1.4 monospace; text-align: center;
      box-shadow: 0 4px 16px rgba(0,0,0,0.5); pointer-events: none;
    `;
    document.body.appendChild(readout);

    function updateReadout() {
      stage.style.setProperty('--candle-base', base.toFixed(1) + '%');
      readout.innerHTML = `--candle-base: <strong>${base.toFixed(1)}%</strong><br><span style="opacity:.7">↑/↓ geser · salin angka ini ke style.css</span>`;
    }
    updateReadout();

    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp')   { base = Math.min(base + 0.5, 100); updateReadout(); }
      if (e.key === 'ArrowDown') { base = Math.max(base - 0.5, 0);   updateReadout(); }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const audio = document.getElementById('main-audio');
  const playPauseBtn = document.getElementById('play-pause-btn');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const progressBar = document.getElementById('audio-progress');
  const currentTimeEl = document.getElementById('audio-current-time');
  const durationEl = document.getElementById('audio-duration');
  const trackTitleEl = document.getElementById('current-track-title');
  const statusDot = document.getElementById('player-status-dot');
  const reelLeft = document.getElementById('reel-left');
  const reelRight = document.getElementById('reel-right');
  const trackBtns = document.querySelectorAll('.track-btn');

  // Format Detik ke MM:SS
  function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  // Set Animasi Reel Kaset saat Audio Memutar/Berhenti
  function setReelAnimation(isPlaying) {
    if (isPlaying) {
      reelLeft.classList.add('animate-spin');
      reelRight.classList.add('animate-spin');
      reelLeft.style.animationDuration = '12s';
      reelRight.style.animationDuration = '12s';
      statusDot.classList.replace('bg-[#B89B86]', 'bg-[#A66E68]');
      statusDot.classList.add('animate-pulse');
    } else {
      reelLeft.classList.remove('animate-spin');
      reelRight.classList.remove('animate-spin');
      statusDot.classList.replace('bg-[#A66E68]', 'bg-[#B89B86]');
      statusDot.classList.remove('animate-pulse');
    }
  }

  // Toggle Play / Pause
  function togglePlay() {
    if (audio.paused) {
      audio.play().then(() => {
        iconPlay.classList.add('hidden');
        iconPause.classList.remove('hidden');
        setReelAnimation(true);
      }).catch(err => console.error("Playback error:", err));
    } else {
      audio.pause();
      iconPlay.classList.remove('hidden');
      iconPause.classList.add('hidden');
      setReelAnimation(false);
    }
  }

  playPauseBtn.addEventListener('click', togglePlay);

  // Update Metadata & Durasi
  audio.addEventListener('loadedmetadata', () => {
    durationEl.textContent = formatTime(audio.duration);
  });

  // Update Progress Bar & Waktu Berjalan
  audio.addEventListener('timeupdate', () => {
    if (!isNaN(audio.duration) && audio.duration > 0) {
      const progressPercent = (audio.currentTime / audio.duration) * 100;
      progressBar.value = progressPercent;
      currentTimeEl.textContent = formatTime(audio.currentTime);
    }
  });

  // Scrubbing / Seeking Musik melalui Progress Bar
  progressBar.addEventListener('input', () => {
    if (!isNaN(audio.duration)) {
      audio.currentTime = (progressBar.value / 100) * audio.duration;
    }
  });

  // Ketika Lagu Selesai
  audio.addEventListener('ended', () => {
    iconPlay.classList.remove('hidden');
    iconPause.classList.add('hidden');
    progressBar.value = 0;
    currentTimeEl.textContent = '0:00';
    setReelAnimation(false);
  });

  // --- LOGIKA TOAST MODAL ---
  const nextActionModal = document.getElementById('next-action-modal');
  const btnLanjutKue = document.getElementById('btn-lanjut-kue');
  const btnPilihLagu = document.getElementById('btn-pilih-lagu');
  const mainMenuContainer = document.querySelector('#main-page > div');
  let currentSelectedMenu = 'kalender';

  function showNextActionModal() {
    nextActionModal.classList.remove('hidden-section');
    mainMenuContainer.style.transition = 'filter 0.4s ease';
    
    requestAnimationFrame(() => {
      nextActionModal.classList.add('modal-enter-active');
      mainMenuContainer.classList.add('menu-blur');
    });
  }

  function hideNextActionModal() {
    nextActionModal.classList.remove('modal-enter-active');
    mainMenuContainer.classList.remove('menu-blur');
    
    setTimeout(() => {
      nextActionModal.classList.add('hidden-section');
    }, 300);
  }

  // Tutup modal jika user memilih "Pilih Lagu Lain"
  btnPilihLagu.addEventListener('click', hideNextActionModal);
// Transisi ke Section yang sesuai saat user klik Lanjut
  btnLanjutKue.addEventListener('click', () => {
    hideNextActionModal();
    
    // PERBAIKAN LOGIKA: Apapun lagu yang dipilih, perjalanan WAJIB dimulai dari Kue (Linear Journey)
    sceneTransition(() => {
      hideSection(mainPage);
      resetCakeSection();
      showSection(cakeSection);
      if (stopCakeAmbient) stopCakeAmbient();
      stopCakeAmbient = startAmbientPetals(cakeSection, 4);
      startIgniteSequence();
    });
  });

  // Track buttons event listener
  trackBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      currentSelectedMenu = btn.getAttribute('data-menu') || 'kalender';
      const newSrc = btn.getAttribute('data-src');
      const newTitle = btn.getAttribute('data-title');

      if (newSrc && audio.src !== window.location.origin + '/' + newSrc && !audio.src.includes(newSrc)) {
        audio.src = newSrc;
        trackTitleEl.textContent = newTitle;
        progressBar.value = 0;
        audio.play().then(() => {
          iconPlay.classList.add('hidden');
          iconPause.classList.remove('hidden');
          setReelAnimation(true);
          
          // Munculkan toast setelah delay 600ms
          setTimeout(showNextActionModal, 600);
        }).catch(err => console.error("Audio src error:", err));
      } else {
        // Jika lagu yang sama diklik lagi
        if (audio.paused) togglePlay();
        showNextActionModal();
      }
    });
  });
});

// ============================================================
// FITUR TAMBAHAN: TYPING STORY, ENVELOPE, PARALLAX, & LOVE COUNTER
// ============================================================

// 1. TYPING STORY INTRO
const storyText = "Waittt sayangg coba liat ini dehh...";
const typingContainer = document.getElementById('typing-container');
const introSection = document.getElementById('section-intro');
const skipHint = document.getElementById('skip-hint');
let charIndex = 0;
let typingTimeout;
let isTypingSkipped = false;

function startTypingStory() {
  charIndex = 0;
  isTypingSkipped = false;
  typingContainer.textContent = '';
  typingContainer.classList.add('typing-cursor');
  typeCharacter();
  
  // Munculkan hint skip setelah 2 detik
  setTimeout(() => { skipHint.classList.remove('opacity-0'); }, 2000);
}

function typeCharacter() {
  if (isTypingSkipped) return;
  if (charIndex < storyText.length) {
    typingContainer.textContent += storyText.charAt(charIndex);
    charIndex++;
    typingTimeout = setTimeout(typeCharacter, 60); // Kecepatan ketik (ms)
  } else {
    typingContainer.classList.remove('typing-cursor');
  }
}

introSection.addEventListener('click', () => {
  if (charIndex < storyText.length && !isTypingSkipped) {
    isTypingSkipped = true;
    clearTimeout(typingTimeout);
    typingContainer.textContent = storyText;
    typingContainer.classList.remove('typing-cursor');
  } else {
    lightTransition(() => {
      hideSection(introSection);
      showSection(document.getElementById('section-memory'));
      setTimeout(() => {
        document.getElementById('mem-text-1').classList.remove('opacity-0', 'translate-y-4');
        document.getElementById('mem-video-frame').classList.remove('opacity-0', 'scale-95');
        document.getElementById('mem-text-2').classList.remove('opacity-0', 'translate-y-4');
        document.getElementById('btn-lanjut-memory').classList.remove('opacity-0', 'translate-y-4');
      }, 500);
    });
  }
});

document.getElementById('btn-lanjut-memory').addEventListener('click', () => {
  lightTransition(() => {
    hideSection(document.getElementById('section-memory'));
    showSection(mainPage);
  });
});

// 2. PARALLAX EFFECT DI MAIN MENU
const mainPageEl = document.getElementById('main-page');
const mixtapeCard = document.querySelector('#main-page > div');

mainPageEl.addEventListener('mousemove', (e) => {
  // Matikan parallax di mobile untuk jaga performa
  if (window.innerWidth < 768) return; 
  
  const xAxis = (window.innerWidth / 2 - e.pageX) / 35;
  const yAxis = (window.innerHeight / 2 - e.pageY) / 35;
  mixtapeCard.style.transform = `perspective(1000px) rotateY(${xAxis}deg) rotateX(${yAxis}deg)`;
});

mainPageEl.addEventListener('mouseleave', () => {
  mixtapeCard.style.transform = `perspective(1000px) rotateY(0deg) rotateX(0deg)`;
});

// ============================================================
// 6. SECTION MESSAGE — SURAT EMOSIONAL (REMASTERED)
// ============================================================
const envelopeContainer = document.getElementById('envelope-container');
const envelopePaper = document.getElementById('the-letter-paper');
const letterRevealTexts = document.querySelectorAll('.letter-reveal-text');
const readingBackBtn = document.getElementById('msg-back-btn');

let letterState = 0; // 0: Idle, 1: Flap Terbuka, 2: Reading Mode

envelopeContainer.addEventListener('click', () => {
  if (letterState === 0) {
    // FASE 1: Membuka Amplop (Wax Seal pecah, Flap naik, Kertas naik)
    letterState = 1;
    envelopeContainer.classList.add('is-opened');
    
    // Auto lanjut ke Fase 2 setelah delay memberikan user waktu melihat kertas naik
    setTimeout(() => {
      triggerReadingMode();
    }, 1800); 
  }
});

function triggerReadingMode() {
  if (letterState !== 1) return;
  
  // FASE 2: Transisi ke Layar Penuh
  letterState = 2;
  envelopeContainer.classList.add('reading-mode');
  readingBackBtn.classList.add('show-back-btn');

  // Matikan pointer-events envelope container agar tidak mengganggu scroll
  envelopeContainer.style.cursor = 'default';

  // FASE 3: Staggered Text Reveal
  // Eksekusi setelah kertas selesai membesar penuh (sekitar 1 detik)
  setTimeout(() => {
    letterRevealTexts.forEach((textLine, index) => {
      // Delay dinamis agar paragraf muncul satu per satu
      setTimeout(() => {
        textLine.classList.add('is-revealed');
      }, index * 400); // 400ms antar paragraf
    });
  }, 1000); 
}

// Reset Fungsi saat Message Section ditutup atau dipanggil ulang
window.openMessageSection = function() {
  // Reset Semua State ke Awal
  letterState = 0;
  envelopeContainer.classList.remove('is-opened', 'reading-mode');
  readingBackBtn.classList.remove('show-back-btn');
  envelopeContainer.style.cursor = 'pointer';
  
  letterRevealTexts.forEach(el => el.classList.remove('is-revealed'));
  envelopePaper.scrollTop = 0;

  showSection(msgSection);
  if (stopMessageAmbient) stopMessageAmbient();
  stopMessageAmbient = startAmbientPetals(msgSection, 3); // Bunga ambient sedikit saja agar surat fokus
}

// Tombol Kembali dari dalam Mode Baca Surat
readingBackBtn.addEventListener('click', () => {
  sceneTransition(() => {
    if (stopMessageAmbient) { stopMessageAmbient(); stopMessageAmbient = null; }
    hideSection(msgSection);
    showSection(mainPage);
  });
});

// 4. CLIMAX & LOVE COUNTER (Ganti fungsi Buka Bunga menjadi ke Outro)
const sectionOutro = document.getElementById('section-outro');
const btnBukaBunga = document.getElementById('open-flower-btn');
let loveCounterInterval;

const START_DATE = new Date('2007-12-02T00:00:00'); 

function updateLoveCounter() {
  const now = new Date();
  const diff = now - START_DATE;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / 1000 / 60) % 60);

  document.getElementById('count-days').textContent = days;
  document.getElementById('count-hours').textContent = hours;
  document.getElementById('count-mins').textContent = mins;
}

// Timpa event listener bawaan untuk tombol Buka Bunga
btnBukaBunga.removeEventListener('click', openFlowerModal); 
btnBukaBunga.addEventListener('click', () => {
  lightTransition(() => {
    hideSection(msgSection);
    showSection(sectionOutro);
    
    // Mulai animasi Counter & Teks setelah section terbuka
    setTimeout(() => {
      document.getElementById('love-counter-box').classList.remove('translate-y-4', 'opacity-0');
      document.getElementById('outro-final-text').classList.remove('opacity-0');
      
      updateLoveCounter();
      loveCounterInterval = setInterval(updateLoveCounter, 60000); // Update tiap 1 menit
    }, 1000);
  });
});