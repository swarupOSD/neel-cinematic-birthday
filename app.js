/* ==========================================================================
   NEEL'S CINEMATIC BIRTHDAY WEBSITE - CORE APPS ENGINE
   ========================================================================== */

// Global state machine
const AppState = {
    currentScene: 'intro',
    isLoggedIn: false,
    audioInitialized: false,
    cursorX: 0,
    cursorY: 0,
    activeMusicMood: 'intro', // intro | celebration | singer | roast | ex | games | finale
    globalMusicPlaying: false,
    isMusicMutedBySystem: false,
};

/* ==========================================================================
   ADVANCED SYNTHESIZER AUDIO SYSTEM (WEB AUDIO API)
   ========================================================================== */
class AmbientSynth {
    constructor() {
        this.ctx = null;
        this.masterVolume = null;
        this.sequencerInterval = null;
        this.currentStep = 0;
        this.isMuted = false;
        
        // Music progressions per scene
        this.tracks = {
            intro: {
                tempo: 60, // BPM
                chords: [[48, 55, 60, 67], [48, 55, 62, 67], [46, 53, 58, 65], [46, 53, 60, 65]], // Cmaj9 -> Csus2 -> Bbmaj9 -> Bbsus2
                type: 'drone'
            },
            celebration: {
                tempo: 80,
                chords: [[52, 60, 64, 71], [48, 55, 60, 67], [53, 60, 65, 72], [55, 62, 67, 74]], // Eminor7 -> Cmajor7 -> Fmajor7 -> Gmajor7
                type: 'piano'
            },
            singer: {
                tempo: 75,
                chords: [[57, 64, 69, 76], [53, 60, 65, 72], [48, 55, 60, 67], [55, 62, 67, 74]], // Aminor7 -> Fmajor7 -> Cmajor7 -> Gmajor7
                type: 'piano'
            },
            bio: {
                tempo: 62,
                chords: [[45, 52, 57, 64], [41, 48, 53, 60], [43, 50, 55, 62], [40, 47, 52, 59]], // Deep nostalgic bass cello chords
                type: 'cello_ambience'
            },
            timeline: {
                tempo: 68,
                chords: [[48, 55, 60, 64], [50, 57, 62, 66], [48, 55, 60, 64], [53, 57, 60, 65]], // Warm nostalgic pads
                type: 'soft_pads'
            },
            games: {
                tempo: 130,
                chords: [[60, 64, 67, 72], [65, 69, 72, 77], [67, 71, 74, 79], [60, 64, 67, 72]], // Upbeat 8-bit major
                type: 'arcade'
            },
            finale: {
                tempo: 85,
                chords: [[48, 55, 60, 64], [55, 59, 62, 67], [48, 55, 60, 64], [53, 57, 60, 65]], // Giant major chords for Happy Birthday
                type: 'fanfare'
            }
        };
    }
    
