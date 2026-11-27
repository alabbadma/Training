const el = id => document.getElementById(id);
const eventKey = new URLSearchParams(location.search).get('event');

let reader;
let running = false;
let opening = false;
let accepting = false;
let checking = false;
let facing = 'environment';
let audio;

const style = document.createElement('style');
style.textContent = `
  #station .stage {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #102529;
    isolation: isolate;
  }

  #station .stage #camera,
  #station .stage #board {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    min-height: 0 !important;
    box-sizing: border-box;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: inherit;
    overflow: hidden;
  }

  #station .stage #camera video {
    position: absolute !important;
    inset: 0 !important;
    display: block;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
    object-fit: cover !important;
    object-position: center;
    margin: 0 !important;
  }

  #station .stage #board {
    z-index: 2;
    padding: 12px !important;
    color: white;
    pointer-events: none;
  }

  #station .stage #board[hidden] {
    display: none !important;
  }
`;
document.head.append(style);

function showBoard(kind, title, detail = '') {
  const board = el('board');
  board.hidden = false;
  board.className = kind;
  board.querySelector('strong').textContent = title;
  board.querySelector('span').textContent = detail;

  if (kind !== 'blue') {
    void board.offsetWidth;
    board.classList.add('flash');
  }
}

function enableAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    audio.resume().catch(() => {});
  } catch {
    // يستمر القارئ إذا تعذّر تشغيل الصوت.
  }
}

function playTone(kind) {
  if (!audio || audio.state !== 'running') return;

  const notes = {
    green: [[523, 0.12], [659, 0.13], [784, 0.32]],
    orange: [[494, 0.19], [392, 0.29]],
    red: [[262, 0.20], [196, 0.20], [147, 0.38]]
  };

  let at = audio.currentTime + 0.01;
  for (const [frequency, duration] of notes[kind] || []) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = kind === 'red' ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(0.13, at + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + duration);
    at += duration + 0.035;
  }
}

function setButtons() {
  el('scan').disabled = opening || checking || accepting;
  el('flip').disabled = opening || checking;
}

async function onDecoded(value) {
  if (!accepting || checking || !value) return;

  // نقفل استقبال القراءات فورًا حتى تُحتسب البطاقة مرة واحدة.
  accepting = false;
  checking = true;
  setButtons();
  showBoard('blue', 'تمت قراءة البطاقة', 'جارٍ التحقق…');

  try {
    const args = { event_key: eventKey, code: value, approve: false };
    let result = await rpc('wp_scan', args);

    if (result.confirm) {
      if (confirm('اعتماد الانصراف المبكر لـ ' + result.name + '؟')) {
        result = await rpc('wp_scan', { ...args, approve: true });
      } else {
        result = {
          kind: 'orange',
          message: 'تم إلغاء الانصراف المبكر',
          name: result.name
        };
      }
    }

    const detail = [result.name, result.time].filter(Boolean).join(' · ');
    showBoard(result.kind, result.message, detail);
    playTone(result.kind);
  } catch (error) {
    showBoard('red', 'تمت القراءة وتعذّر تأكيد التسجيل', error.message);
    playTone('red');
  } finally {
    checking = false;
    setButtons();
  }
}

async function stopCamera() {
  accepting = false;
  if (reader && running) {
    await reader.stop();
    running = false;
  }
}

async function openCamera(switchCamera = false) {
  if (opening || checking) return;
  opening = true;
  accepting = false;
  setButtons();
  enableAudio();

  try {
    if (switchCamera) {
      await stopCamera();
      facing = facing === 'environment' ? 'user' : 'environment';
    }

    // يظل عنصر الفيديو بكامل حجمه حتى حين تغطيه سبورة النتيجة.
    el('camera').hidden = false;
    el('board').hidden = true;

    if (!running) {
      reader ??= new Html5Qrcode('camera', {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false
      });

      const options = { fps: 18 };
      const decode = value => { void onDecoded(value); };
      const noCodeInFrame = () => {};

      try {
        await reader.start(
          { facingMode: facing }, options, decode, noCodeInFrame
        );
      } catch (firstError) {
        // بعض كاميرات اللابتوب لا تعرّف اتجاهًا أماميًا أو خلفيًا.
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras.length) throw firstError;
        const camera = facing === 'environment'
          ? cameras[cameras.length - 1]
          : cameras[0];
        await reader.start(camera.id, options, decode, noCodeInFrame);
      }

      running = true;
    }

    accepting = true;
  } catch (error) {
    const detail = error?.message || String(error);
    showBoard('red', 'تعذّر تشغيل الكاميرا', detail);
  } finally {
    opening = false;
    setButtons();
  }
}

el('scan').onclick = () => openCamera();
el('flip').onclick = () => openCamera(true);

async function enter() {
  const role = await rpc('wp_role');
  if (!['admin', 'scanner'].includes(role)) {
    throw Error('يلزم حساب مشرف معتمد');
  }

  const workshop = await rpc('wp_info', { ev: eventKey });
  if (!workshop) throw Error('الورشة غير مفعّلة');

  document.title = workshop.title;
  el('title').textContent = workshop.title;
  el('title').style.color = workshop.theme;
  el('auth').hidden = true;
  el('station').hidden = false;
  el('exit').hidden = false;
  el('notice').textContent = '';
  showBoard('blue', 'جاهز لمسح بطاقة جديدة');
  setButtons();
}

el('signin').onsubmit = async event => {
  event.preventDefault();
  try {
    if (!db) throw Error('أكمل إعداد الاتصال');
    const credentials = Object.fromEntries(new FormData(event.target));
    const { error } = await db.auth.signInWithPassword(credentials);
    if (error) throw error;
    await enter();
  } catch (error) {
    el('notice').textContent = error.message;
  }
};

el('exit').onclick = async () => {
  try {
    await stopCamera();
    const { error } = await db.auth.signOut();
    if (error) throw error;
    location.reload();
  } catch (error) {
    el('notice').textContent = error.message;
  }
};

function clock() {
  const now = new Date();
  const options = { timeZone: 'Asia/Riyadh' };
  el('day').textContent = now.toLocaleDateString(
    'ar-SA-u-ca-gregory-nu-latn', options
  );
  el('clock').textContent = now.toLocaleTimeString(
    'ar-SA-u-nu-latn', options
  );
}

clock();
setInterval(clock, 1000);

(async () => {
  try {
    if (!db) throw Error('أكمل إعداد الاتصال في config.js');
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (data.session) await enter();
  } catch (error) {
    el('notice').textContent = error.message;
  }
})();
