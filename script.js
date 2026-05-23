/**
 * ==========================================================================
 * MATH FLIGHT - ENGINE DO JOGO (HTML5 CANVAS, WEB AUDIO API & FÍSICA 2D)
 * ==========================================================================
 */

// 1. GERENCIADOR DE EFEITOS SONOROS (WEB AUDIO API SINTETIZADA)
class SoundEffects {
    constructor() {
        this.ctx = null;
    }

    // Inicializa o contexto de áudio sob demanda após interação do usuário (segurança do navegador)
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Som curto de Clique de Botão
    playClick() {
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime); // Tom agudo
        osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.05);

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.05);
    }

    // Som Alegre de Sucesso / Acerto (Arpejo Ascendente 8-bit)
    playSuccess() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const gain = this.ctx.createGain();
        gain.connect(this.ctx.destination);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        // Nota 1 (Dó)
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(523.25, now); // C5
        osc1.connect(gain);
        osc1.start(now);
        osc1.stop(now + 0.1);

        // Nota 2 (Mi)
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc2.connect(gain);
        osc2.start(now + 0.08);
        osc2.stop(now + 0.18);

        // Nota 3 (Sol)
        const osc3 = this.ctx.createOscillator();
        osc3.type = 'triangle';
        osc3.frequency.setValueAtTime(783.99, now + 0.16); // G5
        osc3.connect(gain);
        osc3.start(now + 0.16);
        osc3.stop(now + 0.3);
    }

    // Som de Colisão / Dano (Decrescente de Baixa Frequência + Ruído)
    playError() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        // Começa em frequência média e cai abruptamente (efeito de queda/impacto)
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(60, now + 0.25);

        // Envelope de volume
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        // Filtro passa-baixas para deixar o som mais encorpado e menos irritante
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, now);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
    }

    // Melodia Triste de Fim de Jogo (Game Over)
    playGameOver() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const gain = this.ctx.createGain();
        gain.connect(this.ctx.destination);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1.2);

        const notes = [293.66, 277.18, 261.63, 220.00]; // D4, C#4, C4, A3 (Descendente menor)
        const durations = [0.2, 0.2, 0.2, 0.5];
        let delay = 0;

        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + delay);
            
            const noteGain = this.ctx.createGain();
            noteGain.gain.setValueAtTime(0.12, now + delay);
            noteGain.gain.exponentialRampToValueAtTime(0.001, now + delay + durations[index]);
            
            osc.connect(noteGain);
            noteGain.connect(this.ctx.destination);
            
            osc.start(now + delay);
            osc.stop(now + delay + durations[index]);
            
            delay += durations[index] * 0.9;
        });
    }
}

const sounds = new SoundEffects();

// 2. SISTEMA DE PARTÍCULAS FÍSICAS
class Particle {
    constructor(x, y, color, type = 'smoke', customSpeed = null) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.type = type; // 'smoke', 'wind', 'star', 'spark' (confete/faísca)
        this.alpha = 1;
        this.life = 0;
        