    init() {
        if (this.ctx) return;
        
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContextClass();
            
            // Master gain node
            this.masterVolume = this.ctx.createGain();
            this.masterVolume.gain.value = 0.5;
            this.masterVolume.connect(this.ctx.destination);
            
            // this.startSequencer(); // Mute background synthesized arpeggios as requested
            AppState.audioInitialized = true;
            console.log("Web Audio SFX Engine successfully running!");
        } catch (e) {
            console.error("Browser audio initialization failed", e);
        }
    }
    
    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.masterVolume) {
            this.masterVolume.gain.setValueAtTime(this.isMuted ? 0 : 0.4, this.ctx.currentTime);
        }
        return this.isMuted;
    }
    
    crossfadeToMood(newMood) {
        if (!this.ctx || this.isMuted) {
            AppState.activeMusicMood = newMood;
            return;
        }
        
        const now = this.ctx.currentTime;
        this.masterVolume.gain.setValueAtTime(this.masterVolume.gain.value, now);
        this.masterVolume.gain.linearRampToValueAtTime(0, now + 0.3);
        
        setTimeout(() => {
            AppState.activeMusicMood = newMood;
            this.currentStep = 0;
            
            const nextNow = this.ctx.currentTime;
            this.masterVolume.gain.setValueAtTime(0, nextNow);
            this.masterVolume.gain.linearRampToValueAtTime(0.4, nextNow + 0.8);
        }, 300);
    }
    
    // Convert MIDI note number to Frequency
    mToF(midiNote) {
        return 440 * Math.pow(2, (midiNote - 69) / 12);
    }
    
    startSequencer() {
        const stepDuration = 0.5; // step rate in seconds
        
        this.sequencerInterval = setInterval(() => {
            if (!this.ctx || this.isMuted) return;
            if (this.ctx.state === 'suspended') return;
            
            const track = this.tracks[AppState.activeMusicMood];
            if (!track) return;
            
            this.currentStep = (this.currentStep + 1) % 16;
            
            // Core rhythmic chord changes every 4 steps
            const chordIndex = Math.floor(this.currentStep / 4) % track.chords.length;
            const currentChord = track.chords[chordIndex];
            
            const now = this.ctx.currentTime;
            
            if (this.currentStep % 4 === 0) {
                // Play chords
                this.playChordNotes(currentChord, track.type, now);
            }
            
            // Play arpeggiator / beats on sub-steps
            this.playArpeggiator(currentChord, track.type, this.currentStep % 4, now);
            
        }, 320); // ticks every 320ms
    }
    
    playChordNotes(notes, type, time) {
        notes.forEach((note, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterVolume);
            
            // Configure voice properties based on cinematic mood
            if (type === 'drone') {
                osc.type = 'triangle';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(400 + Math.sin(time) * 100, time);
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.08, time + 0.5);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 2.0);
            } 
            else if (type === 'piano') {
                osc.type = 'sine';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(800 - (idx * 100), time);
                
                // Add minor harmonics for realism
                const subOsc = this.ctx.createOscillator();
                subOsc.type = 'triangle';
                subOsc.frequency.value = this.mToF(note) * 2;
                const subGain = this.ctx.createGain();
                subGain.gain.value = 0.02;
                subOsc.connect(subGain);
                subGain.connect(gain);
                subOsc.start(time);
                subOsc.stop(time + 2.5);
                
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.12, time + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 2.2);
            }
            else if (type === 'cello_ambience') {
                osc.type = 'sawtooth';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(250 + Math.sin(time) * 40, time);
                filter.Q.value = 5;
                
                const bodyOsc = this.ctx.createOscillator();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.value = this.mToF(note) * 0.5;
                const bodyGain = this.ctx.createGain();
                bodyGain.gain.value = 0.04;
                bodyOsc.connect(bodyGain);
                bodyGain.connect(gain);
                bodyOsc.start(time);
                bodyOsc.stop(time + 2.5);
                
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.14, time + 0.3);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 2.4);
            }
            else if (type === 'soft_pads') {
                osc.type = 'triangle';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(450 + Math.sin(time * 0.5) * 120, time);
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.12, time + 0.4);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 2.6);
            }
            else if (type === 'arcade') {
                osc.type = 'square';
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(1200, time);
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.05, time + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 0.8);
            }
            else if (type === 'fanfare') {
                osc.type = 'triangle';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1000, time);
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.15, time + 0.1);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 2.5);
            }
            
            osc.frequency.setValueAtTime(this.mToF(note), time);
            osc.start(time);
            osc.stop(time + 3.0);
        });
    }
    
    playArpeggiator(chordNotes, type, step, time) {
        if (type === 'drone') return; // pure drone loop
        
        // High Bell chime/arpeggiator details
        if (type === 'piano' || type === 'soft_pads') {
            if (step === 1 || step === 3) {
                const randomNote = chordNotes[Math.floor(Math.random() * chordNotes.length)] + 12; // octave up
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                
                osc.type = 'sine';
                osc.frequency.value = this.mToF(randomNote);
                
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.04, time + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.6);
                
                osc.connect(gain);
                gain.connect(this.masterVolume);
                
                osc.start(time);
                osc.stop(time + 0.7);
            }
        }
        
        // Fast Savoy beat arpeggios replaced by Soft warm cello pizzicato pluck
        if (type === 'cello_ambience') {
            if (step === 2) {
                const randomNote = chordNotes[Math.floor(Math.random() * chordNotes.length)] + 12;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const filter = this.ctx.createBiquadFilter();
                
                osc.type = 'triangle';
                osc.frequency.value = this.mToF(randomNote);
                filter.type = 'lowpass';
                filter.frequency.value = 350;
                
                gain.gain.setValueAtTime(0, time);
                gain.gain.linearRampToValueAtTime(0.06, time + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
                
                osc.connect(filter);
                filter.connect(gain);
                gain.connect(this.masterVolume);
                
                osc.start(time);
                osc.stop(time + 0.5);
            }
        }
        
        // Retro upbeat arcade chiptune
        if (type === 'arcade') {
            const melody = [0, 4, 7, 12, 7, 4, 12, 16];
            const scaleOffset = melody[step % melody.length];
            const rootNote = chordNotes[0] + 12;
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'square';
            osc.frequency.value = this.mToF(rootNote + scaleOffset);
            
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(0.04, time + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
            
            osc.connect(gain);
            gain.connect(this.masterVolume);
            
            osc.start(time);
            osc.stop(time + 0.2);
        }
        
        // Finale majestic brass melodies
        if (type === 'fanfare' && (step === 1 || step === 2)) {
            // happy birthday notes on high synth
            const birthdayMelody = [60, 60, 62, 60, 65, 64]; // C C D C F E
            const noteIdx = Math.floor(Math.random() * birthdayMelody.length);
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            osc.type = 'sawtooth';
            osc.frequency.value = this.mToF(birthdayMelody[noteIdx]);
            filter.type = 'lowpass';
            filter.frequency.value = 1500;
            
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(0.08, time + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterVolume);
            
            osc.start(time);
            osc.stop(time + 0.5);
        }
    }
    
    // Play standalone sound effects instantly
    playSFX(type, param = null) {
        if (!this.ctx || this.isMuted) return;
        const now = this.ctx.currentTime;
        
        if (type === 'pop') { // high pitch bubble pop
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(1500, now + 0.08);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
            osc.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 0.1);
        } 
        else if (type === 'hit') { // deep crash warning noise
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(50, now + 0.25);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 0.3);
        }
        else if (type === 'combo') { // double synth ding (escalates in pitch with combo counter!)
            const scale = parseInt(param) || 1;
            const pitchFactor = 1.0 + (scale - 1) * 0.12; // pitch climbs by 12% per combo step!
            
            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(880 * pitchFactor, now); // A5
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1318.5 * pitchFactor, now); // E6
            
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
            
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(this.masterVolume);
            
            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 0.5);
            osc2.stop(now + 0.5);
        }
        else if (type === 'mic_chime') { // sweeping upward major bell chord (singer golden mic!)
            const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 E5 G5 C6 arpeggio
            notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.08, now + (i * 0.08));
                gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.08) + 0.5);
                osc.connect(gain);
                gain.connect(this.masterVolume);
                osc.start(now + (i * 0.08));
                osc.stop(now + (i * 0.08) + 0.6);
            });
        }
        else if (type === 'glitch_alarm') { // broccoli impact glitch alarm alert
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(110, now + 0.2);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 0.25);
        }
        else if (type === 'gameover') { // cascading minor chords + GTA low-end bass drop drone!
            const notes = [220, 207.6, 196, 185]; // descending game-over arpeggio
            notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.15, now + (i * 0.15));
                gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.15) + 0.4);
                osc.connect(gain);
                gain.connect(this.masterVolume);
                osc.start(now + (i * 0.15));
                osc.stop(now + (i * 0.15) + 0.5);
            });
            
            // Low-end dramatic minor bass drone
            const droneOsc = this.ctx.createOscillator();
            const droneGain = this.ctx.createGain();
            const lowpass = this.ctx.createBiquadFilter();
            
            droneOsc.type = 'sawtooth';
            droneOsc.frequency.setValueAtTime(55, now); // 55Hz low bass
            lowpass.type = 'lowpass';
            lowpass.frequency.setValueAtTime(120, now);
            
            droneGain.gain.setValueAtTime(0.32, now);
            droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
            
            droneOsc.connect(lowpass);
            lowpass.connect(droneGain);
            droneGain.connect(this.masterVolume);
            
            droneOsc.start(now);
            droneOsc.stop(now + 1.9);
        }
        else if (type === 'fanfare') { // sweeping upward happy blast
            const run = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50]; // C5 to C6 scale
            run.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.1, now + (i * 0.06));
                gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.06) + 0.2);
                osc.connect(gain);
                gain.connect(this.masterVolume);
                osc.start(now + (i * 0.06));
                osc.stop(now + (i * 0.06) + 0.25);
            });
        }
        else if (type === 'robot_voice') {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(130, now);
            osc.frequency.linearRampToValueAtTime(80, now + 0.12);
            osc.frequency.linearRampToValueAtTime(240, now + 0.25);
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(900, now);
            filter.Q.value = 14;
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 0.32);
        }
        else if (type === 'terminal_click') {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = 1700 + Math.random() * 350;
            gain.gain.setValueAtTime(0.015, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
            osc.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 0.035);
        }
        else if (type === 'system_warning') {
            [380, 480].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.05, now + (i * 0.08));
                gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.08) + 0.22);
                osc.connect(gain);
                gain.connect(this.masterVolume);
                osc.start(now + (i * 0.08));
                osc.stop(now + (i * 0.08) + 0.26);
            });
        }
        else if (type === 'transition_sweep') {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(80, now);
            osc.frequency.exponentialRampToValueAtTime(850, now + 2.8);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(150, now);
            filter.frequency.exponentialRampToValueAtTime(2200, now + 2.5);
            filter.Q.value = 10;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.18, now + 0.5);
            gain.gain.linearRampToValueAtTime(0.18, now + 2.4);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterVolume);
            osc.start(now);
            osc.stop(now + 3.1);
        }
    }
}

// Global Synthesizer instance
const SynthInstance = new AmbientSynth();

/* ==========================================================================
   HIGH-PERFORMANCE VISUAL PHYSICS LAYER (CANVAS)
   ========================================================================== */
