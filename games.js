/* ==========================================================================
   NEEL'S ARCADE GAME ENGINE - OVERHAULED & BULLETPROOFED MINI-GAMES
   ========================================================================== */

class ArcadeGameZone {
    constructor(canvasId, quizOverlayId, scoreCallback, livesCallback, synthTriggerCallback) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.quizOverlay = document.getElementById(quizOverlayId);
        
        this.onScore = scoreCallback;
        this.onLivesChange = livesCallback;
        this.playSound = synthTriggerCallback; // Web Audio SFX chimes
        
        this.activeGame = 'balloon'; // balloon | cake | quiz | dodge
        this.score = 0;
        this.lives = 5;
        this.isPlaying = false;
        this.animationFrameId = null;
        
        // PERMANENT LOGICAL COORDINATE WINDOW (4:3 Retro scale)
        // Fixed dimensions solve Caching / Hidden element sizing bugs completely!
        this.width = 600;
        this.height = 450;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        
        // Easing sensor coordinates
        this.mouseX = this.width / 2;
        this.keys = {};
        
        // Active vectors
        this.entities = [];
        this.particles = [];
        this.player = null;
        this.spawnTimer = 0;
        this.gameTick = 0;
        this.comboCounter = 0;
        this.lastPopTime = 0;
        
        this.initInputListeners();
        