        if (type === 'smoke') {
            this.maxLife = 30 + Math.random() * 20;
            this.vx = -2 - Math.random() * 2;
            this.vy = (Math.random() - 0.5) * 1;
            this.size = 6 + Math.random() * 8;
        } else if (type === 'spark') {
            this.maxLife = 40 + Math.random() * 20;
            const angle = Math.random() * Math.PI * 2;
            const speed = customSpeed || (2 + Math.random() * 4);
            this.vx = Math.cos(angle) * speed - 2; // se movem para trás também
            this.vy = Math.sin(angle) * speed;
            this.size = 3 + Math.random() * 4;
        } else if (type === 'wind') {
            this.maxLife = 100;
            this.vx = -4 - Math.random() * 6; // vento rápido horizontal
            this.vy = 0;
            this.size = 1 + Math.random() * 2;
            this.alpha = 0.15 + Math.random() * 0.25;
        } else if (type === 'star') {
            this.maxLife = 200;
            this.vx = -0.5 - Math.random() * 0.5; // parallax de fundo lento
            this.vy = 0;
            this.size = 0.8 + Math.random() * 1.5;
            this.alpha = 0.2 + Math.random() * 0.4;
        }
    }

    update(speedMultiplier = 1) {
        this.life++;
        
        if (this.type === 'wind' || this.type === 'star') {
            this.x += this.vx * speedMultiplier;
            // Se sair da tela, reseta
            if (this.x < -100) {
                this.x = 1300;
                this.y = Math.random() * 675;
            }
        } else {
            this.x += this.vx;
            this.y += this.vy;
            
            // Fricção para faíscas
            if (this.type === 'spark') {
                this.vx *= 0.96;
                this.vy *= 0.96;
            }
            
            // Desvanecimento de opacidade
            this.alpha = 1 - (this.life / this.maxLife);
        }
    }

    isAlive() {
        if (this.type === 'wind' || this.type === 'star') return true;
        return this.life < this.maxLife && this.alpha > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        
        ctx.beginPath();
        if (this.type === 'wind') {
            // Desenha o vento como uma linha fina
            ctx.strokeStyle = this.color;
            ctx.lineWidth = this.size;
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + 40, this.y);
            ctx.stroke();
        } else {
            // Círculo normal
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

// 3. CLASSE DO AVIÃO CONTROLADO PELO JOGADOR
class Plane {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = 150;
        this.y = 337; // Centro vertical (675 / 2)
        this.width = 75;
        this.height = 42;
        
        // Física e Movimentação
        this.vx = 0;
        this.vy = 0;
        this.ax = 0;
        this.ay = 0;
        
        this.accel = 0.5;
        this.friction = 0.90; // Inércia física incrível
        this.maxSpeed = 7;
        
        this.angle = 0;      // Inclinação visual
        this.propellerAngle = 0; // Giro da hélice
        
        this.damageFlash = false;
        this.damageFlashTimer = 0;
    }

    triggerDamageFlash() {
        this.damageFlash = true;
        this.damageFlashTimer = 90; // Pisca por 90 frames (~1.5 segundos)
    }

    update(keys) {
        // Hélice girando continuamente
        this.propellerAngle += 0.45;

        // Gerenciar timer de dano/piscada
        if (this.damageFlash) {
            this.damageFlashTimer--;
            if (this.damageFlashTimer <= 0) {
                this.damageFlash = false;
            }
        }

        // 1. Processar entradas do jogador (Acelerações)
        this.ax = 0;
        this.ay = 0;

        if (keys['ArrowUp'] || keys['KeyW'] || keys['w'] || keys['W']) {
            this.ay = -this.accel;
        }
        if (keys['ArrowDown'] || keys['KeyS'] || keys['s'] || keys['S']) {
            this.ay = this.accel;
        }
        if (keys['ArrowLeft'] || keys['KeyA'] || keys['a'] || keys['A']) {
            this.ax = -this.accel;
        }
        if (keys['ArrowRight'] || keys['KeyD'] || keys['d'] || keys['D']) {
            this.ax = this.accel;
        }

        // 2. Atualizar velocidade física por aceleração
        this.vx += this.ax;
        this.vy += this.ay;

        // Aplicar fricção (desaceleração por inércia)
        this.vx *= this.friction;
        this.vy *= this.friction;

        // Limitar velocidade máxima
        const currentSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (currentSpeed > this.maxSpeed) {
            this.vx = (this.vx / currentSpeed) * this.maxSpeed;
            this.vy = (this.vy / currentSpeed) * this.maxSpeed;
        }

        // 3. Atualizar posição
        this.x += this.vx;
        this.y += this.vy;

        // Inclinação angular baseada na velocidade vertical (ângulo suave de subida/descida)
        this.angle = this.vy * 0.04;

        // 4. Limitar o avião dentro dos limites da tela
        const marginX = 20;
        const marginY = 30;
        
        if (this.x < marginX) {
            this.x = marginX;
            this.vx = 0;
        }
        if (this.x > 1200 - this.width - marginX) {
            this.x = 1200 - this.width - marginX;
            this.vx = 0;
        }
        if (this.y < marginY) {
            this.y = marginY;
            this.vy = 0;
        }
        if (this.y > 675 - this.height - marginY) {
            this.y = 675 - this.height - marginY;
            this.vy = 0;
        }
    }

    draw(ctx) {
        // Efeito de piscar caso esteja invulnerável/recebeu dano
        if (this.damageFlash && Math.floor(this.damageFlashTimer / 5) % 2 === 0) {
            return;
        }

        ctx.save();
        
        // Rotaciona o avião baseado no ângulo de voo
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.angle);

        // Coordenadas locais (centralizadas na rotação)
        const w = this.width;
        const h = this.height;
        
        // 1. ASA TRASEIRA (Estabilizador)
        ctx.fillStyle = '#ff3b30'; // Vermelho vibrante
        ctx.beginPath();
        ctx.moveTo(-w/2 + 5, -h/2 + 10);
        ctx.lineTo(-w/2 + 20, -h/2 - 10);
        ctx.lineTo(-w/2 + 35, -h/2 + 10);
        ctx.closePath();
        ctx.fill();

        // 2. CORPO DO AVIÃO (Fuselagem)
        // Gradiente metálico amarelo premium
        const bodyGrad = ctx.createLinearGradient(-w/2, 0, w/2, 0);
        bodyGrad.addColorStop(0, '#f59e0b'); // Laranja-escuro
        bodyGrad.addColorStop(0.3, '#fbbf24'); // Amarelo sol
        bodyGrad.addColorStop(0.9, '#fef08a'); // Amarelo claro
        
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        // Nariz do avião arredondado
        ctx.moveTo(w/2 - 15, h/2 - 18);
        ctx.quadraticCurveTo(w/2, 0, w/2 - 15, -h/2 + 18);
        // Corpo superior
        ctx.lineTo(-w/2 + 15, -h/2 + 12);
        // Cauda fina
        ctx.quadraticCurveTo(-w/2, 0, -w/2 + 5, h/2 - 8);
        ctx.lineTo(w/2 - 15, h/2 - 18);
        ctx.closePath();
        ctx.fill();

        // 3. CABINE DE VIDRO (Cockpit)
        const glassGrad = ctx.createLinearGradient(0, -15, 20, 0);
        glassGrad.addColorStop(0, '#38bdf8'); // Azul translúcido
        glassGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = glassGrad;
        ctx.beginPath();
        ctx.arc(10, -5, 12, Math.PI, Math.PI * 1.8);
        ctx.lineTo(22, -5);
        ctx.closePath();
        ctx.fill();
        
        // Reflexo de luz na cabine
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, -5, 10, Math.PI * 1.2, Math.PI * 1.5);
        ctx.stroke();

        // 4. ASA DIANTEIRA PRINCIPAL (Desenha embaixo e por cima do corpo para dar 3D)
        ctx.fillStyle = '#1e3a8a'; // Azul marinho
        ctx.beginPath();
        ctx.moveTo(-15, h/2 - 8);
        ctx.lineTo(-5, h/2 + 18);
        ctx.lineTo(20, h/2 + 18);
        ctx.lineTo(15, h/2 - 8);
        ctx.closePath();
        ctx.fill();
        
        // Asa superior de perspectiva
        ctx.fillStyle = '#2563eb'; // Azul real brilhante
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.lineTo(5, h/2 + 22);
        ctx.lineTo(22, h/2 + 22);
        ctx.lineTo(12, -5);
        ctx.closePath();
        ctx.fill();

        // Flaps da asa (Detalhe vermelho nas pontas das asas)
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(5, h/2 + 22);
        ctx.lineTo(1, h/2 + 22);
        ctx.lineTo(8, h/2 + 17);
        ctx.lineTo(12, h/2 + 17);
        ctx.closePath();
        
        // 5. HELICE E EIXO
        // Eixo da hélice
        ctx.fillStyle = '#475569';
        ctx.fillRect(w/2 - 5, -4, 8, 8);

        // Hélice animada (Gira com base no propellerAngle)
        ctx.save();
        ctx.translate(w/2 + 3, 0);
        ctx.rotate(this.propellerAngle);
        
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(0, 22);
        ctx.stroke();
        
        // Pontas coloridas da hélice
        ctx.fillStyle = '#ff8f00';
        ctx.beginPath();
        ctx.arc(0, -22, 2.5, 0, Math.PI * 2);
        ctx.arc(0, 22, 2.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();

        ctx.restore();
    }
}