class CinematicGraphics {
    constructor() {
        this.bgCanvas = document.getElementById('background-canvas');
        this.fxCanvas = document.getElementById('overlay-effects-canvas');
        this.bgCtx = this.bgCanvas ? this.bgCanvas.getContext('2d') : null;
        this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext('2d') : null;
        
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        
        this.stars = [];
        this.rainDrops = [];
        this.fireworks = [];
        this.confetti = [];
        this.balloons = [];
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        this.initStars();
    }
    
    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        
        if (this.bgCanvas) {
            this.bgCanvas.width = this.width;
            this.bgCanvas.height = this.height;
        }
        if (this.fxCanvas) {
            this.fxCanvas.width = this.width;
            this.fxCanvas.height = this.height;
        }
    }
    
    initStars() {
        this.stars = [];
        for (let i = 0; i < 90; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                radius: 0.8 + Math.random() * 1.5,
                alpha: 0.2 + Math.random() * 0.8,
                speed: 0.1 + Math.random() * 0.2,
                pulseSpeed: 0.01 + Math.random() * 0.02
            });
        }
    }
    
    // Trigger heavy birthday firework explosions
    spawnFirework(x, y, color = null) {
        const colors = ['#ff2d55', '#00f3ff', '#ffb800', '#b026ff', '#39ff14', '#ffffff'];
        const chosenColor = color || colors[Math.floor(Math.random() * colors.length)];
        
        // Create 45 particle sparks
        const particles = [];
        for (let i = 0; i < 45; i++) {
            const angle = Math.random() * Math.PI * 2;
            const velocity = 2 + Math.random() * 7;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,
                alpha: 1,
                decay: 0.012 + Math.random() * 0.015,
                radius: 1.5 + Math.random() * 3
            });
        }
        
        this.fireworks.push({
            particles: particles,
            color: chosenColor
        });
    }
    
    // Spawn floating birthday helium balloons
    spawnBalloonStream(count = 12) {
        const colors = ['#ff2d55', '#00f3ff', '#ffb800', '#b026ff', '#39ff14'];
        for (let i = 0; i < count; i++) {
            const radius = 15 + Math.random() * 20;
            const x = Math.random() * this.width;
            this.balloons.push({
                x: x,
                y: this.height + radius * 3 + (i * 40),
                radius: radius,
                color: colors[Math.floor(Math.random() * colors.length)],
                speed: 0.8 + Math.random() * 1.5,
                angle: Math.random() * 100,
                wiggle: 0.5 + Math.random() * 1
            });
        }
    }
    
    // Trigger rainbow confetti spray
    spawnConfettiRain(count = 70) {
        const colors = ['#ff2d55', '#00f3ff', '#ffb800', '#b026ff', '#39ff14', '#ff7300', '#ff00ff'];
        for (let i = 0; i < count; i++) {
            this.confetti.push({
                x: Math.random() * this.width,
                y: -20 - (Math.random() * 200),
                width: 5 + Math.random() * 8,
                height: 10 + Math.random() * 10,
                color: colors[Math.floor(Math.random() * colors.length)],
                speedY: 1.5 + Math.random() * 3,
                speedX: -1 + Math.random() * 2,
                rotation: Math.random() * Math.PI,
                rotSpeed: 0.02 + Math.random() * 0.06
            });
        }
    }
    
    // Spawn custom emoji explosion particles (Memes for Roast mode)
    spawnEmojiExplosion(x, y, count = 20) {
        const emojis = ['💀', '😭', '🔥'];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.5 + Math.random() * 7;
            const chosenEmoji = emojis[Math.floor(Math.random() * emojis.length)];
            this.confetti.push({
                x: x,
                y: y,
                width: 22 + Math.random() * 22, // font size
                height: 22 + Math.random() * 22,
                color: '#ffffff',
                speedY: Math.sin(angle) * speed,
                speedX: Math.cos(angle) * speed,
                rotation: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 0.14,
                isEmoji: true,
                text: chosenEmoji
            });
        }
    }
    
    initRain() {
        this.rainDrops = [];
        for (let i = 0; i < 110; i++) {
            this.rainDrops.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                length: 12 + Math.random() * 15,
                speed: 8 + Math.random() * 7,
                opacity: 0.1 + Math.random() * 0.3
            });
        }
    }
    
    tick() {
        // 1. Draw Starry/Particle Background canvas
        if (this.bgCtx) {
            this.bgCtx.clearRect(0, 0, this.width, this.height);
            this.bgCtx.fillStyle = '#060609';
            this.bgCtx.fillRect(0, 0, this.width, this.height);
            
            this.stars.forEach(star => {
                star.y -= star.speed;
                star.alpha += Math.sin(star.y * star.pulseSpeed) * 0.05;
                if (star.y < -5) {
                    star.y = this.height + 5;
                    star.x = Math.random() * this.width;
                }
                
                // Star glow drawing
                this.bgCtx.save();
                this.bgCtx.globalAlpha = Math.max(0.1, Math.min(1, star.alpha));
                this.bgCtx.fillStyle = '#ffffff';
                this.bgCtx.beginPath();
                this.bgCtx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
                this.bgCtx.fill();
                this.bgCtx.restore();
            });
        }
        
        // 2. Draw Dynamic Layer overlays (Fireworks, Rain, Confetti, Balloons)
        if (this.fxCtx) {
            this.fxCtx.clearRect(0, 0, this.width, this.height);
            
            // Draw rain overlay (Ex archive only)
            if (AppState.activeMusicMood === 'ex') {
                if (this.rainDrops.length === 0) this.initRain();
                
                this.fxCtx.strokeStyle = 'rgba(174, 219, 255, 0.4)';
                this.fxCtx.lineWidth = 1.2;
                
                this.rainDrops.forEach(drop => {
                    drop.y += drop.speed;
                    drop.x -= drop.speed * 0.1; // slanting rain
                    
                    if (drop.y > this.height) {
                        drop.y = -20;
                        drop.x = Math.random() * this.width;
                    }
                    
                    this.fxCtx.save();
                    this.fxCtx.globalAlpha = drop.opacity;
                    this.fxCtx.beginPath();
                    this.fxCtx.moveTo(drop.x, drop.y);
                    this.fxCtx.lineTo(drop.x - drop.length * 0.1, drop.y + drop.length);
                    this.fxCtx.stroke();
                    this.fxCtx.restore();
                });
            } else {
                this.rainDrops = []; // Wipe rain if not on ex page
            }
            
            // Draw floating helium balloons
            for (let i = this.balloons.length - 1; i >= 0; i--) {
                const b = this.balloons[i];
                b.y -= b.speed;
                b.angle += 0.02;
                const wiggleX = Math.sin(b.angle) * b.wiggle;
                b.x += wiggleX;
                
                if (b.y < -b.radius * 2) {
                    this.balloons.splice(i, 1);
                    continue;
                }
                
                this.fxCtx.save();
                this.fxCtx.shadowBlur = 10;
                this.fxCtx.shadowColor = b.color;
                this.fxCtx.fillStyle = b.color;
                
                // Balloon body
                this.fxCtx.beginPath();
                this.fxCtx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
                this.fxCtx.fill();
                
                // Knot string
                this.fxCtx.fillStyle = 'rgba(255,255,255,0.4)';
                this.fxCtx.beginPath();
                this.fxCtx.moveTo(b.x - 3, b.y + b.radius);
                this.fxCtx.lineTo(b.x + 3, b.y + b.radius);
                this.fxCtx.lineTo(b.x, b.y + b.radius + 6);
                this.fxCtx.closePath();
                this.fxCtx.fill();
                
                // Hanging wavy string
                this.fxCtx.strokeStyle = 'rgba(255,255,255,0.2)';
                this.fxCtx.lineWidth = 1.5;
                this.fxCtx.beginPath();
                this.fxCtx.moveTo(b.x, b.y + b.radius + 6);
                this.fxCtx.quadraticCurveTo(b.x + Math.sin(b.angle * 2) * 5, b.y + b.radius + 20, b.x, b.y + b.radius + 40);
                this.fxCtx.stroke();
                
                this.fxCtx.restore();
            }
            
            // Draw Falling Confetti & Emojis
            for (let i = this.confetti.length - 1; i >= 0; i--) {
                const c = this.confetti[i];
                c.y += c.speedY;
                c.x += c.speedX + Math.sin(c.y * 0.05) * 0.5;
                c.rotation += c.rotSpeed;
                
                // Allow slightly wider bounds for explosive bursts
                if (c.y > this.height + 40 || c.y < -40 || c.x < -40 || c.x > this.width + 40) {
                    this.confetti.splice(i, 1);
                    continue;
                }
                
                this.fxCtx.save();
                this.fxCtx.translate(c.x, c.y);
                this.fxCtx.rotate(c.rotation);
                if (c.isEmoji) {
                    this.fxCtx.font = `${c.width}px Outfit, sans-serif`;
                    this.fxCtx.textAlign = 'center';
                    this.fxCtx.textBaseline = 'middle';
                    this.fxCtx.fillText(c.text, 0, 0);
                } else {
                    this.fxCtx.fillStyle = c.color;
                    this.fxCtx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);
                }
                this.fxCtx.restore();
            }
            
            // Draw Firework Sparks
            for (let i = this.fireworks.length - 1; i >= 0; i--) {
                const fw = this.fireworks[i];
                let activeSparks = 0;
                
                fw.particles.forEach(p => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.05; // gravity pulls sparks down
                    p.alpha -= p.decay;
                    
                    if (p.alpha > 0) {
                        activeSparks++;
                        this.fxCtx.save();
                        this.fxCtx.globalAlpha = p.alpha;
                        this.fxCtx.shadowBlur = 10;
                        this.fxCtx.shadowColor = fw.color;
                        this.fxCtx.fillStyle = fw.color;
                        
                        this.fxCtx.beginPath();
                        this.fxCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                        this.fxCtx.fill();
                        this.fxCtx.restore();
                    }
                });
                
                if (activeSparks === 0) {
                    this.fireworks.splice(i, 1);
                }
            }
        }
        
        requestAnimationFrame(() => this.tick());
    }
}

// Global graphics driver
let VisualEngine;

/* ==========================================================================
   CINEMATIC SPA SCENE MANAGER
   ========================================================================== */
