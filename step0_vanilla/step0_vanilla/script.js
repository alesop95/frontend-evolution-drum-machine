/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 1 — Build the DOM programmatically                         │
  │  Document §2 (Emmet-style generation) + §5 (DOM manipulation)       │
  └──────────────────────────────────────────────────────────────────────┘
*/

// Instrument names for the 16 channels
var INSTRUMENT_NAMES = [
  'KICK', 'SNARE', 'HAT', 'TOM1',
  'TOM2', 'CLAVE', 'COWBL', 'SHKR',
  'CLAP', 'RIM', 'CYMB', 'PERC',
  'BASS1', 'BASS2', 'LEAD', 'PAD'
];

// Step color groups (4 steps per color, 4 groups = 16 total)
// Document §3.2: .step + .color-step classes
var STEP_COLORS = ['red', 'orange', 'yellow', 'white'];

// Generate the upper bar (tunes) — 16 channels
var tunesContainer = document.querySelector('#tunes');

for (var t = 0; t < 16; t++) {
  // Create .tune div  (document: <div class="tune">)
  var tuneDiv = document.createElement('div');
  tuneDiv.classList.add('tune');

  // .light indicator  (document: <div class="light tune-element">)
  var lightDiv = document.createElement('div');
  lightDiv.classList.add('light', 'tune-element');
  lightDiv.setAttribute('tune-index', t); // custom attribute for JS access

  // .label  (document: <div class="label tune-element">TUNE</div>)
  var labelDiv = document.createElement('div');
  labelDiv.classList.add('label', 'tune-element');
  labelDiv.textContent = INSTRUMENT_NAMES[t];

  // .knob  (document: <div class="knob tune-element"><div class="line">)
  var knobDiv = document.createElement('div');
  knobDiv.classList.add('knob', 'tune-element');
  knobDiv.setAttribute('tune-index', t);

  var lineDiv = document.createElement('div');
  lineDiv.classList.add('line', 'tune-element');

  // Assemble the hierarchy: knob ← line
  knobDiv.appendChild(lineDiv);

  // Assemble the hierarchy: tune ← light, label, knob
  tuneDiv.appendChild(lightDiv);
  tuneDiv.appendChild(labelDiv);
  tuneDiv.appendChild(knobDiv);

  tunesContainer.appendChild(tuneDiv);
}

// Generate the lower bar (steps) — 16 step buttons
// Document §4.1: 4 groups of 4, each group a different color
var barContainer = document.querySelector('#bar');
var stepIndex = 0;

for (var colorGroup = 0; colorGroup < 4; colorGroup++) {
  // Add 4 steps of the current color
  for (var s = 0; s < 4; s++) {
    var stepDiv = document.createElement('div');
    // Two classes: .step (shared shape) + .color-step (group color)
    // Document §3.2: "we call the two classes together"
    stepDiv.classList.add('step', STEP_COLORS[colorGroup] + '-step');
    stepDiv.setAttribute('step-number', stepIndex); // custom attribute
    stepDiv.setAttribute('tune-index', stepIndex);  // maps step to channel

    // .dot inside each step
    // Document §3.4: nested div for the indicator
    var dotDiv = document.createElement('div');
    dotDiv.classList.add('dot');
    stepDiv.appendChild(dotDiv);

    barContainer.appendChild(stepDiv);
    stepIndex++;
  }

  // Visual separator between groups (not in the original doc, added for clarity)
  if (colorGroup < 3) {
    var sep = document.createElement('div');
    sep.classList.add('step-separator');
    barContainer.appendChild(sep);
  }
}

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 2 — MODEL                                                  │
  │  Document §6.1: application state as plain JS variables             │
  └──────────────────────────────────────────────────────────────────────┘
*/

// The index of the currently highlighted (playing) step
var activeStepIndex = 0;

// Which steps are enabled (toggled on by the user)
// Array(16).fill(false) → [false, false, …, false]
// Document: "minimum information to represent state"
var selectedSteps = Array(16).fill(false);

// Mute state
var mute = false;

// Backup of selectedSteps when muted, to restore on unmute
// Document: "we need something more: the previous state"
var selectedStepsBackup = Array(16).fill(false);

// Playback state
var isPlaying = false;

// BPM → interval in ms
var bpm = 120;

// Reference to the setInterval timer
var clockTimer = null;

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 3 — VIEW (render functions)                                │
  │  Document §6.2: "create a function that uses the model to create    │
  │  the view"                                                          │
  └──────────────────────────────────────────────────────────────────────┘