// 4. CLASSE DAS NUVENS MATEMÁTICAS
class Cloud {
    constructor(x, y, value, isCorrect) {
        this.x = x;
        this.y = y;
        this.value = value;
        this.isCorrect = isCorrect;
        
        this.radius = 45; // Raio básico de colisão
        this.width = 110;
        this.height = 70;
        
        this.floatOffset = Math.random() * Math.PI * 2; // Offset para flutuação senoidal individual
        this.floatSpeed = 0.03 + Math.random() * 0.02;
        
        this.speed = 0; // Configurado pelo Game dependendo da pontuação
        
        // Elementos procedimentais da nuvem (círculos fofos)
        this.circles = [
            { rx: -35, ry: 0, r: 35 },
            { rx: -10, ry: -15, r: 42 },
            { rx: 20, ry: -10, r: 38 },
            { rx: 40, ry: 10, r: 32 },
            { rx: 10, ry: 15, r: 35 },
            { rx: -20, ry: 15, r: 30 }
        ];
    }

    update(speedMultiplier) {
        this.x -= this.speed * speedMultiplier;
        
        // Flutuação senoidal suave vertical
        this.floatOffset += this.floatSpeed;
        this.y += Math.sin(this.floatOffset) * 0.45;
    }

    draw(ctx) {
        ctx.save();
        
        // Sombra suave fofa para a nuvem
        ctx.shadowColor = 'rgba(15, 23, 42, 0.15)';
        ctx.shadowBlur = 15;
        ctx.shadowOffsetY = 8;

        // Gradiente fofo interno da nuvem
        const grad = ctx.createLinearGradient(this.x, this.y - 30, this.x, this.y + 30);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.85, '#f1f5f9');
        grad.addColorStop(1, '#cbd5e1'); // Sombreado de baixo
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        
        // Desenha cada círculo fofo da nuvem
        this.circles.forEach(c => {
            ctx.arc(this.x + c.rx, this.y + c.ry, c.r, 0, Math.PI * 2);
        });
        