function transitionToScene(sceneId, musicMood = null) {
    const prevScene = document.getElementById(`scene-${AppState.currentScene}`);
    const nextScene = document.getElementById(`scene-${sceneId}`);
    
    if (!nextScene) return;
    
    // Auto-pause Chapter 4 audio when transitioning away from singer scene!
    const singerAudio = document.getElementById('music-journey-audio');
    if (singerAudio && AppState.currentScene === 'singer' && sceneId !== 'singer') {
        singerAudio.pause();
        const singerPlayToggle = document.getElementById('play-toggle');
        if (singerPlayToggle) singerPlayToggle.innerHTML = '<i class="fas fa-play"></i>';
        document.querySelector('.waves-container')?.classList.remove('music-playing');
        document.getElementById('audio-player-hub')?.classList.remove('music-playing');
    }

    // Auto-pause global background soundtrack when ENTERING Chapter 4 (singer scene)
    const globalBgAudio = document.getElementById('global-bg-audio');
    if (globalBgAudio) {
        if (sceneId === 'singer') {
            globalBgAudio.pause();
        }
        // Auto-resume global background soundtrack when LEAVING Chapter 4 (singer scene)
        else if (AppState.currentScene === 'singer' && sceneId !== 'singer') {
            globalBgAudio.play().then(() => {
                AppState.globalMusicPlaying = true;
            }).catch(err => {
                console.log("Background MP3 auto-resume was blocked or aborted:", err);
            });
        }
    }
    
    // 1. Show the Hacking Loader overlay
    const loaderOverlay = document.getElementById('cinematic-loader-overlay');
    const loaderText = document.getElementById('loader-status-text');
    const loaderFill = document.getElementById('loader-percentage-fill');
    const loaderNum = document.getElementById('loader-percent-num');
    
    if (loaderOverlay) {
        loaderOverlay.classList.add('active');
    }
    
    // Hide active buttons of incoming scenes by default
    hideContinueButton(sceneId);
    
    // 2. Play synthesized sweeping low-pass resonance riser
    SynthInstance.playSFX('transition_sweep');
    
    // 3. Initiate sound loop crossfading midway through loading (sync delay)
    if (musicMood) {
        setTimeout(() => {
            SynthInstance.crossfadeToMood(musicMood);
        }, 1300);
    }
    
    // 4. Tick loading percentages (0% -> 100% over 2.8s)
    let loaderProgress = 0;
    const loadingSubtitles = [
        "Switching emotional universe...",
        "Initializing next chapter...",
        "Please wait... emotional damage processing 😭",
        "Recovering legendary footage...",
        "Decrypting personal memories...",
        "Compiling main character status files..."
    ];
    
    const loaderTimer = setInterval(() => {
        loaderProgress += 1;
        
        if (loaderFill) loaderFill.style.width = `${loaderProgress}%`;
        if (loaderNum) loaderNum.textContent = `${loaderProgress}%`;
        
        if (loaderText) {
            const labelIdx = Math.floor((loaderProgress / 100) * loadingSubtitles.length);
            const chosenText = loadingSubtitles[Math.min(loadingSubtitles.length - 1, labelIdx)];
            loaderText.innerHTML = `> ${chosenText} <span class="terminal-cursor">|</span>`;
        }
        
        if (loaderProgress >= 100) {
            clearInterval(loaderTimer);
            
            // Screen shake glitch Complete indicator
            document.body.classList.add('screen-glitch');
            setTimeout(() => document.body.classList.remove('screen-glitch'), 450);
            
            // Deactivate previous container
            if (prevScene) {
                prevScene.classList.remove('active');
                prevScene.style.display = 'none';
            }
            
            // Smoothen transitions by fading loader overlay out
            setTimeout(() => {
                if (loaderOverlay) {
                    loaderOverlay.classList.remove('active');
                }
                
                nextScene.style.display = 'flex';
                nextScene.offsetHeight; // force reflow
                nextScene.classList.add('active');
                AppState.currentScene = sceneId;
                
                // Update Dot widgets in Top HUD
                updateNavigationDotHUD();
                
                // 5. Trigger scene specific setup intervals & delays for Continue button reveals!
                triggerScenePerformanceTimings(sceneId);
                
            }, 300);
        }
    }, 28);
}

// Cinematic helpers to hide/show buttons based on pacing
function hideContinueButton(sceneId) {
    const btnMap = {
        'birthday-blast': 'btn-celebrate-continue',
        'gallery': 'btn-gallery-continue',
        'singer': 'btn-singer-continue',
        'photo-bio': 'btn-bio-continue',
        'timeline': 'btn-timeline-continue',
        'games': 'btn-games-continue'
    };
    const btnId = btnMap[sceneId];
    if (btnId) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.classList.remove('show');
        }
    }
}

function showContinueButton(sceneId) {
    const btnMap = {
        'birthday-blast': 'btn-celebrate-continue',
        'gallery': 'btn-gallery-continue',
        'singer': 'btn-singer-continue',
        'photo-bio': 'btn-bio-continue',
        'timeline': 'btn-timeline-continue',
        'games': 'btn-games-continue'
    };
    const btnId = btnMap[sceneId];
    if (btnId) {
        const btn = document.getElementById(btnId);
        if (btn) {
            // Smoothly translate fade in
            btn.classList.add('show');
            // Play combo chime to alert user to continue
            SynthInstance.playSFX('combo');
        }
    }
}

// Scene-specific setups and timings for the documentary feel
function triggerScenePerformanceTimings(sceneId) {
    if (sceneId === 'birthday-blast') {
        triggerCelebrationExplosions();
        // Reveal continue button after 8.0 seconds of celebration fireworks and caption fades
        setTimeout(() => {
            if (AppState.currentScene === 'birthday-blast') {
                showContinueButton('birthday-blast');
            }
        }, 8000);
    }
    else if (sceneId === 'gallery') {
        // Zoom polaroid cards in staggered delay
        const polaroids = document.querySelectorAll('.memory-polaroid');
        polaroids.forEach((card, idx) => {
            card.style.opacity = '0';
            card.style.transform = `scale(0.8) rotate(${card.style.getPropertyValue('--rot')})`;
            card.style.transition = 'all 1s cubic-bezier(0.25, 1, 0.5, 1)';
            setTimeout(() => {
                card.style.opacity = '1';
                card.style.transform = `scale(1) rotate(${card.style.getPropertyValue('--rot')})`;
            }, idx * 450);
        });
        
        // Stagger complete + 4.5 seconds of viewing breathing space
        setTimeout(() => {
            if (AppState.currentScene === 'gallery') {
                showContinueButton('gallery');
            }
        }, 6500);
    }
    else if (sceneId === 'singer') {
        // Unlocking is controlled exclusively by video or ambient track completion in setupSingerJourney()!
    }
    else if (sceneId === 'photo-bio') {
        // Automatically start the first photo scan to give immediate visual feedback on enter!
        setTimeout(() => {
            if (AppState.currentScene === 'photo-bio') {
                scanMemoryPhoto('images/1.jpeg', 0);
            }
        }, 1200);
        
        // Let the user skip/continue after 10.0 seconds of photo scanning
        setTimeout(() => {
            if (AppState.currentScene === 'photo-bio') {
                showContinueButton('photo-bio');
            }
        }, 10000);
    }
    else if (sceneId === 'timeline') {
        // Smooth slide-in timeline cards
        const cards = document.querySelectorAll('.timeline-card');
        cards.forEach((card, idx) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(30px)';
            card.style.transition = 'all 1s ease';
            setTimeout(() => {
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, idx * 600);
        });
        
        setTimeout(() => {
            if (AppState.currentScene === 'timeline') {
                showContinueButton('timeline');
            }
        }, 7000);
    }
    else if (sceneId === 'games') {
        if (window.arcadeGameManager) {
            window.arcadeGameManager.selectGame('balloon');
        }
        // Show exit continue button after 16.0s of gaming fun
        setTimeout(() => {
            if (AppState.currentScene === 'games') {
                showContinueButton('games');
            }
        }, 16000);
    }
}