*/

// Render a single dot (called by forEach)
// Document: renderDot(dot, index)
function renderDot(dot, index) {
  // classList.toggle with boolean: add if true, remove if false
  // Document: "To short the code there is a special notation with toggle"
  dot.classList.toggle('clicked', selectedSteps[index]);
}

// Render a single step button background
// Document: renderStep(step, index)
function renderStep(step, index) {
  step.classList.toggle('active-step', index === activeStepIndex);
}

// Render the LED in the corresponding tune channel
function renderLight(light, index) {
  light.classList.toggle('light-on', index === activeStepIndex && isPlaying);
}

// Render the mute icon
// Document: "if we structure the application with this pattern is so easy to modify"
function renderIcon() {
  document.querySelector('#icon').classList.toggle('muted-icon', mute);
  document.querySelector('#icon').textContent = mute ? '🔇' : '🔊';
}

// Main render function — reads model, updates all DOM
// Document: "every time the modal changes should call render"
function render() {
  document.querySelectorAll('.dot').forEach(renderDot);
  document.querySelectorAll('.step').forEach(renderStep);
  document.querySelectorAll('.light').forEach(renderLight);
  renderIcon();

  // Update step display
  document.querySelector('#step-display').textContent =
    isPlaying ? ('STEP ' + (activeStepIndex + 1).toString().padStart(2, '0')) : 'STEP —';
}

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 4 — WEB AUDIO API                                         │
  │  Document §7: AudioContext, OscillatorNode, GainNode, envelopes    │
  └──────────────────────────────────────────────────────────────────────┘
*/

// AudioContext — created lazily on first user interaction
// Document: "In the browser console: context = new AudioContext()"
var audioCtx = null;
var analyser = null;
var analyserBuffer = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new AudioContext();

    // AnalyserNode — document §9.4: for oscilloscope
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.connect(audioCtx.destination);
    analyserBuffer = new Uint8Array(analyser.frequencyBinCount);

    // Signal that Audio API is active
    document.querySelector('#audio-dot').classList.add('active');
    document.querySelector('#status-text').textContent = 'Web Audio API active';
  }

  // Resume if suspended (required by browser autoplay policy)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  return audioCtx;
}