        ctx.closePath();
        ctx.fill();
        
        // Desativa a sombra antes de desenhar o texto matemático
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // DESENHAR O NÚMERO NA NUVEM
        ctx.fillStyle = '#0f172a'; // Escuro para contraste perfeito no branco
        ctx.font = '900 28px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.value, this.x, this.y + 2);
        
        ctx.restore();
    }

    // Colisão simplificada por círculo e raio para precisão matemática
    checkCollision(plane) {
        // Encontra o ponto mais próximo do avião ao centro da nuvem
        const closestX = Math.max(plane.x, Math.min(this.x, plane.x + plane.width));
        const closestY = Math.max(plane.y, Math.min(this.y, plane.y + plane.height));
        
        // Distância Euclidiana
        const dx = this.x - closestX;
        const dy = this.y - closestY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Colide se a distância for menor que o raio de segurança da nuvem
        return distance < this.radius;
    }
}

// 5. CONTROLADOR MESTRE DO JOGO
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Configuração física interna do Canvas para 16:9
        this.canvas.width = 1200;
        this.canvas.height = 675;

        // Estados do Jogo: 'START', 'PLAYING', 'GAMEOVER'
        this.state = 'START';
        
        // Elementos de Jogo
        this.plane = new Plane();
        this.clouds = [];
        this.particles = [];
        
        // Lógica Matemática
        this.currentEquation = '';
        this.correctAnswer = 0;
        
        // Controle de Pontos e Vidas
        this.score = 0;
        this.lives = 5;
        this.highScore = parseInt(localStorage.getItem('mathFlight_highScore')) || 0;
        
        // Teclado
        this.keys = {};
        
        // Multiplicador de Velocidade (Dificuldade Progressiva)
        this.speedMultiplier = 1.0;
        this.baseCloudSpeed = 3.5;

        // Inicialização de Elementos Decorativos de Fundo
        this.initBackgroundParticles();
        
        // Registro de Eventos
        this.registerEvents();
        
        // Iniciar Game Loop
        this.lastTime = 0;
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    // Criar estrelas e nuvens decorativas estáticas que flutuam eternamente no fundo
    initBackgroundParticles() {
        // Estrelas diurnas sutis brilhando ao fundo (Parallax lento)
        for (let i = 0; i < 40; i++) {
            this.particles.push(new Particle(
                Math.random() * 1200,
                Math.random() * 675,
                'rgba(255, 255, 255, 0.45)',
                'star'
            ));
        }

        // Linhas de vento correndo
        for (let i = 0; i < 10; i++) {
            this.particles.push(new Particle(
                Math.random() * 1200,
                Math.random() * 675,
                'rgba(255, 255, 255, 0.25)',
                'wind'
            ));
        }
    }

    // Gerencia o teclado e botões do HTML
    registerEvents() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            
            // Atalhos rápidos para teclado
            if (e.code === 'Space' || e.code === 'Enter') {
                if (this.state === 'START') {
                    this.startGame();
                } else if (this.state === 'GAMEOVER') {
                    this.restartGame();
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        // Botões da UI
        document.getElementById('startButton').addEventListener('click', () => {
            sounds.playClick();
            this.startGame();
        });

        document.getElementById('restartButton').addEventListener('click', () => {
            sounds.playClick();
            this.restartGame();
        });

        // Impedir scroll de tela usando teclas direcionais no navegador
        window.addEventListener('keydown', (e) => {
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) > -1) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    // Iniciar jogo
    startGame() {
        this.state = 'PLAYING';
        this.score = 0;
        this.lives = 5;
        this.speedMultiplier = 1.0;
        
        this.plane.reset();
        this.clouds = [];
        
        // Limpar partículas temporárias de jogo mantendo apenas fundo
        this.particles = this.particles.filter(p => p.type === 'star' || p.type === 'wind');
        
        this.generateEquation();
        this.updateHud();

        // Transição CSS dos menus
        document.getElementById('startScreen').classList.remove('active');
        document.getElementById('gameOverScreen').classList.remove('active');
    }

    // Reiniciar jogo
    restartGame() {
        this.startGame();
    }

    // LÓGICA GERADORA DE MATEMÁTICA INTELIGENTE
    generateEquation() {
        let num1, num2, operator, answer;
        
        // DIFICULDADE PROGRESSIVA BASEADA NO SCORE
        if (this.score < 6) {
            // Nível 1: Soma e subtração simples (1 a 10)
            operator = Math.random() < 0.5 ? '+' : '-';
            if (operator === '+') {
                num1 = Math.floor(Math.random() * 9) + 2; // 2 a 10
                num2 = Math.floor(Math.random() * 9) + 2;
                answer = num1 + num2;
            } else {
                num1 = Math.floor(Math.random() * 8) + 5; // 5 a 12
                num2 = Math.floor(Math.random() * (num1 - 2)) + 2; // Evita resultado 0 ou menor
                answer = num1 - num2;
            }
        } else if (this.score < 16) {
            // Nível 2: Números até 20 e introdução de Multiplicação de 2 a 5
            const rand = Math.random();
            if (rand < 0.35) {
                operator = '+';
                num1 = Math.floor(Math.random() * 15) + 5; // 5 a 20
                num2 = Math.floor(Math.random() * 15) + 5;
                answer = num1 + num2;
            } else if (rand < 0.7) {
                operator = '-';
                num1 = Math.floor(Math.random() * 16) + 10; // 10 a 25
                num2 = Math.floor(Math.random() * (num1 - 4)) + 3;
                answer = num1 - num2;
            } else {
                operator = '×';
                num1 = Math.floor(Math.random() * 4) + 2; // 2 a 5
                num2 = Math.floor(Math.random() * 8) + 2; // 2 a 9
                answer = num1 * num2;
            }
        } else {
            // Nível 3: Soma/Subtração até 50 e Multiplicação até 9x9
            const rand = Math.random();
            if (rand < 0.3) {
                operator = '+';
                num1 = Math.floor(Math.random() * 35) + 10;
                num2 = Math.floor(Math.random() * 35) + 10;
                answer = num1 + num2;
            } else if (rand < 0.6) {
                operator = '-';
                num1 = Math.floor(Math.random() * 40) + 20;
                num2 = Math.floor(Math.random() * (num1 - 5)) + 5;
                answer = num1 - num2;
            } else {
                operator = '×';
                num1 = Math.floor(Math.random() * 7) + 3; // 3 a 9
                num2 = Math.floor(Math.random() * 8) + 2; // 2 a 9
                answer = num1 * num2;
            }
        }

        this.correctAnswer = answer;
        
        // Define o texto da equação
        const displayOp = operator === '×' ? '×' : operator;
        this.currentEquation = `${num1} ${displayOp} ${num2} = ?`;
        
        // Cria as nuvens com alternativas plausíveis
        this.spawnClouds(answer, num1, num2, operator);
    }

    // Criar nuvens em posições espaçadas fora da tela com alternativas plausíveis
    spawnClouds(correctVal, n1, n2, op) {
        this.clouds = [];
        
        // Gerar 2 alternativas incorretas plausíveis e únicas
        const wrongAnswers = new Set();
        
        while (wrongAnswers.size < 2) {
            let fake;
            const variance = Math.floor(Math.random() * 3) + 1; // Pequena flutuação (1, 2 ou 3)
            const addOrSub = Math.random() < 0.5 ? 1 : -1;
            
            if (op === '+') {
                // Erros de soma comum (esquecer de somar tudo, somar 1 a mais, somar 10 a mais)
                const choices = [
                    correctVal + variance * addOrSub,
                    correctVal + 10 * addOrSub,
                    Math.abs(n1 - n2) // confundir + com -
                ];
                fake = choices[Math.floor(Math.random() * choices.length)];
            } else if (op === '-') {
                // Erros de subtração comum (errar unidade, inverter números, somar ao invés de subtrair)
                const choices = [
                    correctVal + variance * addOrSub,
                    n1 + n2, // confundir - com +
                    correctVal + 5 * addOrSub
                ];
                fake = choices[Math.floor(Math.random() * choices.length)];
            } else if (op === '×') {
                // Erros de multiplicação clássicos (somar ao invés de multiplicar, errar a tabuada por 1 termo)
                const choices = [
                    correctVal + n1 * addOrSub,
                    correctVal + n2 * addOrSub,
                    n1 + n2, // erro clássico: 4x3 = 7
                    correctVal + variance * addOrSub
                ];
                fake = choices[Math.floor(Math.random() * choices.length)];
            }

            // Garante que a alternativa incorreta seja positiva, diferente da correta e única
            if (fake > 0 && fake !== correctVal) {
                wrongAnswers.add(fake);
            }
        }

        const alternatives = [
            { value: correctVal, isCorrect: true },
            ...Array.from(wrongAnswers).map(v => ({ value: v, isCorrect: false }))
        ];

        // Embaralha as alternativas (Algoritmo Fisher-Yates)
        for (let i = alternatives.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [alternatives[i], alternatives[j]] = [alternatives[j], alternatives[i]];
        }

        // Posiciona as nuvens verticalmente de forma espaçada
        // Altura útil do canvas: 120 a 580 pixels
        const heights = [180, 337, 500];
        
        // Embaralhar as alturas para que a resposta correta não fique sempre no mesmo trilho
        for (let i = heights.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [heights[i], heights[j]] = [heights[j], heights[i]];
        }

        // Instancia as nuvens
        // Primeira nuvem em X=1300, segunda em X=1480, terceira em X=1660 para não virem todas juntas
        alternatives.forEach((alt, index) => {
            const cloudX = 1350 + (index * 200); // Espaçamento horizontal perfeito de reação
            const cloudY = heights[index];
            const cloud = new Cloud(cloudX, cloudY, alt.value, alt.isCorrect);
            
            // Velocidade das nuvens
            cloud.speed = this.baseCloudSpeed;
            this.clouds.push(cloud);
        });
    }

    // Verifica colisões entre o avião e as nuvens de resposta
    checkCollisions() {
        if (this.plane.damageFlash && this.plane.damageFlashTimer > 60) {
            // Invulnerabilidade temporária logo após tomar dano
            return;
        }

        for (let i = 0; i < this.clouds.length; i++) {
            const cloud = this.clouds[i];
            
            if (cloud.checkCollision(this.plane)) {
                if (cloud.isCorrect) {
                    // 1. COLIDIU COM A CORRETA: ACERTOU!
                    this.score++;
                    sounds.playSuccess();
                    
                    // Explosão de confetes verdes festivos na posição da nuvem
                    this.spawnExplosion(cloud.x, cloud.y, '#22c55e', 25);
                    
                    // Incremento suave da dificuldade
                    this.speedMultiplier += 0.05;

                    // Remove todas as nuvens da rodada com efeito e gera nova conta
                    this.clouds = [];
                    
                    setTimeout(() => {
                        this.generateEquation();
                        this.updateHud();
                    }, 200);

                } else {
                    // 2. COLIDIU COM A INCORRETA: ERROU!
                    this.lives--;
                    sounds.playError();
                    
                    // Flash vermelho na tela inteira
                    const dmg = document.getElementById('damageOverlay');
                    dmg.classList.remove('flash');
                    void dmg.offsetWidth; // Força reflow para reiniciar animação
                    dmg.classList.add('flash');

                    // Explosão agressiva de faíscas vermelhas e cinzas
                    this.spawnExplosion(cloud.x, cloud.y, '#ef4444', 20);
                    this.spawnExplosion(this.plane.x + this.plane.width, this.plane.y + this.plane.height/2, '#475569', 10);
                    
                    // Piscar o avião por feedback de dano
                    this.plane.triggerDamageFlash();

                    // Remove apenas a nuvem incorreta colidida para não bater nela de novo
                    this.clouds.splice(i, 1);
                    
                    this.updateHud();

                    // Verifica fim de jogo
                    if (this.lives <= 0) {
                        this.triggerGameOver();
                    }
                }
                break;
            }
        }
    }

    // Spawna uma explosão física de partículas coloridas
    spawnExplosion(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x, y, color, 'spark'));
        }
    }

    // Atualiza o HUD HTML
    updateHud() {
        // Formata score com zeros à esquerda
        const formattedScore = String(this.score).padStart(3, '0');
        document.getElementById('scoreDisplay').innerText = formattedScore;
        
        // Equação
        document.getElementById('equationDisplay').innerText = this.currentEquation;
        
        // Atualiza os corações visualmente
        const hearts = document.querySelectorAll('.heart');
        hearts.forEach(heart => {
            const index = parseInt(heart.getAttribute('data-index'));
            if (index <= this.lives) {
                heart.classList.add('active');
            } else {
                heart.classList.remove('active');
            }
        });
    }

    // Processa o fim de jogo
    triggerGameOver() {
        this.state = 'GAMEOVER';
        sounds.playGameOver();

        // Atualizar recorde no LocalStorage
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('mathFlight_highScore', this.highScore);
        }

        // Atualiza pontuações finais na tela
        document.getElementById('finalScore').innerText = this.score;
        document.getElementById('highScore').innerText = this.highScore;

        // Mostra tela de Game Over
        document.getElementById('gameOverScreen').classList.add('active');
    }

    // GAME LOOP PRINCIPAL A 60FPS
    gameLoop(time) {
        const delta = time - this.lastTime;
        this.lastTime = time;

        this.update();
        this.draw();

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    // Atualização de dados físicos
    update() {
        // 1. Partículas Decorativas de Fundo atualizam sempre para manter dinamismo das telas
        this.particles.forEach(p => p.update(this.speedMultiplier));
        
        // Remove partículas temporárias mortas (mantendo vento/estrelas)
        this.particles = this.particles.filter(p => p.isAlive());

        if (this.state === 'PLAYING') {
            // 2. Atualizar o avião do jogador
            this.plane.update(this.keys);

            // Gerar rastro de fumaça da turbina do avião (frequência moderada)
            if (Math.random() < 0.45) {
                const smokeX = this.plane.x + 2;
                const smokeY = this.plane.y + this.plane.height / 2 + 5;
                this.particles.push(new Particle(smokeX, smokeY, 'rgba(255, 255, 255, 0.4)', 'smoke'));
            }

            // 3. Atualizar nuvens matemáticas da rodada
            let hasCorrectCloudVisible = false;
            
            this.clouds.forEach(cloud => {
                cloud.update(this.speedMultiplier);
                if (cloud.isCorrect) {
                    hasCorrectCloudVisible = true;
                }
            });

            // 4. Se a nuvem correta passar direto pela tela sem colisão, gera uma nova rodada matemática
            // Isso evita travamento caso o jogador decida desviar de tudo e a nuvem correta suma pela esquerda
            const outOfBounds = this.clouds.length > 0 && this.clouds.every(c => c.x < -150);
            
            if (outOfBounds || (this.clouds.length > 0 && !hasCorrectCloudVisible && this.clouds.every(c => c.x < this.plane.x - 100))) {
                // Nova chance/Nova rodada
                this.generateEquation();
                this.updateHud();
            }

            // 5. Verificar colisões
            this.checkCollisions();
        }
    }

    // Renderização no Canvas
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 1. DESENHAR FUNDO DINÂMICO
        // Como definimos um gradiente em CSS no container do canvas, o canvas pode ser transparente,
        // mas desenharemos um degradê sutil ou efeitos de luz solar para visual premium.
        const sunGrad = this.ctx.createRadialGradient(1050, 80, 10, 1050, 80, 250);
        sunGrad.addColorStop(0, 'rgba(255, 253, 237, 0.25)'); // Brilho do sol ao fundo
        sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        this.ctx.fillStyle = sunGrad;
        this.ctx.beginPath();
        this.ctx.arc(1050, 80, 250, 0, Math.PI * 2);
        this.ctx.fill();

        // 2. DESENHAR PARTÍCULAS (estrelas e ventos)
        this.particles.forEach(p => p.draw(this.ctx));

        // 3. DESENHAR NUVENS MATEMÁTICAS
        if (this.state === 'PLAYING') {
            this.clouds.forEach(cloud => cloud.draw(this.ctx));
        }

        // 4. DESENHAR AVIÃO
        // O avião também pode aparecer na tela inicial voando suave no centro de forma decorativa!
        if (this.state === 'PLAYING') {
            this.plane.draw(this.ctx);
        } else if (this.state === 'START') {
            // Avião flutuando em slow motion na tela inicial para efeito WOW!
            const floatY = 320 + Math.sin(Date.now() * 0.0035) * 18;
            this.plane.x = 220;
            this.plane.y = floatY;
            this.plane.angle = Math.sin(Date.now() * 0.0035) * 0.08;
            this.plane.propellerAngle += 0.3;
            
            // Fumaça sutil na tela inicial
            if (Math.random() < 0.2) {
                this.particles.push(new Particle(this.plane.x + 2, this.plane.y + 25, 'rgba(255, 255, 255, 0.3)', 'smoke'));
            }
            
            this.plane.draw(this.ctx);
        }
    }
}

// Inicializa a instância do jogo assim que a página carrega completamente
window.addEventListener('DOMContentLoaded', () => {
    window.gameInstance = new Game();
});
