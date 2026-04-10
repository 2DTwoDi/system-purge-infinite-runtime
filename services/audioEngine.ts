// --- AUDIO ASSETS PLACEHOLDER ---
// Place the paths to your .mp3 or .wav files here!
// Make sure to put your audio files in the public folder of your project hook them up.
// For example, if you place 'shoot.mp3' in your public/ folder, you would write: shoot: '/shoot.mp3'
//
// If you leave any of these empty (''), the game will fall back to the synthesized retro sounds automatically.
// The engine supports mp3, wav, and ogg files directly by just dropping them in the paths.
export const AudioAssets = {
    bgm: '',         // Background music (loops automatically)
    shoot: '',       // Shooting sound
    hit: '',         // Enemy hit sound
    xp: '',          // XP gem pickup
    gold: '',        // Gold pickup
    levelUp: '',     // Level up fanfare
    playerHit: '',   // Player takes damage
    gameOver: '',    // Player dies screen
    click: '',       // UI button click
    purchase: '',    // Store purchase sound
};

export class AudioEngine {
    ctx: AudioContext | null = null;
    masterGain: GainNode | null = null;

    // Fallback synth state
    bgmPlaying = false;
    bgmOscillators: OscillatorNode[] = [];
    intervalId: any = null;

    // File BGM state
    currentBgmFile: HTMLAudioElement | null = null;

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;

        this.ctx = new AudioContext();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3; // Global volume
        this.masterGain.connect(this.ctx.destination);
    }

    // Generic function to either play the MP3 or fallback to synth
    private playAssetOrSynth(assetPath: string, synthFallback: () => void, volumeSettings: number = 0.3) {
        if (assetPath !== '') {
            try {
                // We create a new Audio instance per sound so they can overlap.
                const audioObj = new Audio(assetPath);
                audioObj.volume = volumeSettings;
                audioObj.play().catch(e => {
                    console.warn(`Failed to play audio asset ${assetPath}, falling back to synth.`, e);
                    synthFallback();
                });
            } catch (e) {
                synthFallback();
            }
        } else {
            synthFallback();
        }
    }

    playTone(freq: number, type: OscillatorType, duration: number, vol = 1, slideToFreq?: number) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideToFreq) {
            osc.frequency.exponentialRampToValueAtTime(slideToFreq, this.ctx.currentTime + duration);
        }

        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.masterGain!);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playNoise(duration: number, vol = 1, type: BiquadFilterType = 'lowpass', filterFreq = 1000) {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(filterFreq, this.ctx.currentTime);
        filter.frequency.linearRampToValueAtTime(100, this.ctx.currentTime + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);

        noise.start();
    }

    // --- Sound Effects ---

    playShoot() {
        this.playAssetOrSynth(AudioAssets.shoot, () => {
            this.playTone(800, 'square', 0.1, 0.02, 200);
        }, 0.1);
    }

    playHit() {
        this.playAssetOrSynth(AudioAssets.hit, () => {
            this.playNoise(0.1, 0.05, 'lowpass', 800);
        }, 0.15);
    }

    playXp() {
        this.playAssetOrSynth(AudioAssets.xp, () => {
            this.playTone(500, 'sine', 0.1, 0.05, 1000);
        }, 0.2);
    }

    playGold() {
        this.playAssetOrSynth(AudioAssets.gold, () => {
            this.playTone(800, 'sine', 0.1, 0.05, 1200);
            setTimeout(() => this.playTone(1200, 'sine', 0.2, 0.05, 1600), 50);
        }, 0.2);
    }

    playLevelUp() {
        this.playAssetOrSynth(AudioAssets.levelUp, () => {
            const notes = [440, 554, 659, 880];
            notes.forEach((freq, i) => {
                setTimeout(() => this.playTone(freq, 'square', 0.2, 0.05), i * 150);
            });
        }, 0.4);
    }

    playPlayerHit() {
        this.playAssetOrSynth(AudioAssets.playerHit, () => {
            this.playNoise(0.3, 0.2);
            this.playTone(150, 'sawtooth', 0.3, 0.1, 50);
        }, 0.4);
    }

    playGameOver() {
        this.stopBGM();
        this.playAssetOrSynth(AudioAssets.gameOver, () => {
            this.playTone(200, 'sawtooth', 2, 0.3, 50);
            this.playNoise(2, 0.4, 'lowpass', 500);
        }, 0.5);
    }

    playClick() {
        this.playAssetOrSynth(AudioAssets.click, () => {
            this.playTone(600, 'square', 0.05, 0.05);
        }, 0.3);
    }

    playPurchase() {
        this.playAssetOrSynth(AudioAssets.purchase, () => {
            this.playTone(1000, 'square', 0.1, 0.05, 2000);
        }, 0.3);
    }

    // --- Background Music ---

    startBGM() {
        if (!this.ctx) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        if (this.bgmPlaying) return;
        this.bgmPlaying = true;

        if (AudioAssets.bgm !== '') {
            try {
                this.currentBgmFile = new Audio(AudioAssets.bgm);
                this.currentBgmFile.loop = true;
                this.currentBgmFile.volume = 0.2; // Background volume
                this.currentBgmFile.play().catch(e => {
                    console.warn(`Failed to play BGM asset ${AudioAssets.bgm}, falling back to synth.`, e);
                    this.playSynthBGM();
                });
            } catch (e) {
                this.playSynthBGM();
            }
        } else {
            this.playSynthBGM();
        }
    }

    stopBGM() {
        this.bgmPlaying = false;

        // Stop file BGM
        if (this.currentBgmFile) {
            this.currentBgmFile.pause();
            this.currentBgmFile.currentTime = 0;
            this.currentBgmFile = null;
        }

        // Stop Synth BGM
        this.bgmOscillators.forEach(o => {
            try { o.stop(); o.disconnect(); } catch (e) { }
        });
        this.bgmOscillators = [];
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }
    }

    private playSynthBGM() {
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 65.41; // C2

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;

        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 2; // 2Hz pulse for rhythmic drone
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 200;

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        const synthGain = this.ctx.createGain();
        synthGain.gain.value = 0.05; // Low volume background drone

        osc.connect(filter);
        filter.connect(synthGain);
        synthGain.connect(this.masterGain!);

        osc.start();
        lfo.start();

        this.bgmOscillators.push(osc, lfo);

        // Simple techno beat generator
        let step = 0;
        const playDrum = () => {
            if (!this.bgmPlaying) return;

            // Kick every 4 steps (4/4 time)
            if (step % 4 === 0) {
                this.playNoise(0.1, 0.1, 'lowpass', 100);
                this.playTone(60, 'sine', 0.2, 0.2, 30);
            }

            // Hi-hat on off-beats
            if (step % 2 !== 0) {
                this.playNoise(0.05, 0.03, 'highpass', 5000);
            }

            // Snare on 2 and 4
            if (step % 4 === 2) {
                this.playNoise(0.15, 0.05, 'lowpass', 2000);
                this.playTone(200, 'square', 0.1, 0.02, 100);
            }

            step++;
            this.intervalId = setTimeout(playDrum, 250); // ~120 BPM
        };
        playDrum();
    }
}

export const audio = new AudioEngine();