// Navigation DOT highlight updates
function updateNavigationDotHUD() {
    const dots = document.querySelectorAll('.hud-chapter-dot');
    const label = document.getElementById('hud-chapter-label');
    
    const labelNames = {
        'birthday-blast': "Chapter 1: The Blast 🎉",
        'gallery': "Chapter 2: Memory Archive 📸",
        'singer': "Chapter 3: Music Journey 🎤",
        'photo-bio': "Chapter 4: AI Bio Analysis 📖",
        'timeline': "Chapter 5: Journey Timeline 📅",
        'games': "Chapter 6: Arcade Game Zone 🎮",
        'cake-cutting': "Chapter 7: Final Blow 🎂🔥"
    };
    
    if (label) {
        label.textContent = labelNames[AppState.currentScene] || "Neel's Story 🎬";
    }
    
    dots.forEach(dot => {
        const target = dot.getAttribute('data-scene');
        if (target === AppState.currentScene) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
}

function triggerCelebrationExplosions() {
    // Initial blast spray
    if (VisualEngine) {
        VisualEngine.spawnConfettiRain(80);
        VisualEngine.spawnBalloonStream(14);
        
        // staggered fireworks
        for (let i = 0; i < 6; i++) {
            setTimeout(() => {
                if (AppState.currentScene === 'birthday-blast') {
                    const rndX = 100 + Math.random() * (window.innerWidth - 200);
                    const rndY = 100 + Math.random() * (window.innerHeight - 300);
                    VisualEngine.spawnFirework(rndX, rndY);
                    SynthInstance.playSFX('combo');
                }
            }, 500 + i * 800);
        }
    }
}

/* ==========================================================================
   AI PHOTO MOOD SCANNING & STORY GENERATION (PAGE 5)
   ========================================================================== */
const quantumBioData = [
    {
        title: "CHOTO BELER CREATIVE ENERGY",
        story: "Choto bela thekei creative energy ta visible chilo 😭. Class er last bench e table tap kore rhythm banano r school lunchbox uhao kore deya chilo tar nitya-diner signature cover story! Pura acoustic main character energy chilo born identity! 🔥"
    },
    {
        title: "LEGENDARY BOND & DEEP MEMORIES",
        story: "Smile ta funny holeo memory gula deeply emotional 💔. Bepar ta hoito simple chilo, kintu tor bonding e emon ekta dynamic chord chilo je classroom corners thekei tor late night feels locked hoye gelo! Bondhutto ta literal legendary! 🔥"
    },
    {
        title: "SINGER cover & ARTIST VIBES",
        story: "Music, friendship, memories — sob kichu mile ekta legendary artist build hoyeche! 🎤 Cover updates e standard 100% emotional vibes loaded, Arijit cover chords decoding is absolute perfection covers coverage status check! 🔥"
    }
];

let typingBioTimer = null;
let currentActiveBioIndex = -1;

function scanMemoryPhoto(imgSrc, index) {
    if (AppState.currentScene !== 'photo-bio') return;
    
    // Prevent double clicking identical index running sweeps
    if (currentActiveBioIndex === index && document.getElementById('scanner-viewport').classList.contains('scanning')) {
        return;
    }
    
    currentActiveBioIndex = index;
    
    const viewport = document.getElementById('scanner-viewport');
    const mainImg = document.getElementById('scanned-image-view');
    const statusLabel = document.getElementById('analysis-status-label');
    const fill = document.getElementById('analysis-progress-fill');
    
    const bioTitle = document.getElementById('analysis-title');
    const bioText = document.getElementById('analysis-text');
    
    // Stagger selector active classes
    const thumbs = document.querySelectorAll('.scanner-thumbnail');
    thumbs.forEach((t, i) => {
        if (i === index) t.classList.add('active');
        else t.classList.remove('active');
    });
    
    // 1. Trigger scanning alarm
    SynthInstance.playSFX('system_warning');
    if (viewport) viewport.classList.add('scanning');
    if (statusLabel) statusLabel.textContent = "量子 QUANTUM MOOD SCANNING...";
    
    // Reset bio texts temporarily
    if (bioTitle) bioTitle.textContent = "SCANNING ARCHIVES...";
    if (bioText) bioText.textContent = "Decrypting structural emotional pixels... Analyzing facial features, color balance, and vocal harmony ratios... Please hold...";
    
    // 2. Slow incremental loading fill (0% -> 100% over 2.2s)
    let fillProgress = 0;
    if (fill) fill.style.width = '0%';
    
    if (typingBioTimer) clearInterval(typingBioTimer);
    
    const fillInterval = setInterval(() => {
        fillProgress += 5;
        if (fill) fill.style.width = `${fillProgress}%`;
        
        if (fillProgress >= 100) {
            clearInterval(fillInterval);
            
            // 3. Scan complete! Trigger results Typewriter
            if (viewport) viewport.classList.remove('scanning');
            if (statusLabel) statusLabel.textContent = "DECRYPTION COMPLETE. SECURE 200";
            
            // Swap image
            if (mainImg) {
                mainImg.src = imgSrc;
                mainImg.style.display = 'block';
                const blurBg = document.getElementById('scanner-blur-bg');
                if (blurBg) {
                    blurBg.style.backgroundImage = `url('${imgSrc}')`;
                }
                if (mainImg.nextElementSibling) {
                    mainImg.nextElementSibling.style.display = 'none';
                }
            }
            
            // Trigger sound effects chimes
            SynthInstance.playSFX('mic_chime');
            
            // Screen shake
            document.body.classList.add('screen-glitch');
            setTimeout(() => document.body.classList.remove('screen-glitch'), 400);
            
            // Fire sparks centered in scanner viewport
            if (VisualEngine) {
                const scannerRect = viewport.getBoundingClientRect();
                const sX = scannerRect.left + scannerRect.width / 2;
                const sY = scannerRect.top + scannerRect.height / 2;
                VisualEngine.spawnEmojiExplosion(sX, sY, 18);
            }
            
            // Typewriter the AI Bio card
            const bioData = quantumBioData[index];
            if (bioTitle) bioTitle.textContent = bioData.title;
            if (bioText) bioText.textContent = "";
            
            let charIndex = 0;
            const targetStory = bioData.story;
            
            const typeStoryChar = () => {
                if (AppState.currentScene !== 'photo-bio' || currentActiveBioIndex !== index) return;
                
                if (charIndex < targetStory.length) {
                    bioText.textContent += targetStory[charIndex];
                    charIndex++;
                    SynthInstance.playSFX('terminal_click');
                    
                    // Delay
                    typingBioTimer = setTimeout(typeStoryChar, 25 + Math.random() * 20);
                } else {
                    // Typewriter done. Reveal Continue Button
                    showContinueButton('photo-bio');
                    
                    // Alarm robot voice standard chime
                    SynthInstance.playSFX('robot_voice');
                }
            };
            
            typeStoryChar();
        }
    }, 110); // fills in 22 steps (~2.4s)
}

/* ==========================================================================
   SINGER JOURNEY SPOTLIGHT & LYRICS SCROLLER
   ========================================================================== */
const MockLyrics = [
    "Abar jigesh koro tor gan gula kemon? 🎤",
    "Tor voice ta literally late night feels 😭",
    "Mic dhorlei pura vibe change hoye jai 🔥",
    "Headphone on korlei emotional mode active 💔",
    "Stage e uthlei pura hero entry lage 💀"
];
let currentLyricIdx = 0;

function setupSingerJourney() {
    const scroller = document.getElementById('lyrics-scroller');
    const playToggle = document.getElementById('play-toggle');
    const trackBar = document.getElementById('track-bar');
    const progress = document.getElementById('track-progress');
    const curTimeLabel = document.getElementById('cur-time');
    const totTimeLabel = document.getElementById('tot-time');
    const container = document.getElementById('scene-singer');
    const unlockTip = document.getElementById('video-unlock-tip');
    
    // Multi-track local variables
    const audio = document.getElementById('music-journey-audio');
    const trackBadge = document.getElementById('track-number-badge');
    const trackTitle = document.getElementById('audio-track-title');
    const trackFile = document.getElementById('audio-track-file');
    const playerHub = document.getElementById('audio-player-hub');
    
    const prevBtn = document.getElementById('player-prev');
    const nextBtn = document.getElementById('player-next');
    
    const playlist = [
        { title: "Neel's Acoustic Cover 1 🎤", file: "audio/1.aac" },
        { title: "Neel's Acoustic Cover 2 🎤", file: "audio/2.aac" }
    ];
    let activeTrackIdx = 0;
    let trackPlaying = false;

    // Coexistence volume manager for Synth vs Vocals
    const fadeAmbientSynth = (fadeOut) => {
        if (SynthInstance && SynthInstance.ctx && SynthInstance.masterVolume && !SynthInstance.isMuted) {
            const now = SynthInstance.ctx.currentTime;
            SynthInstance.masterVolume.gain.setValueAtTime(SynthInstance.masterVolume.gain.value, now);
            if (fadeOut) {
                // Dim down background procedure chords to 4% volume
                SynthInstance.masterVolume.gain.linearRampToValueAtTime(0.04, now + 1.2);
            } else {
                // Restore background chords back to 40% volume
                SynthInstance.masterVolume.gain.linearRampToValueAtTime(0.4, now + 1.2);
            }
        }
    };

    // Main loader utility
    const loadTrack = (idx, autoPlay = false) => {
        if (idx < 0) idx = playlist.length - 1;
        if (idx >= playlist.length) idx = 0;
        
        activeTrackIdx = idx;
        const track = playlist[activeTrackIdx];
        
        if (audio) {
            audio.src = track.file;
            audio.load();
        }
        
        if (trackBadge) trackBadge.textContent = `TRACK ${activeTrackIdx + 1} OF ${playlist.length}`;
        if (trackTitle) trackTitle.textContent = track.title;
        if (trackFile) trackFile.textContent = track.file;
        
        if (progress) progress.style.width = '0%';
        if (curTimeLabel) curTimeLabel.textContent = '0:00';
        
        // Reset lyric index to first
        currentLyricIdx = 0;
        if (scroller) {
            scroller.style.transform = `translateY(40px)`;
        }
        const activeLines = document.querySelectorAll('.lyrics-line');
        activeLines.forEach((line, i) => {
            if (i === 0) line.classList.add('active');
            else line.classList.remove('active');
        });

        if (autoPlay && audio) {
            audio.play().then(() => {
                trackPlaying = true;
                if (playToggle) playToggle.innerHTML = '<i class="fas fa-pause"></i>';
                document.querySelector('.waves-container')?.classList.add('music-playing');
                playerHub?.classList.add('music-playing');
                
                fadeAmbientSynth(true);
            }).catch(err => {
                console.log("Audio autoplay failed/blocked:", err);
            });
        } else {
            trackPlaying = false;
            if (playToggle) playToggle.innerHTML = '<i class="fas fa-play"></i>';
            document.querySelector('.waves-container')?.classList.remove('music-playing');
            playerHub?.classList.remove('music-playing');
        }
    };

    // Spotlight cursor tracking mouse movements
    if (container) {
        container.addEventListener('mousemove', (e) => {
            const rect = container.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            container.style.setProperty('--mouse-x', `${x}px`);
            container.style.setProperty('--mouse-y', `${y}px`);
        });
        
        container.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                const rect = container.getBoundingClientRect();
                const x = e.touches[0].clientX - rect.left;
                const y = e.touches[0].clientY - rect.top;
                
                container.style.setProperty('--mouse-x', `${x}px`);
                container.style.setProperty('--mouse-y', `${y}px`);
            }
        });
    }

    // Dynamic Lyrics HTML generation
    if (scroller) {
        scroller.innerHTML = MockLyrics.map((line, idx) => `
            <div class="lyrics-line" id="lyric-${idx}">${line}</div>
        `).join('');
        
        document.getElementById(`lyric-0`)?.classList.add('active');
    }

    // Load first track on init without autoplaying
    if (audio) {
        loadTrack(0, false);
    }

    // Toggle Play/Pause click handlers
    if (playToggle && audio) {
        playToggle.addEventListener('click', () => {
            if (audio.paused) {
                audio.play().then(() => {
                    trackPlaying = true;
                    playToggle.innerHTML = '<i class="fas fa-pause"></i>';
                    document.querySelector('.waves-container')?.classList.add('music-playing');
                    playerHub?.classList.add('music-playing');
                    fadeAmbientSynth(true);
                }).catch(e => console.error("Audio playback error:", e));
            } else {
                audio.pause();
                trackPlaying = false;
                playToggle.innerHTML = '<i class="fas fa-play"></i>';
                document.querySelector('.waves-container')?.classList.remove('music-playing');
                playerHub?.classList.remove('music-playing');
                fadeAmbientSynth(false);
            }
        });
    }

    // Previous / Next button listeners
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            SynthInstance.playSFX('pop');
            loadTrack(activeTrackIdx - 1, true);
        });
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            SynthInstance.playSFX('pop');
            loadTrack(activeTrackIdx + 1, true);
        });
    }

    // Audio Metadata Loaded Time clocks sync
    if (audio) {
        audio.addEventListener('loadedmetadata', () => {
            const duration = audio.duration || 0;
            const totMin = Math.floor(duration / 60);
            const totSec = Math.floor(duration % 60).toString().padStart(2, '0');
            if (totTimeLabel) totTimeLabel.textContent = `${totMin}:${totSec}`;
        });

        // Time updates for timeline progress & scrolling lyrics
        audio.addEventListener('timeupdate', () => {
            const currentTime = audio.currentTime;
            const duration = audio.duration || 0;
            
            if (duration > 0) {
                const pct = (currentTime / duration) * 100;
                if (progress) progress.style.width = `${pct}%`;
                
                const curMin = Math.floor(currentTime / 60);
                const curSec = Math.floor(currentTime % 60).toString().padStart(2, '0');
                if (curTimeLabel) curTimeLabel.textContent = `${curMin}:${curSec}`;
                
                const totMin = Math.floor(duration / 60);
                const totSec = Math.floor(duration % 60).toString().padStart(2, '0');
                if (totTimeLabel) totTimeLabel.textContent = `${totMin}:${totSec}`;
                
                // Scrolling lyrics sync with progress timeline
                const lyricStep = Math.min(MockLyrics.length - 1, Math.floor((currentTime / duration) * MockLyrics.length));
                if (lyricStep !== currentLyricIdx) {
                    document.getElementById(`lyric-${currentLyricIdx}`)?.classList.remove('active');
                    currentLyricIdx = lyricStep;
                    const targetLine = document.getElementById(`lyric-${currentLyricIdx}`);
                    if (targetLine) {
                        targetLine.classList.add('active');
                        if (scroller) {
                            // Scroll step using 40px offsets centered at 40px vertical offset
                            scroller.style.transform = `translateY(${40 - currentLyricIdx * 40}px)`;
                        }
                    }
                    SynthInstance.playSFX('combo');
                }
            }
        });

        // Track ended callbacks to unlock Next Chapter button
        audio.addEventListener('ended', () => {
            trackPlaying = false;
            if (playToggle) playToggle.innerHTML = '<i class="fas fa-play"></i>';
            document.querySelector('.waves-container')?.classList.remove('music-playing');
            playerHub?.classList.remove('music-playing');
            fadeAmbientSynth(false);
            
            // Release the continues lock!
            showContinueButton('singer');
            if (unlockTip) {
                unlockTip.innerHTML = "✓ SOUNDTRACK COMPLETED. NEXT CHAPTER UNLOCKED! 🔥";
                unlockTip.style.setProperty('color', 'var(--neon-cyan)', 'important');
            }
            SynthInstance.playSFX('fanfare');
        });
    }

    // Responsive timeline touch & drag seeking logic
    if (trackBar && audio) {
        const seekAction = (e) => {
            const rect = trackBar.getBoundingClientRect();
            const clientX = e.clientX || (e.touches && e.touches[0].clientX);
            if (clientX === undefined) return;
            const clickX = clientX - rect.left;
            const pct = Math.max(0, Math.min(1, clickX / rect.width));
            
            if (audio.duration) {
                audio.currentTime = pct * audio.duration;
                if (progress) progress.style.width = `${pct * 100}%`;
            }
        };
        
        trackBar.addEventListener('click', seekAction);
        
        let isSeekingDragging = false;
        trackBar.addEventListener('touchstart', (e) => {
            isSeekingDragging = true;
            seekAction(e);
        }, { passive: true });
        
        trackBar.addEventListener('touchmove', (e) => {
            if (isSeekingDragging) {
                seekAction(e);
            }
        }, { passive: true });
        
        window.addEventListener('touchend', () => {
            isSeekingDragging = false;
        });
    }
}