        // Quiz structures
        this.quizIndex = 0;
        this.quizQuestions = [
            {
                q: "Neel er phone er gallery te sobcheye besi ki thake? 📸",
                o: ["Gan er notes & chords", "Nijer extreme angles er selfie 💀", "Class note er picture", "Ex er photos blurry mode a 😭"],
                a: 1,
                r: "Correct! Yes! Bhai er self-love literal legendary next-level! 💀"
            },
            {
                q: "Neel jodi rat 3 tay active thake, tahole se ki korche? 💔",
                o: ["Singing practice", "Competitive coding", "Ex er profile stalking & status read 😭", "Ghumay ghumay code likhe"],
                a: 2,
                r: "Correct! Pura structural emotional damage! Recover howar acting cholche 😂"
            },
            {
                q: "Neel er singer entry kemon hoy? 🎤",
                o: ["Strictly professional Classical", "Arijit Singh at 3 AM vibe 😭", "Mic dhorlei pura vibe change! 🔥", "Headphone on korlei emotional mode active"],
                a: 2,
                r: "Correct! Sotti bhai, mic dhorlei Neel er voice literally late night feels! 🔥"
            },
            {
                q: "Group a Neel er main role ki? 😂",
                o: ["Silent looker", "Savage Roaster but target nijeo hoy 💀", "Always late-comer of the party", "Bill payment master"],
                a: 1,
                r: "Correct! Pura accurate! Roasting chalu korle nijei warning zone a chole jay 😭"
            }
        ];
    }
    
    // Scale screen events (client coordinates) into logical 600x450 coordinates
    getCanvasCoords(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
            return { x: this.width / 2, y: this.height / 2 };
        }
        const scaleX = this.width / rect.width;
        const scaleY = this.height / rect.height;
        const x = (clientX - rect.left) * scaleX;
        const y = (clientY - rect.top) * scaleY;
        return {
            x: Math.max(0, Math.min(this.width, x)),
            y: Math.max(0, Math.min(this.height, y))
        };
    }
    
    initInputListeners() {
        // Track mouse
        this.canvas.addEventListener('mousemove', (e) => {
            const coords = this.getCanvasCoords(e.clientX, e.clientY);
            this.mouseX = coords.x;
        });
        
        // Track touch events for lag-free mobile gameplay
        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                const coords = this.getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
                this.mouseX = coords.x;
                e.preventDefault(); // Lock viewport scrolling inside canvas
            }
        }, { passive: false });
        
        // Unified Click/Tap sensors for Balloon Pops (forgiving buffers!)
        this.canvas.addEventListener('mousedown', (e) => {
            const coords = this.getCanvasCoords(e.clientX, e.clientY);
            this.handleCanvasClick(coords.x, coords.y, false);
        });
        
        this.canvas.addEventListener('touchstart', (e) => {
            if (e.touches.length > 0) {
                const coords = this.getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
                this.handleCanvasClick(coords.x, coords.y, true);
                e.preventDefault();
            }
        }, { passive: false });
        
        // Keyboard bounds
        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
        });
        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });
    }
    
    selectGame(gameName) {
        this.stop();
        this.activeGame = gameName;
        this.resetGame();
        
        if (this.quizOverlay) {
            this.quizOverlay.style.display = (gameName === 'quiz') ? 'flex' : 'none';
        }
        
        // Auto-start game on selector click
        this.start();
    }
    
    resetGame() {
        this.score = 0;
        this.entities = [];
        this.particles = [];
        this.gameTick = 0;
        this.spawnTimer = 0;
        this.comboCounter = 0;
        this.lastPopTime = 0;
        
        if (this.activeGame === 'balloon') {
            this.lives = 5;
        } else if (this.activeGame === 'cake') {
            this.lives = 3;
            this.player = {
                x: this.width / 2,
                y: this.height - 40,
                width: 90,
                height: 18,
                targetX: this.width / 2
            };
            this.mouseX = this.width / 2;
        } else if (this.activeGame === 'dodge') {
            this.lives = 4;
            this.player = {
                x: this.width / 2,
                y: this.height - 50,
                width: 44,
                height: 44,
                targetX: this.width / 2
            };
            this.mouseX = this.width / 2;
        } else if (this.activeGame === 'quiz') {
            this.quizIndex = 0;
            this.showQuizQuestion();
        }
        
        this.onScore(this.score);
        this.onLivesChange(this.lives);
    }
    
    start() {
        this.stop();
        this.isPlaying = true;
        this.resetGame();
        
        // Proactively hide overlays when starting loops
        const startOverlay = document.getElementById('arcade-start-overlay');
        if (startOverlay) startOverlay.style.display = 'none';
        
        if (this.activeGame !== 'quiz') {
            this.gameLoop();
        }
    }
    
    stop() {
        this.isPlaying = false;
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }
    
    triggerGameOver(success = false) {
        this.stop();
        
        const startOverlay = document.getElementById('arcade-start-overlay');
        if (!startOverlay) return;
        
        if (this.activeGame === 'quiz' && success) {
            // Determine Custom Quiz Badge based on score
            let badgeTitle = "";
            let badgeColor = "";
            let badgeDesc = "";
            let badgeIcon = "";
            
            if (this.score === 200) {
                badgeTitle = "🏆 CHATTERBOX SINGER LEGEND";
                badgeColor = "var(--neon-cyan)";
                badgeIcon = "fa-crown";
                badgeDesc = `Bhai to purai Arijit Singh at 3 AM vibe! 🎤🔥<br>Neel er phone gallery storage password o tor kache ready! Friendship details decoded perfectly!`;
            } else if (this.score >= 100) {
                badgeTitle = "😂 SEMI-EMOTIONAL STALKER";
                badgeColor = "var(--neon-gold)";
                badgeIcon = "fa-face-laugh-beam";
                badgeDesc = `Good attempt! Decrypted some details, but love life check requires global system restart 😭!<br>ex stalker modes are still slightly active! 😂`;
            } else {
                badgeTitle = "💀 ALARM CLOCK ROASTED NOOB";
                badgeColor = "var(--neon-pink)";
                badgeIcon = "fa-ghost";
                badgeDesc = `Neel bolse: 'Mic off kor bhai, tor logic block code absolute red crash!' 💀<br>Friendship details are completely corrupted!`;
            }
            
            startOverlay.innerHTML = `
                <div class="badge-reveal-card text-center py-5 px-5 glass-panel" style="max-width: 480px; animation: badge-zoom 1.5s cubic-bezier(0.25, 1, 0.5, 1) forwards; border: 2px solid ${badgeColor}; box-shadow: 0 0 25px ${badgeColor}33;">
                    <div class="badge-glow-ring mb-4 mx-auto d-flex justify-content-center align-items-center" style="width: 90px; height: 90px; border-radius: 50%; background: rgba(255,255,255,0.03); border: 3px dashed ${badgeColor}; animation: rotate-dash 10s linear infinite;">
                        <i class="fas ${badgeIcon} fa-3x" style="color: ${badgeColor}; filter: drop-shadow(0 0 10px ${badgeColor});"></i>
                    </div>
                    <h3 class="arcade-screen-title text-uppercase font-bold tracking-widest mb-3" style="color: ${badgeColor}; font-size:1.45rem; text-shadow: 0 0 15px ${badgeColor}aa;">${badgeTitle}</h3>
                    <p class="arcade-screen-desc text-white-50 mb-4" style="line-height:1.6; font-size:0.9rem;">Final Score: <span class="text-white font-bold">${this.score}</span>.<br>${badgeDesc}</p>
                    <button class="arcade-play-btn mt-2" id="arcade-play-btn" onclick="window.arcadeGameManager.start()" style="background: linear-gradient(135deg, ${badgeColor}, #000); border: 1px solid ${badgeColor}; box-shadow: 0 5px 15px ${badgeColor}aa;">Relaunch Quiz 🚀</button>
                </div>
            `;
            
            startOverlay.style.background = 'rgba(3, 3, 5, 0.96)';
            startOverlay.style.display = 'flex';
            
            if (this.playSound) this.playSound('fanfare');
            this.createConfettiExplosion(this.width / 2, this.height / 2, 35);
            return;
        }
        
        // GTA style Mission Failed screen overlays for standard action games
        startOverlay.innerHTML = `
            <div class="mission-failed-card text-center py-5 px-4 glass-panel" style="animation: mission-failed-zoom 1.8s cubic-bezier(0.15, 0.85, 0.35, 1) forwards; border: 2px solid var(--neon-pink); background: rgba(7, 3, 4, 0.95); box-shadow: 0 0 30px rgba(255, 45, 85, 0.45);">
                <h2 class="huge-glitch-title mb-3" style="font-family: 'Cinzel', serif; font-weight: 900; font-size: 2.6rem; color: var(--neon-pink); letter-spacing: 5px; text-shadow: 0 0 20px rgba(255, 45, 85, 0.85);">MISSION FAILED 💀</h2>
                
                <div class="roast-lines text-white-50 px-4 mb-4" style="font-size:0.92rem; line-height:1.7;">
                    Final Score: <span class="text-white font-bold">${this.score}</span>.<br>
                    “${this.getRandomRoast()}”
                </div>
                
                <button class="arcade-play-btn mt-2" id="arcade-play-btn" onclick="window.arcadeGameManager.start()" style="background: linear-gradient(135deg, var(--neon-pink), #000); border: 1px solid var(--neon-pink); padding: 12px 40px; box-shadow: 0 5px 15px var(--neon-pink)55;">Relaunch Experience 🚀</button>
            </div>
        `;
        
        startOverlay.style.background = 'rgba(2, 0, 1, 0.96)';
        startOverlay.style.display = 'flex';
        
        // Explode wiggling face/emoji particles at death location
        const deathX = this.player ? this.player.x : this.width / 2;
        const deathY = this.player ? this.player.y : this.height / 2;
        this.createEmojiExplosion(deathX, deathY, ['💀', '😭', '💔'], 30);
        
        if (this.playSound) this.playSound('gameover');
    }
    
    getRandomRoast() {
        const roasts = [
            "Bhai selfie tolar dhoron dekle gallery storage o resign korbe 💀",
            "Love life check korte giye unhandled loop error and infinite loop crash! 😭",
            "Arijit Singh at 3 AM vibe active koro score recovery system down! 😂",
            "Neel bolse: 'Mic off kor bhai, tor gaming performance e direct red block active!' 💔🤐",
            "Bhai 65W charger diye ex stalk kora bondho kor, love system absolute 404! 💀"
        ];
        return roasts[Math.floor(Math.random() * roasts.length)];
    }
    
    gameLoop() {
        if (!this.isPlaying) return;
        
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this.drawBackdrop();
        
        this.gameTick++;
        
        // Execute active game logic
        if (this.activeGame === 'balloon') {
            this.updateBalloonGame();
        } else if (this.activeGame === 'cake') {
            this.updateCakeGame();
        } else if (this.activeGame === 'dodge') {
            this.updateDodgeGame();
        }
        
        // Paint spark particles & floating scores
        this.updateParticles();
        
        this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
    }
    
    drawBackdrop() {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
        this.ctx.lineWidth = 1;
        const gridSize = 40;
        
        for (let x = 0; x < this.width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }
        for (let y = 0; y < this.height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }
    }
    
    createExplosion(x, y, colorCode, count = 12) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1.5 + Math.random() * 5.5;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 1.5 + Math.random() * 3.5,
                color: colorCode,
                alpha: 1,
                decay: 0.025 + Math.random() * 0.03
            });
        }
    }
    
    // Shiny rectangular wiggling confetti burst local to canvas
    createConfettiExplosion(x, y, count = 16) {
        const colors = ['#ff2d55', '#00f3ff', '#ffb800', '#b026ff', '#39ff14'];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.0 + Math.random() * 6.5;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 2 + Math.random() * 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1.2,
                decay: 0.02 + Math.random() * 0.02,
                isRotated: true,
                rotation: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 0.12
            });
        }
    }
    
    // Wiggling explosive canvas emojis
    createEmojiExplosion(x, y, emojiList, count = 15) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.0 + Math.random() * 6.8;
            const emoji = emojiList[Math.floor(Math.random() * emojiList.length)];
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                alpha: 1.2,
                decay: 0.018 + Math.random() * 0.015,
                isEmoji: true,
                emojiText: emoji,
                fontSize: 16 + Math.random() * 12
            });
        }
    }
    
    // Renders floating score ticks
    spawnScoreText(x, y, txt, isCombo = false) {
        this.particles.push({
            x: x,
            y: y,
            vx: 0,
            vy: -1.4,
            alpha: 1.1, 
            decay: 0.02,
            isText: true,
            text: txt,
            color: isCombo ? '#00f3ff' : '#ffb800'
        });
    }
    
    updateParticles() {
        this.ctx.save();
        this.ctx.shadowBlur = 0; // lock performance stable
        
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx || 0;
            p.y += p.vy || 0;
            p.alpha -= p.decay;
            
            if (p.alpha <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            
            this.ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
            
            if (p.isText) {
                this.ctx.font = 'bold 15px Outfit, sans-serif';
                this.ctx.fillStyle = p.color || '#ffb800';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(p.text, p.x, p.y);
            } else if (p.isEmoji) {
                this.ctx.font = `${p.fontSize}px Outfit, sans-serif`;
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(p.emojiText, p.x, p.y);
            } else if (p.isRotated) {
                this.ctx.save();
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate(p.rotation);
                this.ctx.fillStyle = p.color;
                this.ctx.fillRect(-p.radius, -p.radius * 1.5, p.radius * 2, p.radius * 3);
                this.ctx.restore();
                p.rotation += p.rotSpeed || 0;
            } else {
                this.ctx.fillStyle = p.color;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }
        this.ctx.restore();
    }
    
    /* ==========================================================================
       BALLOON POP GAME (Overhauled)
       ========================================================================== */
    updateBalloonGame() {
        this.spawnTimer++;
        const spawnInterval = Math.max(12, 45 - Math.floor(this.score / 4));
        
        if (this.spawnTimer >= spawnInterval) {
            this.spawnTimer = 0;
            const radius = 22 + Math.random() * 12;
            const x = radius + Math.random() * (this.width - radius * 2);
            const colors = ['#ff2d55', '#00f3ff', '#ffb800', '#b026ff', '#39ff14'];
            const color = colors[Math.floor(Math.random() * colors.length)];
            const speed = 1.6 + (Math.random() * 1.5) + Math.min(5, this.score / 12); // speed increases smoothly
            
            this.entities.push({
                x: x,
                y: this.height + radius * 2,
                radius: radius,
                color: color,
                speed: speed,
                pulse: Math.random() * 10
            });
        }
        
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const b = this.entities[i];
            b.y -= b.speed;
            b.pulse += 0.05;
            
            const pulseRadius = b.radius + Math.sin(b.pulse) * 1.2;
            
            this.ctx.save();
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = b.color;
            this.ctx.fillStyle = b.color;
            
            this.ctx.beginPath();
            this.ctx.moveTo(b.x, b.y - pulseRadius);
            this.ctx.bezierCurveTo(b.x + pulseRadius, b.y - pulseRadius, b.x + pulseRadius, b.y + pulseRadius * 0.5, b.x, b.y + pulseRadius);
            this.ctx.bezierCurveTo(b.x - pulseRadius, b.y + pulseRadius * 0.5, b.x - pulseRadius, b.y - pulseRadius, b.x, b.y - pulseRadius);
            this.ctx.fill();
            
            // string knot
            this.ctx.fillStyle = 'rgba(255,255,255,0.4)';
            this.ctx.beginPath();
            this.ctx.moveTo(b.x - 3, b.y + pulseRadius);
            this.ctx.lineTo(b.x + 3, b.y + pulseRadius);
            this.ctx.lineTo(b.x, b.y + pulseRadius + 5);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            this.ctx.lineWidth = 1;
            this.ctx.beginPath();
            this.ctx.moveTo(b.x, b.y + pulseRadius + 5);
            this.ctx.quadraticCurveTo(b.x + Math.sin(b.pulse) * 4, b.y + pulseRadius + 15, b.x, b.y + pulseRadius + 28);
            this.ctx.stroke();
            this.ctx.restore();
            
            if (b.y < -pulseRadius) {
                this.entities.splice(i, 1);
                this.lives--;
                this.onLivesChange(this.lives);
                this.comboCounter = 0; // break combos
                if (this.playSound) this.playSound('hit');
                if (this.lives <= 0) {
                    this.triggerGameOver();
                    return;
                }
            }
        }
    }
    
    handleCanvasClick(x, y, isTouch = false) {
        if (!this.isPlaying || this.activeGame !== 'balloon') return;
        
        // Forgiving tap hitboxes buffer
        const tolerance = isTouch ? 18 : 12;
        
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const b = this.entities[i];
            const dist = Math.hypot(b.x - x, b.y - y);
            
            if (dist <= b.radius + tolerance) { // pop caught
                // Pop explosions
                this.createExplosion(b.x, b.y, b.color, 12);
                this.entities.splice(i, 1);
                
                // Track combo timing for multiplier within 800ms
                const now = Date.now();
                if (now - this.lastPopTime < 800) {
                    this.comboCounter++;
                } else {
                    this.comboCounter = 1;
                }
                this.lastPopTime = now;
                
                const points = 5 * this.comboCounter;
                this.score += points;
                this.onScore(this.score);
                
                // Draw pop visual indicator
                const comboStr = this.comboCounter > 1 ? `+${points} COMBO x${this.comboCounter}! 🔥` : `+${points}`;
                this.spawnScoreText(b.x, b.y - 10, comboStr, this.comboCounter > 1);
                
                if (this.playSound) this.playSound('pop');
                
                if (this.comboCounter >= 2) {
                    // Confetti explosion on combos
                    this.createConfettiExplosion(b.x, b.y, 14);
                    
                    // Escalate pitch chime sounds via playSFX parameter!
                    if (this.playSound) this.playSound('combo', this.comboCounter);
                    
                    // Pulse neon glow on screen!
                    const hub = document.getElementById('scene-games');
                    if (hub) {
                        hub.classList.add('combo-glow-active');
                        setTimeout(() => hub.classList.remove('combo-glow-active'), 350);
                    }
                }
                break;
            }
        }
    }
    
    /* ==========================================================================
       CATCH THE CAKE GAME (Fully Rebuilt & Optimized)
       ========================================================================== */
    updateCakeGame() {
        // Keyboard controls direct movement bypasses easing latency!
        let keysMoved = false;
        const keySpeed = 16;
        if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) {
            this.player.x = Math.max(this.player.width / 2, this.player.x - keySpeed);
            this.mouseX = this.player.x;
            keysMoved = true;
        }
        if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) {
            this.player.x = Math.min(this.width - this.player.width / 2, this.player.x + keySpeed);
            this.mouseX = this.player.x;
            keysMoved = true;
        }
        
        // Easing interpolation unifies touchscreen and mouse smooth movements
        if (!keysMoved) {
            const easeFactor = 0.35; // Crisper speed up from 0.22
            this.player.x += (this.mouseX - this.player.x) * easeFactor;
        }
        
        // Bounds lock
        this.player.x = Math.max(this.player.width / 2, Math.min(this.width - this.player.width / 2, this.player.x));
        
        // Render Bowl
        this.ctx.save();
        this.ctx.fillStyle = 'var(--neon-pink)';
        this.ctx.shadowBlur = 18;
        this.ctx.shadowColor = 'var(--neon-pink)';
        
        this.ctx.beginPath();
        this.ctx.arc(this.player.x, this.player.y, this.player.width / 2, 0, Math.PI);
        this.ctx.fill();
        
        this.ctx.fillStyle = 'var(--neon-cyan)';
        this.ctx.shadowColor = 'var(--neon-cyan)';
        this.ctx.fillRect(this.player.x - this.player.width / 2 - 4, this.player.y - 3, this.player.width + 8, 4);
        this.ctx.restore();
        
        // Spawn elements
        this.spawnTimer++;
        const spawnRate = Math.max(12, 45 - Math.floor(this.score / 40));
        
        if (this.spawnTimer >= spawnRate) {
            this.spawnTimer = 0;
            const x = 30 + Math.random() * (this.width - 60);
            
            // Item weights: 62% cake slices, 26% broccoli, 12% golden mics
            const rand = Math.random();
            let type = 'cake';
            if (rand < 0.26) type = 'broccoli';
            else if (rand > 0.88) type = 'mic';
            
            this.entities.push({
                x: x,
                y: -25,
                size: 26,
                type: type,
                speed: 2.2 + Math.random() * 2.5 + Math.min(4.0, this.score / 60), // speed climbs
                rot: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 0.08
            });
        }
        
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const item = this.entities[i];
            item.y += item.speed;
            item.rot += item.rotSpeed;
            
            // Draw item with premium shapes
            this.ctx.save();
            this.ctx.translate(item.x, item.y);
            this.ctx.rotate(item.rot);
            
            if (item.type === 'broccoli') {
                // Rotten broccoli bunch 🥦
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = '#39ff14';
                this.ctx.fillStyle = '#204a02';
                this.ctx.beginPath();
                this.ctx.arc(0, -6, 11, 0, Math.PI * 2);
                this.ctx.arc(-7, 1, 9, 0, Math.PI * 2);
                this.ctx.arc(7, 1, 9, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.fillStyle = '#4e9a06';
                this.ctx.fillRect(-3.5, 1, 7, 13);
            } 
            else if (item.type === 'mic') {
                // Golden Microphone 🎤
                this.ctx.shadowBlur = 12;
                this.ctx.shadowColor = 'var(--neon-cyan)';
                this.ctx.fillStyle = 'var(--neon-cyan)';
                this.ctx.beginPath();
                this.ctx.arc(0, -6, 8, 0, Math.PI * 2); // Mic head
                this.ctx.fill();
                this.ctx.fillStyle = '#888';
                this.ctx.fillRect(-2, 2, 4, 12); // Handle
                this.ctx.fillStyle = 'var(--neon-pink)';
                this.ctx.fillRect(-3, 0, 6, 2.5); // Mesh collar
            } 
            else {
                // Cake slice 🍰
                this.ctx.shadowBlur = 8;
                this.ctx.shadowColor = '#ffb800';
                this.ctx.fillStyle = '#f57900';
                this.ctx.beginPath();
                this.ctx.moveTo(-13, 10);
                this.ctx.lineTo(13, 10);
                this.ctx.lineTo(0, -13);
                this.ctx.closePath();
                this.ctx.fill();
                
                this.ctx.fillStyle = '#ffffff';
                this.ctx.fillRect(-9, 2, 18, 4);
                
                this.ctx.fillStyle = '#cc0000';
                this.ctx.beginPath();
                this.ctx.arc(0, -13, 4, 0, Math.PI * 2);
                this.ctx.fill();
            }
            this.ctx.restore();
            
            // Bulletproof collision boundaries check
            const bowlLeft = this.player.x - this.player.width / 2;
            const bowlRight = this.player.x + this.player.width / 2;
            const bowlTop = this.player.y - 8;
            const bowlBottom = this.player.y + 12;
            
            const insideX = (item.x >= bowlLeft - 12) && (item.x <= bowlRight + 12);
            const insideY = (item.y >= bowlTop) && (item.y - item.speed <= bowlBottom);
            
            if (insideX && insideY) {
                this.entities.splice(i, 1);
                
                if (item.type === 'broccoli') { // caught rotten broccoli!
                    this.createEmojiExplosion(item.x, item.y, ['💀', '😭', '💔'], 18);
                    this.lives--;
                    this.onLivesChange(this.lives);
                    
                    // Deduct large scores on broccoli
                    this.score = Math.max(0, this.score - 15);
                    this.onScore(this.score);
                    
                    this.spawnScoreText(item.x, item.y - 10, "-15 Brocc 💀", true);
                    
                    if (this.playSound) this.playSound('glitch_alarm');
                    
                    // Screen Glitch Vibro shakes
                    document.body.classList.add('screen-glitch');
                    const hub = document.getElementById('scene-games');
                    if (hub) hub.classList.add('warning-flash');
                    
                    setTimeout(() => {
                        document.body.classList.remove('screen-glitch');
                        if (hub) hub.classList.remove('warning-flash');
                    }, 450);
                    
                    if (this.lives <= 0) {
                        this.triggerGameOver();
                        return;
                    }
                } 
                else if (item.type === 'mic') { // Singer Golden Microphone pickup! 🎤🔥
                    this.createConfettiExplosion(item.x, item.y, 25);
                    this.score += 25;
                    this.onScore(this.score);
                    
                    this.spawnScoreText(item.x, item.y - 10, "VOICE BOOST +25 🎤🔥", false);
                    if (this.playSound) this.playSound('mic_chime');
                    
                    // Trigger dynamic visual spotlight flash
                    const hub = document.getElementById('scene-games');
                    if (hub) {
                        hub.classList.add('spotlight-flash-active');
                        setTimeout(() => hub.classList.remove('spotlight-flash-active'), 500);
                    }
                } 
                else { // Cake slice! 🍰
                    this.createExplosion(item.x, item.y, '#ffb800', 12);
                    this.score += 10;
                    this.onScore(this.score);
                    
                    this.spawnScoreText(item.x, item.y - 10, "+10 Slices! 🍰", false);
                    if (this.playSound) this.playSound('pop');
                }
                continue;
            }
            
            // Missed check
            if (item.y > this.height + item.size) {
                this.entities.splice(i, 1);
                if (item.type === 'cake') { // missed a cake
                    this.score = Math.max(0, this.score - 2);
                    this.onScore(this.score);
                    this.spawnScoreText(item.x, this.height - 20, "-2 Missed Slices", true);
                }
            }
        }
    }
    
    /* ==========================================================================
       MEME DODGE GAME (Rebuilt & Optimized)
       ========================================================================== */
    updateDodgeGame() {
        // Keyboard controls direct movement
        let keysMoved = false;
        const keySpeed = 16;
        if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) {
            this.player.x = Math.max(this.player.width / 2, this.player.x - keySpeed);
            this.mouseX = this.player.x;
            keysMoved = true;
        }
        if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) {
            this.player.x = Math.min(this.width - this.player.width / 2, this.player.x + keySpeed);
            this.mouseX = this.player.x;
            keysMoved = true;
        }
        
        // Easing interpolation
        if (!keysMoved) {
            const easeFactor = 0.35;
            this.player.x += (this.mouseX - this.player.x) * easeFactor;
        }
        this.player.x = Math.max(this.player.width / 2, Math.min(this.width - this.player.width / 2, this.player.x));
        
        // Draw Player: Neel sunglasses face
        this.ctx.save();
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = 'var(--neon-cyan)';
        
        this.ctx.fillStyle = '#ffcc00';
        this.ctx.beginPath();
        this.ctx.arc(this.player.x, this.player.y, this.player.width / 2, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.lineWidth = 2.5;
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.stroke();
        
        // Sunglasses
        this.ctx.fillStyle = '#111115';
        this.ctx.fillRect(this.player.x - 14, this.player.y - 7, 10, 8);
        this.ctx.fillRect(this.player.x + 4, this.player.y - 7, 10, 8);
        this.ctx.strokeStyle = '#222';
        this.ctx.beginPath();
        this.ctx.moveTo(this.player.x - 4, this.player.y - 3);
        this.ctx.lineTo(this.player.x + 4, this.player.y - 3);
        this.ctx.stroke();
        
        // Smile
        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 2.5;
        this.ctx.beginPath();
        this.ctx.arc(this.player.x, this.player.y + 4, 6, 0, Math.PI);
        this.ctx.stroke();
        this.ctx.restore();
        
        // Spawning
        this.spawnTimer++;
        const spawnInterval = Math.max(12, 35 - Math.floor(this.score / 40));
        
        if (this.spawnTimer >= spawnInterval) {
            this.spawnTimer = 0;
            const x = 30 + Math.random() * (this.width - 60);
            const memeLabels = ['EXAMS 😭', 'VIVA 💀', 'RELATIVE 🤐', 'NO WIFI 📡', '65W CHARGER 🔌'];
            const label = memeLabels[Math.floor(Math.random() * memeLabels.length)];
            const size = 32 + Math.random() * 18;
            const speed = 2.4 + Math.random() * 2.8 + Math.min(4.0, this.score / 80); // speed climbs
            
            this.entities.push({
                x: x,
                y: -30,
                width: size * 1.5,
                height: 24,
                text: label,
                speed: speed,
                pulse: Math.random() * 10
            });
        }
        
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const obs = this.entities[i];
            obs.y += obs.speed;
            obs.pulse += 0.08;
            
            // Draw red warnings folders
            this.ctx.save();
            this.ctx.shadowBlur = 8;
            this.ctx.shadowColor = '#ff2d55';
            this.ctx.fillStyle = 'rgba(255, 45, 85, 0.25)';
            this.ctx.strokeStyle = '#ff2d55';
            this.ctx.lineWidth = 1.8;
            
            this.ctx.beginPath();
            this.ctx.roundRect(obs.x - obs.width / 2, obs.y - obs.height / 2, obs.width, obs.height, 8);
            this.ctx.fill();
            this.ctx.stroke();
            
            // text centered perfectly
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 9.5px Outfit, sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(obs.text, obs.x, obs.y);
            this.ctx.restore();
            
            // Stable circle-to-box collision check (Fair bounds!)
            const closestX = Math.max(obs.x - obs.width / 2, Math.min(this.player.x, obs.x + obs.width / 2));
            const closestY = Math.max(obs.y - obs.height / 2, Math.min(this.player.y, obs.y + obs.height / 2));
            
            const distX = this.player.x - closestX;
            const distY = this.player.y - closestY;
            const distance = Math.hypot(distX, distY);
            
            const hitsPlayer = (distance < this.player.width / 2 - 2);
            
            if (hitsPlayer) {
                this.entities.splice(i, 1);
                this.createEmojiExplosion(obs.x, obs.y, ['💀', '😭', '💔'], 20);
                this.lives--;
                this.onLivesChange(this.lives);
                if (this.playSound) this.playSound('hit');
                
                // screen shakes
                document.body.classList.add('screen-glitch');
                const hub = document.getElementById('scene-games');
                if (hub) hub.classList.add('warning-flash');
                
                setTimeout(() => {
                    document.body.classList.remove('screen-glitch');
                    if (hub) hub.classList.remove('warning-flash');
                }, 450);
                
                if (this.lives <= 0) {
                    this.triggerGameOver();
                    return;
                }
                continue;
            }
            
            if (obs.y > this.height + 30) {
                this.entities.splice(i, 1);
                this.score += 5;
                this.onScore(this.score);
                this.spawnScoreText(obs.x, this.height - 30, "+5 Dodged!", false);
                
                if (this.score % 50 === 0 && this.playSound) {
                    this.playSound('combo', 3); // trigger combo pitch Escalations
                }
            }
        }
    }
    
    /* ==========================================================================
       FRIENDSHIP QUIZ SYSTEM (Overhauled with premium animations)
       ========================================================================== */
    showQuizQuestion() {
        if (!this.quizOverlay) return;
        
        if (this.quizIndex >= this.quizQuestions.length) {
            this.triggerGameOver(true);
            return;
        }
        
        const qData = this.quizQuestions[this.quizIndex];
        
        // Premium structured layout with Bootstrap classes and sliding card animations
        this.quizOverlay.innerHTML = `
            <div class="container d-flex flex-column align-items-center w-100 py-3" style="max-width: 500px; transform: translateX(0); opacity: 1; transition: all 0.4s cubic-bezier(0.25, 1, 0.5, 1);" id="quiz-question-card">
                <div class="badge bg-danger mb-3 py-2 px-3 text-uppercase font-bold tracking-widest text-shadow" style="font-size:0.75rem; letter-spacing: 2px;">
                    Question ${this.quizIndex + 1} of ${this.quizQuestions.length}
                </div>
                <div class="quiz-question-txt text-white font-bold mb-4" style="line-height:1.5; font-size:1.1rem; text-shadow: 0 0 10px rgba(255,255,255,0.3);">${qData.q}</div>
                <div class="quiz-options-box w-100" id="quiz-options" style="display: grid; grid-template-columns: 1fr; gap:12px;">
                    ${qData.o.map((opt, i) => `
                        <button class="quiz-option-btn w-100 text-start py-3 px-4" data-index="${i}" style="border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; background: rgba(255,255,255,0.03); color: white; font-weight:600; font-size:0.9rem; transition: all 0.25s ease;">
                            <span class="text-white-50 me-2">${String.fromCharCode(65 + i)}.</span> ${opt}
                        </button>
                    `).join('')}
                </div>
                <div id="quiz-feedback-box" class="mt-4 text-center font-bold tracking-wide text-uppercase" style="min-height:45px; font-size:0.95rem; transition: opacity 0.4s ease;"></div>
            </div>
        `;
        
        const optionBtns = this.quizOverlay.querySelectorAll('.quiz-option-btn');
        optionBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const selectedIdx = parseInt(e.currentTarget.getAttribute('data-index'));
                this.handleQuizAnswer(selectedIdx);
            });
        });
    }
    
    handleQuizAnswer(idx) {
        const qData = this.quizQuestions[this.quizIndex];
        const feedbackBox = document.getElementById('quiz-feedback-box');
        const optionBtns = this.quizOverlay.querySelectorAll('.quiz-option-btn');
        const questionCard = document.getElementById('quiz-question-card');
        
        optionBtns.forEach(btn => btn.disabled = true);
        
        if (idx === qData.a) { // Correct!
            optionBtns[idx].style.background = '#39ff14';
            optionBtns[idx].style.color = '#000000';
            optionBtns[idx].style.borderColor = '#39ff14';
            optionBtns[idx].style.boxShadow = '0 0 15px rgba(57, 255, 20, 0.6)';
            
            // Pulse green class
            optionBtns[idx].classList.add('correct-pulse');
            
            if (feedbackBox) {
                feedbackBox.style.color = '#39ff14';
                feedbackBox.innerHTML = `<i class="fas fa-check-circle me-2 animate-bounce"></i> ${qData.r} 🔥 (+50 Score)`;
            }
            this.score += 50;
            this.onScore(this.score);
            
            if (this.playSound) this.playSound('combo', 2); // combo sound
            
            // Local confetti showers behind overlay
            this.createConfettiExplosion(this.width / 2, this.height / 2, 22);
            
            // Slide transition between questions
            setTimeout(() => {
                if (questionCard) {
                    questionCard.style.opacity = '0';
                    questionCard.style.transform = 'translateX(-100px)';
                }
                setTimeout(() => {
                    this.quizIndex++;
                    this.showQuizQuestion();
                }, 350);
            }, 2200);
        } else { // Wrong!
            optionBtns[idx].style.background = '#ff2d55';
            optionBtns[idx].style.borderColor = '#ff2d55';
            optionBtns[idx].style.boxShadow = '0 0 15px rgba(255, 45, 85, 0.6)';
            
            optionBtns[qData.a].style.background = '#39ff14';
            optionBtns[qData.a].style.color = '#000000';
            optionBtns[qData.a].style.borderColor = '#39ff14';
            
            if (feedbackBox) {
                feedbackBox.style.color = '#ff2d55';
                feedbackBox.innerHTML = `<i class="fas fa-times-circle me-2"></i> WRONG! NEEL SEZ: DIRECT INFORMATION ERROR! 💀`;
            }
            if (this.playSound) this.playSound('hit');
            
            // Glitch screen vibrates
            document.body.classList.add('screen-glitch');
            setTimeout(() => document.body.classList.remove('screen-glitch'), 450);
            
            // Slide transition out
            setTimeout(() => {
                if (questionCard) {
                    questionCard.style.opacity = '0';
                    questionCard.style.transform = 'translateX(-100px)';
                }
                setTimeout(() => {
                    this.quizIndex++;
                    this.showQuizQuestion();
                }, 350);
            }, 2200);
        }
    }
}

window.ArcadeGameZone = ArcadeGameZone;