/*
  Play a synthesized drum sound for the given step index.
  The sound varies by color group (instrument):
    red    → kick drum (low-frequency sweep)
    orange → snare (noise burst)
    yellow → hi-hat (short noise click)
    white  → clap (noise with slight reverb)

  This implements the document's Web Audio API section using
  OscillatorNode and GainNode with linearRampToValueAtTime envelopes.
  Document: "playNote function — osc → gain → destination"
*/
function triggerSound(stepIdx) {
  var c = getAudioContext();
  var now = c.currentTime;

  // Determine color group (0–3) from step index
  var group = Math.floor(stepIdx / 4);

  // Master gain for this hit
  var masterGain = c.createGain();
  masterGain.connect(analyser); // → analyser → destination

  if (group === 0) {
    // ── KICK: oscillator sweeping from 150Hz to 50Hz ──────────────────
    var osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);

    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.9, now + 0.005);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.4);

  } else if (group === 1) {
    // ── SNARE: noise + short tone ─────────────────────────────────────
    // Noise via AudioBuffer
    var bufLen = c.sampleRate * 0.15;
    var noiseBuffer = c.createBuffer(1, bufLen, c.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);

    var noiseSource = c.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    var noiseGain = c.createGain();
    noiseGain.gain.setValueAtTime(0.8, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    var oscSnare = c.createOscillator();
    oscSnare.type = 'triangle';
    oscSnare.frequency.value = 180;
    var oscGain = c.createGain();
    oscGain.gain.setValueAtTime(0.5, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    noiseSource.connect(noiseGain);
    noiseGain.connect(masterGain);
    oscSnare.connect(oscGain);
    oscGain.connect(masterGain);
    masterGain.gain.setValueAtTime(1, now);

    noiseSource.start(now);
    noiseSource.stop(now + 0.2);
    oscSnare.start(now);
    oscSnare.stop(now + 0.1);

  } else if (group === 2) {
    // ── HI-HAT: very short noise burst ───────────────────────────────
    var hatLen = c.sampleRate * 0.05;
    var hatBuffer = c.createBuffer(1, hatLen, c.sampleRate);
    var hatData = hatBuffer.getChannelData(0);
    for (var j = 0; j < hatLen; j++) hatData[j] = (Math.random() * 2 - 1);

    var hatSource = c.createBufferSource();
    hatSource.buffer = hatBuffer;

    // High-pass filter to make it sound more like a hat
    var hatFilter = c.createBiquadFilter();
    hatFilter.type = 'highpass';
    hatFilter.frequency.value = 7000;

    var hatGain = c.createGain();
    hatGain.gain.setValueAtTime(0.7, now);
    hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    hatSource.connect(hatFilter);
    hatFilter.connect(hatGain);
    hatGain.connect(masterGain);
    masterGain.gain.setValueAtTime(1, now);

    hatSource.start(now);
    hatSource.stop(now + 0.06);

  } else {
    // ── CLAP / PERC: layered noise bursts ────────────────────────────
    for (var k = 0; k < 3; k++) {
      var clapOffset = k * 0.012;
      var clapLen = c.sampleRate * 0.04;
      var clapBuffer = c.createBuffer(1, clapLen, c.sampleRate);
      var clapData = clapBuffer.getChannelData(0);
      for (var m = 0; m < clapLen; m++) clapData[m] = (Math.random() * 2 - 1);

      var clapSource = c.createBufferSource();
      clapSource.buffer = clapBuffer;

      var clapFilter = c.createBiquadFilter();
      clapFilter.type = 'bandpass';
      clapFilter.frequency.value = 1200;
      clapFilter.Q.value = 0.7;

      var clapGain = c.createGain();
      clapGain.gain.setValueAtTime(0.5, now + clapOffset);
      clapGain.gain.exponentialRampToValueAtTime(0.001, now + clapOffset + 0.1);

      clapSource.connect(clapFilter);
      clapFilter.connect(clapGain);
      clapGain.connect(masterGain);
      clapSource.start(now + clapOffset);
      clapSource.stop(now + clapOffset + 0.12);
    }
    masterGain.gain.setValueAtTime(1, now);
  }
}

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 5 — CONTROLLER                                             │
  │  Document §6.3: event handlers + timers that modify model + render  │
  └──────────────────────────────────────────────────────────────────────┘
*/

// ── Clock: advances the playhead every beat ─────────────────────────────
// Document: "function clock() { activeStepIndex = (activeStepIndex+1) % 16; render(); }"
// Document: "setInterval(clock, 1000)"
function clock() {
  activeStepIndex = (activeStepIndex + 1) % 16;

  // Trigger sound for all active steps at this position
  // (In this single-row version, only the step at activeStepIndex triggers)
  if (!mute && selectedSteps[activeStepIndex]) {
    triggerSound(activeStepIndex);
  }

  render();
}

function getBeatInterval() {
  return Math.round(60000 / bpm);  // ms per beat at given BPM
}

// ── Play / Stop ──────────────────────────────────────────────────────────
document.querySelector('#play-stop').onclick = function() {
  getAudioContext(); // ensure context exists

  if (isPlaying) {
    // Stop
    clearInterval(clockTimer);
    clockTimer = null;
    isPlaying = false;
    activeStepIndex = -1; // no step highlighted
    document.querySelector('#play-stop').textContent = '▶ PLAY';
    document.querySelector('#play-stop').classList.remove('playing');
    document.querySelector('#status-text').textContent = 'Stopped';
  } else {
    // Start
    isPlaying = true;
    activeStepIndex = -1;
    clockTimer = setInterval(clock, getBeatInterval());
    document.querySelector('#play-stop').textContent = '■ STOP';
    document.querySelector('#play-stop').classList.add('playing');
    document.querySelector('#status-text').textContent =
      'Playing at ' + bpm + ' BPM';
  }

  render();
};

// ── BPM slider ──────────────────────────────────────────────────────────
// Document §7: "frequency.oninput = function() { osc.frequency.value = this.value }"
// Same pattern applied to BPM control
document.querySelector('#bpm-range').oninput = function() {
  bpm = parseInt(this.value);
  document.querySelector('#bpm-display').textContent = bpm;

  if (isPlaying) {
    // Restart clock with new tempo
    clearInterval(clockTimer);
    clockTimer = setInterval(clock, getBeatInterval());
    document.querySelector('#status-text').textContent =
      'Playing at ' + bpm + ' BPM';
  }
};

// ── Step click: toggle a step on or off ─────────────────────────────────
// Document: "function clickOnStep(data) { ... data.target.children[0].classList.toggle('clicked') }"
// Document: "document.querySelectorAll('.step').forEach(toggleStep)"
function clickOnStep(event) {
  getAudioContext();

  // Get step index from custom attribute
  // Document: "index = Number(data.target.getAttribute('step-number'))"
  var idx = Number(event.currentTarget.getAttribute('step-number'));

  // Modify model
  selectedSteps[idx] = !selectedSteps[idx];

  // Preview sound on click
  if (selectedSteps[idx]) {
    triggerSound(idx);
  }

  // Call render — every model change triggers render()
  // Document: "EVERY TIME WE MODIFY THE MODEL, WE WANT TO CALL RENDER"
  render();
}

// Attach click handler to every step
// Document: "document.querySelectorAll('.step').forEach(function(step) { step.onclick = clickOnStep })"
document.querySelectorAll('.step').forEach(function(step) {
  step.onclick = clickOnStep;
});

// ── Mute icon click ──────────────────────────────────────────────────────
// Document: "document.querySelector('#icon').onclick = function() { ... mute = !mute; render(); }"
document.querySelector('#icon').onclick = function() {
  getAudioContext();

  if (!mute) {
    // Going into mute: backup state
    // Document: "selectedStepsBackup = selectedSteps"
    selectedStepsBackup = selectedSteps.slice(); // copy array
    selectedSteps = Array(16).fill(false);
  } else {
    // Coming out of mute: restore
    // Document: "selectedSteps = selectedStepsBackup"
    selectedSteps = selectedStepsBackup;
    selectedStepsBackup = Array(16).fill(false);
  }

  mute = !mute;
  render(); // Document: "EVERY TIME WE MODIFY THE MODEL, WE WANT TO CALL RENDER"
};

// ── Knob drag interaction (bonus: rotate the line inside the knob) ──────
document.querySelectorAll('.knob').forEach(function(knob) {
  var isDragging = false;
  var startY = 0;
  var currentRotation = -30; // degrees

  knob.addEventListener('mousedown', function(e) {
    isDragging = true;
    startY = e.clientY;
    e.preventDefault();
  });

  document.addEventListener('mousemove', function(e) {
    if (!isDragging) return;
    var delta = startY - e.clientY;
    currentRotation = Math.max(-150, Math.min(150, currentRotation + delta));
    startY = e.clientY;
    knob.querySelector('.line').style.transform =
      'translateX(-50%) rotate(' + currentRotation + 'deg)';
  });

  document.addEventListener('mouseup', function() {
    isDragging = false;
  });
});

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  SECTION 6 — CANVAS OSCILLOSCOPE                                    │
  │  Document §9: "We want to use these things to draw the waveform"    │
  │  requestAnimationFrame loop, analyser.getByteTimeDomainData()       │
  └──────────────────────────────────────────────────────────────────────┘
*/

var canvas = document.querySelector('#oscilloscope');
var ctx = canvas.getContext('2d');

// Size the canvas to its CSS rendered dimensions
function resizeCanvas() {
  canvas.width = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Draw the oscilloscope — called every animation frame
// Document: requestAnimationFrame(drawSamples)
function drawOscilloscope() {
  requestAnimationFrame(drawOscilloscope); // Schedule next frame

  var w = canvas.width;
  var h = canvas.height;

  ctx.clearRect(0, 0, w, h);

  if (!analyser) {
    // No audio yet — draw flat line
    ctx.strokeStyle = '#1a3a2a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    return;
  }

  // Copy audio samples into analyserBuffer
  // Document: "analyser.getByteTimeDomainData(dataArray)"
  analyser.getByteTimeDomainData(analyserBuffer);

  ctx.strokeStyle = '#00ff88';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = '#00ff88';
  ctx.shadowBlur = 4;
  ctx.beginPath();

  // Document: "for(var i=0; i<canvas.width; i++) { ctx.lineTo(i, dataArray[i]); }"
  for (var i = 0; i < analyserBuffer.length; i++) {
    var x = (i / analyserBuffer.length) * w;
    // dataArray values are 0–255, center is 128
    var y = ((analyserBuffer[i] - 128) / 128) * (h / 2) + h / 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }

  ctx.stroke();
  ctx.shadowBlur = 0;
}

drawOscilloscope(); // Start the animation loop

/*
  ┌──────────────────────────────────────────────────────────────────────┐
  │  INITIAL RENDER                                                      │
  │  Document: "render() — call at startup and after every model change" │
  └──────────────────────────────────────────────────────────────────────┘
*/
render();

// Pre-load a simple demo pattern to show the machine is alive
var demoPattern = [0, 4, 8, 12, 2, 6, 10, 14];
demoPattern.forEach(function(i) { selectedSteps[i] = true; });
render();