/* ==========================================================================
   CAKE SCENE INTERACTION & FINALE
   ========================================================================== */
function setupCakeCuttingScene() {
    const candleFlame = document.getElementById('candle-flame');
    const cakeBtn = document.getElementById('cake-interaction-btn');
    const finalOverlay = document.getElementById('final-emotional-msg');
    
    if (cakeBtn) {
        cakeBtn.addEventListener('click', () => {
            if (cakeBtn.classList.contains('blown')) return;
            
            // 1. Blow flame out
            if (candleFlame) candleFlame.classList.add('blown-out');
            
            // 2. Synthesize smoke float particles
            const candle = document.getElementById('candle-wick');
            const rect = candle.getBoundingClientRect();
            const smokeX = rect.left + rect.width / 2;
            const smokeY = rect.top;
            
            for (let i = 0; i < 8; i++) {
                setTimeout(() => {
                    const smoke = document.createElement('div');
                    smoke.className = 'smoke-particle';
                    smoke.style.left = `${smokeX}px`;
                    smoke.style.top = `${smokeY}px`;
                    smoke.style.setProperty('--rnd-x', `${(Math.random() - 0.5) * 30}px`);
                    document.body.appendChild(smoke);
                    setTimeout(() => smoke.remove(), 1200);
                }, i * 100);
            }
            
            // 3. Play sound effects
            SynthInstance.playSFX('fanfare');
            
            // 4. Glitch/Explosion visual styling
            document.body.classList.add('screen-glitch');
            setTimeout(() => document.body.classList.remove('screen-glitch'), 600);
            
            // Trigger endless streams of fireworks & confetti
            if (VisualEngine) {
                VisualEngine.spawnConfettiRain(140);
                VisualEngine.spawnBalloonStream(30);
                
                // Rapid fire fireworks
                for (let k = 0; k < 12; k++) {
                    setTimeout(() => {
                        const fxX = Math.random() * window.innerWidth;
                        const fxY = 150 + Math.random() * (window.innerHeight - 350);
                        VisualEngine.spawnFirework(fxX, fxY);
                        SynthInstance.playSFX('pop');
                    }, k * 500);
                }
            }
            
            // Switch musical context to ultimate major orchestra loops
            AppState.activeMusicMood = 'finale';
            
            // Disable button
            cakeBtn.classList.add('blown');
            cakeBtn.textContent = "Candle Blown! 🎂🔥";
            
            // 5. Fade in the beautiful friendship finale caption
            setTimeout(() => {
                if (finalOverlay) {
                    finalOverlay.classList.add('show');
                    // Scroll down to text on small screens
                    finalOverlay.scrollIntoView({ behavior: 'smooth' });
                }
                
                // 6. Stagger show social reaction buttons slowly after friendship msg!
                setTimeout(() => {
                    const socialPanel = document.getElementById('social-reaction-panel');
                    if (socialPanel) {
                        socialPanel.classList.add('show');
                        socialPanel.scrollIntoView({ behavior: 'smooth' });
                    }
                }, 2000);
            }, 3000);
        });
    }
}

/* ==========================================================================
   INITIALIZATION WRAPPER ON PAGE DOM LOAD
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Visual Physic Layer
    VisualEngine = new CinematicGraphics();
    VisualEngine.tick();
    
    // Chapter dots clicks setup
    const dots = document.querySelectorAll('.hud-chapter-dot');
    dots.forEach(dot => {
        dot.addEventListener('click', (e) => {
            const targetScene = e.currentTarget.getAttribute('data-scene');
            const targetMusic = e.currentTarget.getAttribute('data-music');
            
            // Block navigation before login
            if (!AppState.isLoggedIn) return;
            
            transitionToScene(targetScene, targetMusic);
        });
    });
    
    // Core music settings
    const globalBgAudio = document.getElementById('global-bg-audio');
    
    // Step 1: Click "Enter Experience"
    const enterBtn = document.getElementById('enter-experience-btn');
    const loadingTerminal = document.getElementById('loading-terminal');
    const loginCard = document.getElementById('login-card-panel');
    
    if (enterBtn) {
        enterBtn.addEventListener('click', () => {
            // Unlock AudioContext via gesture constraint
            SynthInstance.init();
            
            // Auto play global background music!
            if (globalBgAudio) {
                globalBgAudio.play().then(() => {
                    AppState.globalMusicPlaying = true;
                }).catch(err => {
                    console.log("Background music autoplay was blocked by browser.", err);
                });
            }
            
            // Hide enter button
            enterBtn.style.display = 'none';
            
            // Start terminal typing mock cinematic sequence
            const bootLines = [
                "SYSTEM INITIATED... COMPLETE",
                "LOADING MEMORY CORE MODULES... DYNAMIC LOADED",
                "LOADING SINGER BIOGRAPHY LYRICS... OK",
                "DECRYPTION KEY REQUIRED...",
                "PROMPT LOGIN UTILITY FOR NEEL..."
            ];
            
            let lineIdx = 0;
            let currentText = "";
            
            const typeTerminalLines = () => {
                if (lineIdx >= bootLines.length) {
                    // boot complete, show Login
                    setTimeout(() => {
                        loadingTerminal.style.display = 'none';
                        if (loginCard) {
                            loginCard.style.display = 'block';
                            // reflow
                            loginCard.offsetHeight;
                            loginCard.classList.add('show');
                        }
                    }, 500);
                    return;
                }
                
                let charIdx = 0;
                const targetLine = bootLines[lineIdx];
                currentText += "> ";
                
                const typeChar = () => {
                    if (charIdx >= targetLine.length) {
                        currentText += "<br>";
                        lineIdx++;
                        setTimeout(typeTerminalLines, 200);
                        return;
                    }
                    currentText += targetLine[charIdx];
                    if (loadingTerminal) {
                        loadingTerminal.innerHTML = currentText + '<span class="terminal-cursor">|</span>';
                    }
                    charIdx++;
                    // typing delay
                    setTimeout(typeChar, 25);
                };
                
                typeChar();
            };
            
            typeTerminalLines();
        });
    }
    
    // Step 2: Handle secure glass login submit
    const loginForm = document.getElementById('login-form-submit');
    const usernameInput = document.getElementById('username-field');
    const passwordInput = document.getElementById('password-field');
    const loginError = document.getElementById('login-error-msg');
    
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const userVal = usernameInput.value.trim().toLowerCase();
            const passVal = passwordInput.value.trim();
            
            if (userVal === 'neel' && passVal === '2006') {
                // Success!
                AppState.isLoggedIn = true;
                loginError.textContent = "";
                
                // Play success transition chime
                SynthInstance.playSFX('fanfare');
                
                // Morph screen glitches
                document.body.classList.add('screen-glitch');
                
                setTimeout(() => {
                    document.body.classList.remove('screen-glitch');
                    
                    // Reveal global HUD navigation bar
                    const hud = document.getElementById('cinema-nav-hud');
                    if (hud) hud.style.display = 'flex';
                    
                    // Go to celebrate blast scene!
                    transitionToScene('birthday-blast', 'celebration');
                }, 1000);
            } else {
                // Error shake
                if (loginError) {
                    loginError.textContent = "DECRYPTION ERROR: Incorrect credentials 💀";
                }
                loginForm.classList.add('screen-glitch');
                SynthInstance.playSFX('hit');
                setTimeout(() => loginForm.classList.remove('screen-glitch'), 400);
            }
        });
    }
    
    // Page Flow "Next Scene" clicks
    const celebrateNextBtn = document.getElementById('btn-celebrate-next');
    if (celebrateNextBtn) {
        celebrateNextBtn.addEventListener('click', () => {
            transitionToScene('gallery', 'celebration');
        });
    }
    
    // Initialize specific components on setup
    setupSingerJourney();
    
    // Initialize Arcade Zone logic
    window.arcadeGameManager = new ArcadeGameZone(
        'arcade-canvas-viewport',
        'quiz-overlay-box',
        (score) => {
            const scoreLabel = document.getElementById('hud-score-label');
            if (scoreLabel) scoreLabel.textContent = score;
        },
        (lives) => {
            const livesLabel = document.getElementById('hud-lives-label');
            if (livesLabel) livesLabel.textContent = lives;
        },
        (soundType, param) => {
            SynthInstance.playSFX(soundType, param);
        }
    );
    
    // Select Game Tabs on click
    const gameTabs = document.querySelectorAll('.game-selector-tab');
    gameTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            const targetGame = e.currentTarget.getAttribute('data-game');
            gameTabs.forEach(t => t.classList.remove('active'));
            e.currentTarget.classList.add('active');
            
            // Hide start overlay screen on tab swaps
            document.getElementById('arcade-start-overlay').style.display = 'none';
            
            window.arcadeGameManager.selectGame(targetGame);
            
            // Audio SFX indicator
            SynthInstance.playSFX('pop');
        });
    });
    
    // Arcade Play Button clicks
    const arcadePlayBtn = document.getElementById('arcade-play-btn');
    if (arcadePlayBtn) {
        arcadePlayBtn.addEventListener('click', () => {
            document.getElementById('arcade-start-overlay').style.display = 'none';
            window.arcadeGameManager.start();
            SynthInstance.playSFX('combo');
        });
    }
    
    // Initialize Final Cake actions
    setupCakeCuttingScene();
    
    // Initialize Adaptive Image Alignment system & Fullscreen Lightbox Modal
    initializeCinematicImages();
    setupMemoryLightbox();
    
    // Global mouse coordinate tracking for Cursor glow
    const cursorGlow = document.querySelector('.cursor-glow');
    window.addEventListener('mousemove', (e) => {
        AppState.cursorX = e.clientX;
        AppState.cursorY = e.clientY;
        if (cursorGlow) {
            cursorGlow.style.left = `${AppState.cursorX}px`;
            cursorGlow.style.top = `${AppState.cursorY}px`;
        }
    });
    
    // Touch tracking for mobile compatibility
    window.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            AppState.cursorX = e.touches[0].clientX;
            AppState.cursorY = e.touches[0].clientY;
            if (cursorGlow) {
                cursorGlow.style.left = `${AppState.cursorX}px`;
                cursorGlow.style.top = `${AppState.cursorY}px`;
            }
        }
    });
});

/* ==========================================================================
   ADAPTIVE ASPECTS IMAGE LAYOUT & LIGHTBOX ORCHESTRATION
   ========================================================================== */
function applyAdaptiveImageLayout(img, container) {
    if (!img || !container) return;
    
    const applyFit = () => {
        const naturalWidth = img.naturalWidth;
        const naturalHeight = img.naturalHeight;
        if (!naturalWidth || !naturalHeight) return;
        
        const aspect = naturalWidth / naturalHeight;
        
        // Portrait (aspect < 1.1) or ultra-wide (aspect > 1.8) gets contained fit with blurred reflection
        if (aspect < 1.1 || aspect > 1.8) {
            container.classList.add('cinematic-contain-layout');
            container.classList.remove('cinematic-cover-layout');
            
            let blurBg = container.querySelector('.cinematic-img-blur-bg');
            if (!blurBg) {
                blurBg = document.createElement('div');
                blurBg.className = 'cinematic-img-blur-bg';
                container.insertBefore(blurBg, img);
            }
            blurBg.style.backgroundImage = `url('${img.src}')`;
            img.className = 'cinematic-img-foreground';
        } 
        // Landscape (aspect >= 1.1) gets filled cover layout (cropped but smart center-top position)
        else {
            container.classList.add('cinematic-cover-layout');
            container.classList.remove('cinematic-contain-layout');
            
            const blurBg = container.querySelector('.cinematic-img-blur-bg');
            if (blurBg) blurBg.remove();
            
            img.className = 'cinematic-img-cover';
        }
    };
    
    if (img.complete) {
        applyFit();
    } else {
        img.addEventListener('load', applyFit);
    }
}

function initializeCinematicImages() {
    // 1. Process all memory gallery images
    document.querySelectorAll('#scene-gallery .memory-img-wrapper').forEach(wrapper => {
        const img = wrapper.querySelector('img');
        if (img) {
            applyAdaptiveImageLayout(img, wrapper);
        }
    });
    
    // 2. Process Chapter 4's centerpiece singing photo
    const musicCard = document.getElementById('music-photo-card');
    if (musicCard) {
        const img = musicCard.querySelector('img');
        if (img) {
            musicCard.style.display = 'flex';
            musicCard.style.justifyContent = 'center';
            musicCard.style.alignItems = 'center';
            musicCard.style.position = 'relative';
            
            applyAdaptiveImageLayout(img, musicCard);
        }
    }
    
    // 3. Process Chapter 5's AI biometric scanner
    const scannerContainer = document.querySelector('.scanner-photo-container');
    if (scannerContainer) {
        const img = document.getElementById('scanned-image-view');
        if (img) {
            scannerContainer.classList.add('cinematic-contain-layout');
            img.className = 'cinematic-img-foreground';
            
            let blurBg = scannerContainer.querySelector('.cinematic-img-blur-bg');
            if (!blurBg) {
                blurBg = document.createElement('div');
                blurBg.className = 'cinematic-img-blur-bg';
                blurBg.id = 'scanner-blur-bg';
                scannerContainer.insertBefore(blurBg, img);
            }
            blurBg.style.backgroundImage = `url('${img.src}')`;
        }
    }
}

function setupMemoryLightbox() {
    const lightbox = document.getElementById('cinematic-lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxBlurBg = document.getElementById('lightbox-blur-bg');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const closeBtn = document.getElementById('lightbox-close');
    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');
    
    if (!lightbox || !lightboxImg || !lightboxCaption) return;
    
    const cards = document.querySelectorAll('#scene-gallery .memory-card');
    let activeIndex = 0;
    
    const openLightbox = (index) => {
        activeIndex = index;
        const card = cards[index];
        const img = card.querySelector('img');
        const caption = card.querySelector('.memory-caption');
        
        if (!img || !caption) return;
        
        lightbox.style.display = 'flex';
        setTimeout(() => {
            lightbox.classList.add('active');
        }, 10);
        
        lightboxImg.src = img.src;
        if (lightboxBlurBg) {
            lightboxBlurBg.style.backgroundImage = `url('${img.src}')`;
        }
        lightboxCaption.innerHTML = caption.innerHTML;
        
        SynthInstance.playSFX('mic_chime');
    };
    
    const closeLightbox = () => {
        lightbox.classList.remove('active');
        setTimeout(() => {
            lightbox.style.display = 'none';
        }, 400);
        
        SynthInstance.playSFX('pop');
    };
    
    const navigateLightbox = (dir) => {
        activeIndex = (activeIndex + dir + cards.length) % cards.length;
        const card = cards[activeIndex];
        const img = card.querySelector('img');
        const caption = card.querySelector('.memory-caption');
        
        if (!img || !caption) return;
        
        lightboxImg.style.opacity = '0';
        lightboxCaption.style.opacity = '0';
        
        setTimeout(() => {
            lightboxImg.src = img.src;
            if (lightboxBlurBg) {
                lightboxBlurBg.style.backgroundImage = `url('${img.src}')`;
            }
            lightboxCaption.innerHTML = caption.innerHTML;
            
            lightboxImg.style.transition = 'opacity 0.25s ease';
            lightboxCaption.style.transition = 'opacity 0.25s ease';
            
            lightboxImg.style.opacity = '1';
            lightboxCaption.style.opacity = '1';
        }, 120);
        
        SynthInstance.playSFX('pop');
    };
    
    cards.forEach((card, index) => {
        card.addEventListener('click', () => {
            openLightbox(index);
        });
    });
    
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (prevBtn) prevBtn.addEventListener('click', () => navigateLightbox(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => navigateLightbox(1));
    
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) {
            closeLightbox();
        }
    });
    
    window.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('active')) return;
        
        if (e.key === 'Escape') {
            closeLightbox();
        } else if (e.key === 'ArrowRight') {
            navigateLightbox(1);
        } else if (e.key === 'ArrowLeft') {
            navigateLightbox(-1);
        }
    });
    
    // Mobile Touch Swipe support
    let touchStartX = 0;
    let touchEndX = 0;
    
    lightbox.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });
    
    lightbox.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    }, { passive: true });
    
    function handleSwipe() {
        const threshold = 55;
        if (touchEndX < touchStartX - threshold) {
            navigateLightbox(1);
        } else if (touchEndX > touchStartX + threshold) {
            navigateLightbox(-1);
        }
    }
}
