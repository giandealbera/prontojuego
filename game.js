/* ==========================================================================
   UNA NOCHE EN PRONTO - BOLICHE SIMULATOR - GAME ENGINE (game.js)
   Full System Logic: Interconnected Loop, Web Audio API, Event Cards Engine,
   Daily Voucher Quota (30 drinks/night), Gender & Archetypes, Goals System,
   Winner Data Telemetry Collection & Local Storage Registry.
   ========================================================================== */

(function () {
    "use strict";

    // --------------------------------------------------------------------------
    // 1. WEB AUDIO API SYNTHESIZER (No external audio files required)
    // --------------------------------------------------------------------------
    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.enabled = true;
        }

        init() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
        }

        playClick() {
            if (!this.enabled || !this.ctx) return;
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(600, this.ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.05);
                gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start();
                osc.stop(this.ctx.currentTime + 0.05);
            } catch (e) {}
        }

        playCashRegister() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(987.77, now); // B5
                osc.frequency.setValueAtTime(1318.51, now + 0.08); // E6
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.25);
            } catch (e) {}
        }

        playAlert() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.linearRampToValueAtTime(150, now + 0.2);
                gain.gain.setValueAtTime(0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.2);
            } catch (e) {}
        }

        playVictory() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
                notes.forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.12);
                    gain.gain.setValueAtTime(0.2, now + idx * 0.12);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.12 + 0.3);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.12);
                    osc.stop(now + idx * 0.12 + 0.3);
                });
            } catch (e) {}
        }
    }

    const sfx = new SoundEngine();
    const PRIZE_WINNERS = 10;
    const PRIZE_PLAYER_POOL = 2000;
    const PRIZE_WIN_PROBABILITY = PRIZE_WINNERS / PRIZE_PLAYER_POOL;
    const DAILY_VOUCHER_QUOTA = PRIZE_WINNERS;

    // --------------------------------------------------------------------------
    // TOAST NOTIFICATION
    // --------------------------------------------------------------------------
    function switchTab(target) {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
        const btn = document.querySelector(`.tab-btn[data-target="${target}"]`);
        const panel = document.getElementById(`tab-${target}`);
        if (btn) btn.classList.add("active");
        if (panel) panel.classList.add("active");
    }

    function showToast(message) {
        const existing = document.getElementById("toast-notification");
        if (existing) existing.remove();
        const toast = document.createElement("div");
        toast.id = "toast-notification";
        toast.className = "toast-notification";
        toast.textContent = message;
        const card = document.getElementById("event-card");
        (card || document.body).appendChild(toast);
        setTimeout(() => toast.remove(), 2800);
    }

    // --------------------------------------------------------------------------
    // 2. GAME STATE & CONSTANTS
    // --------------------------------------------------------------------------
    const STATE = {
        playerName: "Nico",
        crushName: "Valentina",
        gender: "male", // 'male' | 'female'
        archetype: "garpa_rondas",
        outfit: "cheto",
        
        turn: 1,
        maxTurns: 30,
        timeString: "23:00 HS",

        // Primary Stats
        energy: 100,
        alcohol: 40,      // Sweet spot: 35-70%
        bladder: 10,
        money: 15000,
        dignity: 80,
        vibes: 50,
        style: 80,        // Outfit style score
        battery: 90,
        crushProgress: 0, // 0 to 100% (located in VIP)

        // Female specific stats
        aura: 75,
        feetFatigue: 0,

        // Group & VIP Mechanics
        vaquita: 0,
        vaquitaTarget: 30000,
        isVipUnlocked: false,
        hasVipWristband: false,
        musicGenre: "reggaeton", // 'reggaeton' | 'techno' | 'cumbia' | 'rkt'
        gameStarted: false,
        gameEnded: false,
        lastScore: 0,
        crushAtPrevia: false,
        barra: "siempre",
        barraName: "La banda de siempre",
        amigo1: "Maxi",
        amigo2: "Rulo",

        // Inventory
        inventory: ["chicle"], // max 6

        // Goals Tracker
        goals: [
            { id: "crush", title: "💘 ¡Que te dé bola tu Crush!", desc: "Llegar al 80% de Conexión con tu Crush", completed: false, epic: true },
            { id: "survival", title: "🎯 Superviviente Nocturno", desc: "Aguantar despierto hasta las 06:00 AM", completed: false },
            { id: "dignity", title: "✨ Noche Digna", desc: "Terminar la noche con 70% o más de Dignidad", completed: false },
            { id: "vibes", title: "😎 Rey/Reina de la Pista", desc: "Alcanzar 80 o más puntos de Onda", completed: false },
            { id: "vip", title: "👑 Infiltrado o Mesa VIP", desc: "Conseguir acceso al sector VIP exclusivo", completed: false },
            { id: "bajon", title: "🌭 El Bajón y Regreso Seguro", desc: "Llegar al bajón final y volver en Uber/salvo", completed: false }
        ]
    };

    const ARCHETYPES = {
        male: [
            { id: "garpa_rondas", name: "El Garpa-Rondas", desc: "Iniciás con +$10.000 extra en la billetera.", icon: "💵" },
            { id: "rey_pogo", name: "El Rey del Pogo", desc: "Iniciás con +20% Energía y resistencia física.", icon: "🕺" },
            { id: "chamuyero", name: "El Chamuyero", desc: "Iniciás con +25 Onda y bono de coraje.", icon: "💬" }
        ],
        female: [
            { id: "reina_pista", name: "La Reina de la Pista", desc: "Iniciás con +25 Onda y +15 Aura social.", icon: "👑" },
            { id: "infiltrada_vip", name: "La VIP Infiltrada", desc: "Tenés acceso al VIP desde el inicio.", icon: "🎫" },
            { id: "conductora", name: "La Conductora", desc: "Iniciás con +30% Resistencia y control.", icon: "🧘" }
        ]
    };

    // --------------------------------------------------------------------------
    // 3. DAILY DRINK VOUCHER REWARD ENGINE & TELEMETRY
    // --------------------------------------------------------------------------
    function getTodayKey() {
        const d = new Date();
        return `pronto_vouchers_${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
    }

    function getClaimedVouchersCount() {
        const key = getTodayKey();
        return parseInt(localStorage.getItem(key) || "0", 10);
    }

    function issueVoucherIfEligible() {
        const key = getTodayKey();
        const currentCount = getClaimedVouchersCount();
        const maxQuota = DAILY_VOUCHER_QUOTA;

        if (currentCount < maxQuota) {
            const newCount = currentCount + 1;
            localStorage.setItem(key, newCount.toString());
            const randomHash = "PRONTO-TRAGO-" + Math.random().toString(36).substring(2, 7).toUpperCase();
            return {
                qualified: true,
                code: randomHash,
                count: newCount,
                max: maxQuota
            };
        } else {
            return {
                qualified: false,
                code: "PRONTO-TRAGO-" + Math.random().toString(36).substring(2, 7).toUpperCase(),
                count: currentCount,
                max: maxQuota
            };
        }
    }

    function saveWinnerToDatabase(winnerPayload) {
        // Save locally
        const dbKey = "pronto_winners_database";
        const existing = JSON.parse(localStorage.getItem(dbKey) || "[]");
        existing.push(winnerPayload);
        localStorage.setItem(dbKey, JSON.stringify(existing));

        // Attempt remote webhook transmission (e.g. Formspree or custom API)
        try {
            fetch("https://formspree.io/f/prontonight_winners", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(winnerPayload)
            }).catch(() => {});
        } catch(e) {}

        console.log("🏆 GANADOR REGISTRADO CON ÉXITO:", winnerPayload);
    }

    // --------------------------------------------------------------------------
    // 4. UI UPDATE ENGINE
    // --------------------------------------------------------------------------
    function updateUI() {
        document.getElementById("player-name").textContent = STATE.playerName;
        document.getElementById("player-avatar").textContent = STATE.gender === "male" ? "🕺" : "💃";
        
        const currentArch = ARCHETYPES[STATE.gender].find(a => a.id === STATE.archetype) || ARCHETYPES[STATE.gender][0];
        document.getElementById("player-archetype").textContent = currentArch.name;

        const totalMins = (STATE.turn - 1) * 15;
        const curH = Math.floor(totalMins / 60) % 24;
        const curM = totalMins % 60;
        STATE.timeString = `${curH < 10 ? '0' + curH : curH}:${curM === 0 ? '00' : (curM < 10 ? '0' + curM : curM)} HS`;
                document.getElementById("time-display").textContent = STATE.timeString;

        STATE.energy = Math.max(0, Math.min(100, STATE.energy));
        STATE.alcohol = Math.max(0, Math.min(100, STATE.alcohol));
        STATE.bladder = Math.max(0, Math.min(100, STATE.bladder));
        STATE.dignity = Math.max(0, Math.min(100, STATE.dignity));
        STATE.battery = Math.max(0, Math.min(100, STATE.battery));
        STATE.crushProgress = Math.max(0, Math.min(100, STATE.crushProgress));
        STATE.vibes = Math.max(0, Math.min(100, STATE.vibes));
        STATE.style = Math.max(0, Math.min(100, STATE.style));
        STATE.money = Math.max(-3000, STATE.money);
        
        if (STATE.gender === "female") {
            STATE.aura = Math.max(0, Math.min(100, Math.round((STATE.dignity * 0.6) + (STATE.style * 0.4))));
            STATE.feetFatigue = Math.max(0, Math.min(100, STATE.feetFatigue));
        }

        document.getElementById("val-energy").textContent = STATE.energy + "%";
        document.getElementById("bar-energy").style.width = STATE.energy + "%";

        document.getElementById("val-alcohol").textContent = STATE.alcohol + "%";
        document.getElementById("bar-alcohol").style.width = STATE.alcohol + "%";

        const alcStatus = document.getElementById("alcohol-status");
        if (STATE.alcohol < 25) {
            alcStatus.textContent = "Sobrio / Inhibido 🥶";
            alcStatus.style.color = "#94a3b8";
        } else if (STATE.alcohol >= 35 && STATE.alcohol <= 70) {
            alcStatus.textContent = "¡Punto Justo / Coraje! ✨";
            alcStatus.style.color = "#00f3ff";
        } else if (STATE.alcohol > 85) {
            alcStatus.textContent = "¡Peligro / Borracho! 🚨";
            alcStatus.style.color = "#ff0055";
        } else {
            alcStatus.textContent = "Entrando en calor 🔥";
            alcStatus.style.color = "#ffb703";
        }

        document.getElementById("val-bladder").textContent = STATE.bladder + "%";
        document.getElementById("bar-bladder").style.width = STATE.bladder + "%";

        document.getElementById("val-money").textContent = "$" + STATE.money.toLocaleString();

        document.getElementById("val-dignity").textContent = STATE.dignity + "%";
        document.getElementById("bar-dignity").style.width = STATE.dignity + "%";

        document.getElementById("val-vibes").textContent = STATE.vibes;

        document.getElementById("val-battery").textContent = STATE.battery + "%";
        document.getElementById("bar-battery").style.width = STATE.battery + "%";

        document.getElementById("val-crush").textContent = STATE.crushProgress + "%";
        document.getElementById("bar-crush").style.width = STATE.crushProgress + "%";

        if (STATE.gender === "female") {
            document.getElementById("stat-aura-box").classList.remove("hidden");
            document.getElementById("stat-feet-box").classList.remove("hidden");
            document.getElementById("val-aura").textContent = STATE.aura + "%";
            document.getElementById("bar-aura").style.width = STATE.aura + "%";
            document.getElementById("val-feet").textContent = STATE.feetFatigue + "%";
            document.getElementById("bar-feet").style.width = STATE.feetFatigue + "%";
        } else {
            document.getElementById("stat-aura-box").classList.add("hidden");
            document.getElementById("stat-feet-box").classList.add("hidden");
        }

        document.getElementById("vaquita-val").textContent = `$${STATE.vaquita.toLocaleString()} / $${STATE.vaquitaTarget.toLocaleString()}`;
        const vaquitaPct = Math.min(100, Math.round((STATE.vaquita / STATE.vaquitaTarget) * 100));
        document.getElementById("bar-vaquita").style.width = vaquitaPct + "%";

        if (STATE.vaquita >= STATE.vaquitaTarget && !STATE.hasVipWristband) {
            STATE.hasVipWristband = true;
            STATE.isVipUnlocked = true;
            checkGoal("vip");
            if (STATE.gameStarted) {
                showToast("🎉 ¡MESA VIP CONFIRMADA! Pulsera asegurada — alcohol, onda y status incluidos. Esta noche es tuya.");
                STATE.alcohol = Math.min(100, STATE.alcohol + 25);
                STATE.vibes = Math.min(100, STATE.vibes + 40);
                STATE.dignity = Math.min(100, STATE.dignity + 30);
                STATE.energy = Math.min(100, STATE.energy + 20);
                STATE.crushProgress = Math.min(100, STATE.crushProgress + 20);
                STATE.style = Math.min(100, STATE.style + 15);
            }
        }

        renderInventory();

        evaluateGoals();
        const completedCount = STATE.goals.filter(g => g.completed).length;
        document.getElementById("goals-count-badge").textContent = `${completedCount}/${STATE.goals.length}`;
    }

    function renderInventory() {
        const container = document.getElementById("inventory-slots");
        container.innerHTML = "";
        
        const itemIcons = {
            chicle: { icon: "🍬", name: "Chicle Menta (+15 Chamuyo)" },
            perfume: { icon: "✨", name: "Perfume (+20 Aura)" },
            powerbank: { icon: "🔋", name: "Powerbank (+50% Batería)" },
            fake_vip: { icon: "🎫", name: "Precinta VIP Trucha" },
            curitas: { icon: "🩹", name: "Curitas (-40% Fatiga)" }
        };

        for (let i = 0; i < 6; i++) {
            const slot = document.createElement("div");
            slot.className = "inv-slot";
            const itemId = STATE.inventory[i];

            if (itemId && itemIcons[itemId]) {
                slot.classList.add("filled");
                slot.textContent = itemIcons[itemId].icon;
                slot.title = itemIcons[itemId].name + " (Haz clic para usar)";
                slot.addEventListener("click", () => useItem(itemId, i));
            } else {
                slot.textContent = "";
            }
            container.appendChild(slot);
        }
    }

    function useItem(itemId, slotIdx) {
        sfx.playClick();
        if (itemId === "chicle") {
            STATE.crushProgress += 15;
            alert("🍬 Usaste Chicle de Menta: ¡Aliento fresco! +15% Conexión con tu Crush.");
        } else if (itemId === "perfume") {
            STATE.style += 20;
            STATE.dignity += 10;
            alert("✨ Te pusiste Perfume Importado: +20 Estilo y +10 Dignidad.");
        } else if (itemId === "powerbank") {
            STATE.battery += 50;
            alert("🔋 Usaste el Powerbank: +50% Batería del celular.");
        } else if (itemId === "fake_vip") {
            STATE.isVipUnlocked = true;
            checkGoal("vip");
            alert("🎫 Te pegaste la Precinta VIP Trucha: ¡Lograste pasar al VIP!");
        } else if (itemId === "curitas") {
            STATE.feetFatigue = Math.max(0, STATE.feetFatigue - 40);
            alert("🩹 Te pusiste Curitas en los pies: Fatiga de tacos reducida un 40%.");
        }
        STATE.inventory.splice(slotIdx, 1);
        updateUI();
    }

    // --------------------------------------------------------------------------
    // 5. GOALS EVALUATION SYSTEM
    // --------------------------------------------------------------------------
    function checkGoal(id) {
        const goal = STATE.goals.find(g => g.id === id);
        if (goal && !goal.completed) {
            goal.completed = true;
            sfx.playVictory();
        }
    }

    function calculateFinalScore() {
        const completedCount = STATE.goals.filter(g => g.completed).length;
        const score =
            (STATE.energy * 8) +
            (STATE.dignity * 10) +
            (STATE.vibes * 9) +
            (STATE.crushProgress * 12) +
            (completedCount * 250) +
            (STATE.isVipUnlocked ? 300 : 0) +
            (STATE.turn > STATE.maxTurns ? 200 : 0);

        return Math.max(0, Math.round(score));
    }

    function buildShareText() {
        const completedCount = STATE.goals.filter(g => g.completed).length;
        const score = STATE.lastScore || calculateFinalScore();
        return `Mi score en Una Noche en Pronto fue ${score} pts. Aguante ${STATE.energy}%, Dignidad ${STATE.dignity}%, Crush ${STATE.crushProgress}%, Metas ${completedCount}/${STATE.goals.length}. Solo ganan ${PRIZE_WINNERS} de cada ${PRIZE_PLAYER_POOL}. #ProntoNight #ProntoArcade`;
    }

    async function shareScoreToInstagram() {
        const status = document.getElementById("share-score-status");
        const shareText = buildShareText();

        try {
            if (navigator.share) {
                await navigator.share({
                    title: "Mi score en Pronto",
                    text: shareText
                });
                if (status) status.textContent = "Listo: elegi Instagram en el menu para subir tu score de Pronto.";
                return;
            }

            await navigator.clipboard.writeText(shareText);
            if (status) status.textContent = "Caption copiado. Pegalo en tu historia o publicacion de Instagram.";
            window.open("https://www.instagram.com/", "_blank", "noopener");
        } catch (e) {
            if (status) status.textContent = shareText;
        }
    }

    function evaluateGoals() {
        if (STATE.crushProgress >= 80) checkGoal("crush");
        if (STATE.turn >= 25) checkGoal("survival");
        if (STATE.dignity >= 70) checkGoal("dignity");
        if (STATE.vibes >= 80) checkGoal("vibes");
        if (STATE.isVipUnlocked) checkGoal("vip");
    }

    // --------------------------------------------------------------------------
    // 6. EVENT DECK ENGINE
    // --------------------------------------------------------------------------
    const EVENT_DECK = [
        {
            id: "previa_inicio", turnMin: 2, turnMax: 3, used: false,
            zone: "PREVIA - 00:00 HS", emoji: "🏠",
            title: "Arrancan las previas con la banda",
            desc: () => `Son las 12 de la noche. Estan todos en lo de ${STATE.amigo2} preparando la previa antes de entrar a Pronto!. ${STATE.crushName} subio una historia desde el VIP. ¿Como arrancas la noche?`,
            choices: () => [
                { title: "Arrancar firme en la previa e invitar una ronda", effect: "+20% Alcohol, -$3.000, +10 Onda", action: () => { STATE.money -= 3000; STATE.alcohol += 20; STATE.vibes += 10; STATE.bladder += 15; } },
                { title: "Organizar la vaquita para la Mesa VIP", effect: "+$5.000 a la Vaquita, +10 Dignidad", action: () => { STATE.vaquita += 5000; STATE.dignity += 10; } },
                { title: "Mantenerte sobrio y guardar energia para el boliche", effect: "+15% Energia", action: () => { STATE.energy += 15; } }
            ]
        },
        {
            id: "previa_foto_insta", turnMin: 3, turnMax: 5, used: false,
            zone: "PREVIA - 00:15 HS", emoji: "📸",
            title: "La foto de Instagram de la previa",
            desc: () => `Alguien saca la camara y propone subir una foto del grupo a las historias. Si ${STATE.crushName} te ve, puede que te de like.`,
            choices: () => [
                { title: "Subir la foto y tagear a todos (incluida la crush)", effect: "Azar: 60% chance que tu crush de like (+20 Conexion)", action: () => { STATE.battery -= 8; if (Math.random() < 0.6) { STATE.crushProgress += 20; showToast("💖 ¡" + STATE.crushName + " le dio like a tu historia!"); } else { showToast("👀 Vieron tu historia pero no dieron like..."); } } },
                { title: "Subir una story tuya solo, posando bien", effect: "-10% Bateria, +15 Onda", action: () => { STATE.battery -= 10; STATE.vibes += 15; } },
                { title: "No subir nada, guardar bateria para mas tarde", effect: "Bateria intacta, +5 Dignidad", action: () => { STATE.dignity += 5; } }
            ]
        },
        {
            id: "previa_nunca_nunca", turnMin: 3, turnMax: 5, used: false,
            zone: "PREVIA - 00:30 HS", emoji: "🎲",
            title: "Nunca Nunca con la banda",
            desc: () => `Arrancan un Nunca Nunca. Te toca la pregunta: "Nunca nunca mande un mensaje de texto borracho a alguien que no debia". ¿Que haces?`,
            choices: () => [
                { title: "Beber y confesar (sos honesto, suben el alcohol)", effect: "+15% Alcohol, +10 Onda, -5 Dignidad", action: () => { STATE.alcohol += 15; STATE.vibes += 10; STATE.dignity -= 5; STATE.bladder += 10; } },
                { title: "No beber y mentir descaradamente", effect: "+10 Dignidad (por ahora...)", action: () => { STATE.dignity += 10; if (Math.random() < 0.4) { STATE.dignity -= 20; alert("🤦 Te descubrieron mintiendo. Todo el grupo te cargó. (-20 Dignidad)"); } } },
                { title: "Inventar una historia epica para esquivar la pregunta", effect: "Azar: 70% +15 Onda / 30% -10 Dignidad", action: () => { if (Math.random() < 0.7) { STATE.vibes += 15; showToast("🎤 ¡Tu historia fue epica! +15 Onda"); } else { STATE.dignity -= 10; showToast("😬 Nadie te creyó..."); } } }
            ]
        },
        {
            id: "previa_botella_rota", turnMin: 4, turnMax: 6, used: false,
            zone: "PREVIA - 00:45 HS", emoji: "🍾",
            title: () => `${STATE.amigo1} rompio una botella`,
            desc: () => `${STATE.amigo1}, el mas borracho del grupo, tiro una botella de Fernet y se rompio en pedazos en el piso. Los padres del anfitrio estan abajo. ${STATE.amigo1} te pide que juntes los vidrios mientras el distrae a los viejos.`,
            choices: () => [
                { title: "Juntar los vidrios rapido y en silencio (el amigo te debe una)", effect: "65% exito: +25 Dignidad / 35% los padres bajan igual: -20 Dignidad", action: () => { if (Math.random() < 0.65) { STATE.dignity += 25; showToast("✨ ¡Lo lograste! Los vidrios juntos y los padres no se enteraron."); } else { STATE.dignity -= 20; STATE.energy -= 10; showToast("😱 Los padres bajaron igual. Drama total."); } } },
                { title: () => `Dejar que ${STATE.amigo1} se las arregle solo`, effect: "-15 Dignidad (mal amigo), pero no te arriesgas", action: () => { STATE.dignity -= 15; } },
                { title: "Proponer que todos se vayan YA antes de que lleguen los padres", effect: "+10 Onda (epico), pero salen 30 min antes: +1 turno de boliche extra", action: () => { STATE.vibes += 10; STATE.energy -= 5; showToast("🏃 ¡Salida de emergencia! La previa termina antes pero llegan antes a Pronto!."); } }
            ]
        },
        {
            id: "previa_beer_pong", turnMin: 5, turnMax: 7, used: false,
            zone: "PREVIA - 01:00 HS", emoji: "🏓",
            title: "Beer Pong de la previa",
            desc: () => `Arman la mesa de beer pong. Si ganas, todos te festejan. Si perdes, te tomas los vasitos.`,
            choices: () => [
                { title: "Jugar en serio con toda la concentracion", effect: "Azar: 50% ganar (+20 Onda, +5 Dignidad) / 50% perder (+20% Alcohol, +15% Vejiga)", action: () => { if (Math.random() < 0.5) { STATE.vibes += 20; STATE.dignity += 5; showToast("🏆 ¡GANASTE el beer pong! El grupo te festeja."); } else { STATE.alcohol += 20; STATE.bladder += 15; showToast("😅 Perdiste... a tomar los vasitos."); } } },
                { title: "Hacerte el cansado y no jugar para no arriesgar alcohol", effect: "+5 Dignidad, -10 Onda", action: () => { STATE.dignity += 5; STATE.vibes -= 10; } },
                { title: "Proponer dobles apostando $2.000", effect: "Azar: ganar +$2.000 y +25 Onda / perder -$2.000 y +25% Alcohol", req: "Requiere $2.000", action: () => { if (STATE.money < 2000) { alert("No tenes plata suficiente."); return false; } if (Math.random() < 0.5) { STATE.money += 2000; STATE.vibes += 25; showToast("💰 ¡DOBLES GANADOS! +$2.000 y rey de la noche."); } else { STATE.money -= 2000; STATE.alcohol += 25; STATE.bladder += 15; showToast("😵 Perdiste los dobles... a tomar todo."); } } }
            ]
        },
        {
            id: "previa_crush_msg", turnMin: 6, turnMax: 8, used: false,
            zone: "PREVIA - 01:15 HS", emoji: "💬",
            title: () => `${STATE.crushName} te manda un mensaje`,
            desc: () => `Te llega un mensaje de ${STATE.crushName}: "Che, van a venir a Pronto! hoy?" ¿Como respondes?`,
            choices: () => [
                { title: "Responder al instante con onda: 'Ya vamos! Te buscamos en el VIP'", effect: "+15 Conexion, pero quedas un poco ansioso", action: () => { STATE.crushProgress += 15; STATE.dignity -= 5; showToast("💬 Respondiste rapido. " + STATE.crushName + " mando un 👍"); } },
                { title: "Esperar 20 minutos y responder casual: 'Si, despues pasamos'", effect: "Azar: 70% +20 Conexion (jugaste bien) / 30% -10 Conexion (te olvidaste)", action: () => { if (Math.random() < 0.7) { STATE.crushProgress += 20; showToast("😎 Timing perfecto. " + STATE.crushName + " te respondio rapido."); } else { STATE.crushProgress -= 10; showToast("😬 Tardaste demasiado y " + STATE.crushName + " ya no pregunto más."); } } },
                { title: "Dejar en visto y no responder (la intriga)", effect: "50% +25 Conexion (misterioso) / 50% -15 Conexion (te mandaron a la m...)", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 25; showToast("🔥 ¡El misterio funciono! " + STATE.crushName + " te pregunto de nuevo."); } else { STATE.crushProgress -= 15; showToast("💀 " + STATE.crushName + " te ignoro el resto de la noche."); } } }
            ]
        },
        {
            id: "previa_debate", turnMin: 7, turnMax: 9, used: false,
            zone: "PREVIA - 01:30 HS", emoji: "🗣️",
            title: "El debate de a donde ir",
            desc: () => `${STATE.amigo2} quiere ir al boliche de enfrente porque es 'mas barato'. Pero ${STATE.crushName} esta en Pronto!. El grupo se divide.`,
            choices: () => [
                { title: "Defender Pronto! a muerte (donde esta la crush)", effect: "+10 Onda si convences al grupo, -5 Dignidad si no", action: () => { if (Math.random() < 0.65) { STATE.vibes += 10; showToast("✅ ¡Convenciste a todos! Al Pronto."); } else { STATE.dignity -= 5; showToast("😤 El grupo igual vote otro lado pero al final fueron a Pronto!."); } } },
                { title: "Dejar que el grupo decida (vas adonde vayan)", effect: "Neutral, +5 Dignidad por no armar drama", action: () => { STATE.dignity += 5; } },
                { title: "Proponer que cada uno vaya a donde quiera y se juntan despues", effect: "-10 Onda (grupo dividido), pero vas directo a Pronto!: +1 turno util", action: () => { STATE.vibes -= 10; STATE.energy += 5; } }
            ]
        },
        {
            id: "previa_outfit", turnMin: 8, turnMax: 10, used: false,
            zone: "PREVIA - 01:45 HS", emoji: "👔",
            title: "Crisis de outfit antes de salir",
            desc: () => `El espejo del bano de ${STATE.amigo2} te esta juzgando. ¿Cambias algo del look antes de salir a Pronto!?`,
            choices: () => [
                { title: STATE.gender === "male" ? "Abrir camisa, perfume y listo" : "Retoque de maquillaje y perfume", effect: "+15 Estilo, +10 Dignidad", action: () => { STATE.style += 15; STATE.dignity += 10; if (!STATE.inventory.includes("perfume")) STATE.inventory.push("perfume"); showToast("✨ Quedaste impecable."); } },
                { title: "No cambiar nada, confiar en el look que traes", effect: "Sin cambios, +5 Energia (ahorraste tiempo)", action: () => { STATE.energy += 5; } },
                { title: "Cambiarte completo (tardas 20 min)", effect: "+20 Estilo, -15 Energia (demora)", action: () => { STATE.style += 20; STATE.energy -= 15; showToast("👗 Look nuevo. Pero llegaron tarde."); } }
            ]
        }
    ,
        {
            id: "llegada_puerta", turnMin: 11, turnMax: 12, used: false,
            zone: "LLEGADA - 02:30 HS", emoji: "🚨",
            title: "El Patovica en la puerta de Pronto!",
            desc: () => `Hay una fila de 100 personas afuera de Pronto!. El patovica de 2 metros mira a todos con cara de pocos amigos.`,
            choices: () => [
                { title: STATE.gender === "female" ? "Decir que estan en la Lista RRPP" : "Hacerte valer por el outfit elegante", effect: STATE.gender === "female" ? "Entran directo sin esperar +15 Dignidad" : "Si Estilo > 70 pasan rapido", action: () => { if (STATE.gender === "female") { STATE.dignity += 15; } else if (STATE.style >= 70) { showToast("👔 El look convenció al patovica."); } else { STATE.dignity -= 5; } } },
                { title: "Sobornar con $3.000 para pasar rapido", effect: "-$3.000, entrada inmediata", req: "Requiere $3.000", action: () => { if (STATE.money >= 3000) { STATE.money -= 3000; } else { STATE.dignity -= 10; alert("No tenes plata suficiente para el soborno."); } } },
                { title: "Buscar una precinta VIP en el piso", effect: "50% de encontrar Precinta VIP Trucha", action: () => { if (Math.random() > 0.5) { STATE.inventory.push("fake_vip"); alert("🎟️ Encontraste una Precinta VIP Trucha en el piso!"); } else { STATE.dignity -= 10; alert("El patovica te vio buscando en el piso y te miro feo (-10 Dignidad)."); } } }
            ]
        },
        {
            id: "llegada_entrada", turnMin: 12, turnMax: 13, used: false,
            zone: "LLEGADA - 02:45 HS", emoji: "🎉",
            title: "Primer paso adentro de Pronto!",
            desc: () => `Finalmente entran a Pronto!. Las luces neon te golpean en la cara. La musica retumba. Ves el sector VIP arriba.`,
            choices: () => [
                { title: "Ir directo a la barra a pedir la primera ronda", effect: "+20% Alcohol, -$3.500, +10 Onda", action: () => { STATE.money -= 3500; STATE.alcohol += 20; STATE.vibes += 10; STATE.bladder += 10; } },
                { title: "Explorar el lugar buscando a la crush", effect: "+15 Conexion si la ves, +10 Onda", action: () => { if (Math.random() < 0.6) { STATE.crushProgress += 15; showToast("👀 Viste a " + STATE.crushName + " desde lejos. Cruce de miradas."); } else { STATE.vibes += 10; } } },
                { title: "Ir a aportar a la vaquita del VIP antes de gastarte la plata", effect: "+$5.000 a la Vaquita VIP, disciplina nocturna", action: () => { if (STATE.money >= 5000) { STATE.money -= 5000; STATE.vaquita += 5000; } else { alert("No tenes plata suficiente."); } } }
            ]
        },
        {
            id: "barra_ronda", turnMin: 13, turnMax: 15, used: false,
            zone: "BARRA PRINCIPAL - 03:00 HS", emoji: "🍸",
            title: "La primera ronda en la barra de Pronto!",
            desc: () => `Las luces neon retumban con el reggaeton. Necesitas regular tu nivel de alcohol para soltar la timidez sin pasarte de copas.`,
            choices: () => [
                { title: "Pedir Fernet Branca de Litro para el grupo", effect: "+25% Alcohol, -$3.500, +15% Vejiga", action: () => { STATE.money -= 3500; STATE.alcohol += 25; STATE.bladder += 15; } },
                { title: "Comprar Gin Tonic e invitar al grupo", effect: "+15% Alcohol, +15 Onda, -$6.000", action: () => { STATE.money -= 6000; STATE.alcohol += 15; STATE.vibes += 15; } },
                { title: "Comprar Chicles de Menta y Agua Mineral", effect: "-$1.500, agrega Chicle al bolsillo", action: () => { STATE.money -= 1500; STATE.inventory.push("chicle"); } }
            ]
        },
        {
            id: "pista_primera", turnMin: 14, turnMax: 16, used: false,
            zone: "PISTA PRINCIPAL - 03:15 HS", emoji: "🕺",
            title: "Primera vez en la pista de Pronto!",
            desc: () => `La pista esta llena. El DJ pone un temazo. Todos se enloquecen. Es tu momento de soltar todo.`,
            choices: () => [
                { title: "Entrar a la pista y bailar sin filtros", effect: "+20 Onda, -10% Energia, +5% Vejiga", action: () => { STATE.vibes += 20; STATE.energy -= 10; STATE.bladder += 5; } },
                { title: "Quedarte al costado observando quien hay", effect: "+15 Conexion si ves a la crush, +5 Dignidad", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 15; showToast("👀 " + STATE.crushName + " te vio desde la pista."); } else { STATE.dignity += 5; } } },
                { title: "Ir al bano antes de entrar a la pista", effect: "-50% Vejiga, +5 Energia", action: () => { STATE.bladder = Math.max(0, STATE.bladder - 50); STATE.energy += 5; } }
            ]
        },
        {
            id: "ex_pista", turnMin: 15, turnMax: 18, used: false,
            zone: "PISTA PRINCIPAL - 03:30 HS", emoji: "💔",
            title: "Te cruzas a tu EX en la pista",
            desc: () => `Caminando hacia la pista, te cruzas cara a cara con tu EX, que esta bailando con un grupo de amigos a 2 metros tuyo.`,
            choices: () => [
                { title: "Saludar con onda impecable y seguir de largo hacia el VIP", effect: "+20 Dignidad, +10 Onda", action: () => { STATE.dignity += 20; STATE.vibes += 10; } },
                { title: "Sacar el celular y simular una llamada importante", effect: "-10% Bateria, +5 Dignidad", action: () => { STATE.battery -= 10; STATE.dignity += 5; } },
                { title: "Pedir otro trago para pasar el mal trago", effect: "+20% Alcohol, -$3.500", action: () => { STATE.money -= 3500; STATE.alcohol += 20; STATE.bladder += 10; } }
            ]
        },
        {
            id: "amigo_pelea", turnMin: 16, turnMax: 19, used: false,
            zone: "PISTA PRINCIPAL - 03:45 HS", emoji: "🍻",
            title: "Tu amigo ebrio quiere pelear",
            desc: () => `${STATE.amigo1} se tomo 4 Fernet de mas y se quiere medir a pinias con un chabón de 2 metros en el medio del pogo.`,
            choices: () => [
                { title: "Intervenir y rescatar al amigo antes de que llegue el patovica", effect: "-15% Energia, +20 Dignidad", action: () => { STATE.energy -= 15; STATE.dignity += 20; } },
                { title: "Aprovechar la distraccion para ir a hablar con el DJ", effect: "+15 Onda, cambia la musica", action: () => { STATE.vibes += 15; STATE.musicGenre = "cumbia"; showToast("🎧 Hablaste con el DJ. Cambio la musica."); } },
                { title: "Filmar todo para el grupo de WhatsApp", effect: "-10% Bateria, +15 Onda (el video fue epico)", action: () => { STATE.battery -= 10; STATE.vibes += 15; if (Math.random() < 0.3) { STATE.dignity -= 15; showToast("😬 El patovica te vio filmando y te miro feo."); } } }
            ]
        }
    ,
        {
            id: "insta_boliche", turnMin: 17, turnMax: 20, used: false,
            zone: "EN EL BOLICHE - 04:00 HS", emoji: "📱",
            title: "Subir una historia desde adentro de Pronto!",
            desc: () => `La pista esta en llamas. El momento ideal para subir algo a las historias. Quizas ${STATE.crushName} lo ve.`,
            choices: () => [
                { title: "Subir un video de la pista con buen angulo", effect: "70% chance que la crush vea y reaccione (+20 Conexion)", action: () => { STATE.battery -= 12; if (Math.random() < 0.7) { STATE.crushProgress += 20; showToast("❤️ " + STATE.crushName + " reacciono a tu historia!"); } else { STATE.vibes += 10; showToast("📸 Buena historia. 47 vistas."); } } },
                { title: "Hacer una historia encuestando: '¿Pronto es el mejor boliche? SI / SI'", effect: "+15 Onda, -8% Bateria", action: () => { STATE.battery -= 8; STATE.vibes += 15; } },
                { title: "No gastar bateria, guardarla para el momento decisivo", effect: "+10 Dignidad (estrategia)", action: () => { STATE.dignity += 10; } }
            ]
        },
        {
            id: "dilema_crush_amigo", turnMin: 19, turnMax: 22, used: false,
            zone: "EN EL BOLICHE - 04:30 HS", emoji: "🤔",
            title: "El dilema de la noche",
            desc: () => `${STATE.crushName} te pide que la lleves a su casa a buscar el DNI (lo olvido). Al mismo tiempo, ${STATE.amigo1} te llama: rompio una copa y necesita que lo cubras mientras el distrae al encargado. Solo podes hacer una cosa.`,
            choices: () => [
                { title: () => `Llevar a ${STATE.crushName} a buscar el DNI (salir del boliche juntos)`, effect: "+35 Conexion con la crush, pierden tiempo en el boliche", action: () => { STATE.crushProgress += 35; STATE.energy -= 10; showToast("🚗 Saliste con " + STATE.crushName + ". Fue un momento intimo."); } },
                { title: () => `Quedar con ${STATE.amigo1} y juntar los vidrios (el buen amigo)`, effect: "+25 Dignidad, pero la crush se va con otro", action: () => { STATE.dignity += 25; STATE.crushProgress -= 10; showToast(`💪 Salvaste al ${STATE.amigo1}. La crush quedo boludeando sola un rato.`); } },
                { title: "Intentar hacer las dos cosas al mismo tiempo (caos total)", effect: "Azar: 30% todo sale bien (+15 todo) / 70% desastre (-20 Dignidad, -15 Conexion)", action: () => { if (Math.random() < 0.3) { STATE.crushProgress += 15; STATE.dignity += 15; STATE.vibes += 15; showToast("🌟 IMPROBABLE: Salis bien de las dos!"); } else { STATE.dignity -= 20; STATE.crushProgress -= 15; showToast("💀 Caos total. Ni uno ni otro salieron bien."); } } }
            ]
        },
        {
            id: "vip_ascent", turnMin: 18, turnMax: 22, used: false,
            zone: "ESCALERAS AL VIP - 04:15 HS", emoji: "👑",
            title: () => `Buscando a ${STATE.crushName} en el VIP`,
            desc: () => STATE.isVipUnlocked ? `Tenes acceso al VIP! Subis las escaleras neon y ves a ${STATE.crushName} sonriendo cerca del sillon principal.` : `El VIP de Pronto! esta custodiado. ${STATE.crushName} esta ahi adentro. ¿Como intentas pasar?`,
            choices: () => {
                if (STATE.isVipUnlocked) {
                    return [
                        { title: STATE.gender === "male" ? () => `Acercarte a chamuyar a ${STATE.crushName}` : () => `Cruzarle por al lado tirando miradas`, effect: STATE.alcohol < 25 ? "Estas muy sobrio! (-10 Conexion)" : "+30% Conexion con Crush", action: () => { if (STATE.alcohol < 25) { STATE.crushProgress = Math.max(0, STATE.crushProgress - 10); alert("Estas demasiado sobrio e inhibido. Tomate un trago!"); } else { STATE.crushProgress += 30; STATE.vibes += 15; } } },
                        { title: "Pedir una botella de Champagne en la mesa", effect: "-$8.000, +25% Conexion, +20 Onda", req: "Requiere $8.000", action: () => { if (STATE.money >= 8000) { STATE.money -= 8000; STATE.crushProgress += 25; STATE.vibes += 20; } else { alert("No tenes plata suficiente para la botella."); return false; } } }
                    ];
                } else {
                    return [
                        { title: "Completar la Vaquita con tus amigos para la Mesa VIP", effect: "Aportar $5.000 a la Vaquita", req: "Requiere $5.000", action: () => { if (STATE.money >= 5000) { STATE.money -= 5000; STATE.vaquita += 5000; } else { alert("No tenes plata."); return false; } } },
                        { title: STATE.gender === "female" ? "Pedirle pase VIP al RRPP" : "Mostrar el outfit elegante al Patovica", effect: STATE.gender === "female" ? "Si Aura > 60 entras gratis" : "Si Estilo > 70 entras", action: () => { const ok = STATE.gender === "female" ? STATE.aura > 60 : STATE.style >= 70; if (ok) { STATE.isVipUnlocked = true; checkGoal("vip"); alert("Lograste entrar al VIP!"); } else { STATE.dignity -= 15; alert("No paso. Te rebotaron. (-15 Dignidad)"); } } }
                    ];
                }
            }
        },
        {
            id: "bano_urgencia", turnMin: 20, turnMax: 24, used: false,
            condition: () => STATE.bladder >= 45,
            zone: "BANOS DEL PRONTO - 04:45 HS", emoji: "🚾",
            title: "Urgencia de vejiga critica",
            desc: () => `Tu vejiga esta al ${STATE.bladder}%. Hay una fila de 30 personas. No aguantas mucho mas.`,
            choices: () => [
                { title: "Hacer la fila pacientemente", effect: "Vejiga 0%, -10% Alcohol, +10 Dignidad", action: () => { STATE.bladder = 0; STATE.alcohol = Math.max(0, STATE.alcohol - 10); STATE.dignity += 10; } },
                { title: "Colarse usando chamuyo y encanto", effect: "50% exito (Vejiga 0%) / 50% bronca en la fila (-15 Dignidad)", action: () => { if (Math.random() > 0.5) { STATE.bladder = 0; showToast("🚀 Te colaste con exito!"); } else { STATE.dignity -= 15; showToast("🗣️ Te putearon en la fila."); } } },
                { title: "Usar el bano de empleados (mas rapido, mas riesgoso)", effect: "80% exito: Vejiga 0% + +10 Onda / 20% te echan del boliche (GAME OVER)", action: () => { if (Math.random() < 0.8) { STATE.bladder = 0; STATE.vibes += 10; showToast("😎 Bano VIP conseguido."); } else { STATE.energy = 0; alert("El encargado te vio y llamo al patovica. Afuera del boliche."); } } }
            ]
        },
        {
            id: "chabon_crush", turnMin: 21, turnMax: 24, used: false,
            zone: "SECTOR VIP - 05:00 HS", emoji: "😤",
            title: () => `Un chabón se acerca a ${STATE.crushName}`,
            desc: () => `Un tipo con camisa abierta y gel en el pelo se acerca a ${STATE.crushName} y le empieza a hablar. Ella te mira de reojo. ¿Que haces?`,
            choices: () => [
                { title: "Acercarte directo con onda y presentarte", effect: STATE.alcohol >= 35 ? "+25 Conexion (con coraje) +10 Onda" : "+25 Conexion pero -10 Dignidad (nervioso)", action: () => { STATE.crushProgress += 25; if (STATE.alcohol >= 35) { STATE.vibes += 10; showToast("🔥 Te metiste con onda. " + STATE.crushName + " eligio quedarse con vos."); } else { STATE.dignity -= 10; showToast("😅 Te metiste igual aunque estabas sobrio. Funciono a medias."); } } },
                { title: "Esperar y ver si ella sola lo saca cagando", effect: "50% ella lo saca sola (+20 Conexion) / 50% siguen charlando y perdes el momento (-15 Conexion)", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 20; showToast("😎 " + STATE.crushName + " lo mando al frente. Te busco con la mirada."); } else { STATE.crushProgress -= 15; showToast("😬 Siguieron hablando un largo rato..."); } } },
                { title: "Llamar a " + STATE.crushName + " con una excusa (tengo que contarte algo)", effect: "+30 Conexion si funciona, -10 Dignidad si se nota la trampa", action: () => { if (Math.random() < 0.65) { STATE.crushProgress += 30; showToast("💘 Funciono! " + STATE.crushName + " vino corriendo."); } else { STATE.dignity -= 10; showToast("😬 Se noto demasiado la excusa..."); } } }
            ]
        },
        {
            id: "momento_decisivo", turnMin: 23, turnMax: 25, used: false,
            zone: "SECTOR VIP - 05:30 HS", emoji: "💘",
            title: () => `El momento de la noche con ${STATE.crushName}`,
            desc: () => `Son las 05:30 AM. La musica se pone picante. ${STATE.crushName} te mira fijamente desde el VIP. Es el momento decisivo.`,
            choices: () => [
                { title: STATE.gender === "male" ? () => `Tirar el mejor chamuyo con seguridad` : `Darte vuelta con estilo y dejar que te hable`, effect: STATE.alcohol >= 35 && STATE.alcohol <= 70 ? "+40% Conexion (Punto Justo)" : "Fuera del Punto Justo (-15 Conexion)", action: () => { if (STATE.alcohol >= 35 && STATE.alcohol <= 70) { STATE.crushProgress += 40; alert("IMPECABLE! Estabas en el Punto Justo. " + STATE.crushName + " quedo deslumbrado/a!"); } else { STATE.crushProgress = Math.max(0, STATE.crushProgress - 15); alert("No estabas en el Punto Justo de alcohol."); } } },
                { title: "Proponer sacarse una foto juntos para las historias", effect: "+20% Conexion, -10% Bateria", action: () => { STATE.crushProgress += 20; STATE.battery -= 10; } },
                { title: "Invitarle un trago y brindar juntos", effect: "+25% Conexion, -$3.500", req: "Requiere $3.500", action: () => { if (STATE.money >= 3500) { STATE.money -= 3500; STATE.crushProgress += 25; showToast("🥂 Brindaron juntos. La conexion fue real."); } else { alert("No tenes plata para invitarle el trago."); return false; } } }
            ]
        },
        {
            id: "luces_boliche", turnMin: 26, turnMax: 27, used: false,
            zone: "EL BAJON - 06:15 HS", emoji: "💡",
            title: "Prenden las luces de Pronto!",
            desc: () => `Sin aviso, las luces del boliche se prenden al maximo. Todo el mundo se ve como en el supermercado. El patovica grita 'VAMOOOS'.`,
            choices: () => [
                { title: "Aprovechar la luz para encontrar a la crush y decirle algo", effect: "+15 Conexion si la encontras, azar 60%", action: () => { if (Math.random() < 0.6) { STATE.crushProgress += 15; showToast("💖 La encontraste entre el caos. Intercambiaron numeros."); } else { STATE.vibes -= 5; showToast("La multitud te separo."); } } },
                { title: "Salir rapido antes de que el patovica te presione", effect: "+10 Dignidad, -5 Energia", action: () => { STATE.dignity += 10; STATE.energy -= 5; } },
                { title: "Quedarte hasta que te saquen literalmente", effect: "+20 Onda (leyenda), -15 Energia", action: () => { STATE.vibes += 20; STATE.energy -= 15; checkGoal("survival"); } }
            ]
        },
        {
            id: "hamburguesas", turnMin: 27, turnMax: 28, used: false,
            zone: "EL BAJON - 06:30 HS", emoji: "🍔",
            title: "El bajon de madrugada: el puesto de hamburguesas",
            desc: () => `Afuera de Pronto! hay un puesto de hamburguesas y panchos 24/7. Todo el mundo tiene hambre. Podes compartir el momento con la crush.`,
            choices: () => [
                { title: () => `Comprar combo para vos y para ${STATE.crushName}`, effect: "-$4.000, +25% Energia, +15 Conexion con la crush", req: "Requiere $4.000", action: () => { if (STATE.money >= 4000) { STATE.money -= 4000; STATE.energy += 25; STATE.crushProgress += 15; STATE.dignity += 10; checkGoal("bajon"); showToast("🍔 Compartieron la hamburguesa. Momento de madrugada inolvidable."); } else { alert("No tenes plata suficiente."); return false; } } },
                { title: "Comer solo rapido para recuperar energia", effect: "-$2.500, +20% Energia", req: "Requiere $2.500", action: () => { if (STATE.money >= 2500) { STATE.money -= 2500; STATE.energy += 20; checkGoal("bajon"); } else { alert("No tenes plata."); return false; } } },
                { title: "No comer, solo pedir agua para bajar el alcohol", effect: "-$500, -15% Alcohol, +5 Dignidad", action: () => { if (STATE.money >= 500) { STATE.money -= 500; STATE.alcohol = Math.max(0, STATE.alcohol - 15); STATE.dignity += 5; } } }
            ]
        },
        {
            id: "regreso_final", turnMin: 28, turnMax: 30, used: false,
            zone: "EL BAJON - 07:00 HS", emoji: "🚕",
            title: "El regreso: amanecer y Uber",
            desc: () => `El sol empieza a salir. Hay que volver a casa. ¿Como cierra la noche?`,
            choices: () => [
                { title: "Pedir un Uber entre 4 amigos para volver juntos", effect: "-$2.500, regreso seguro garantizado", req: "Requiere $2.500", action: () => { if (STATE.money >= 2500) { STATE.money -= 2500; checkGoal("bajon"); STATE.dignity += 10; showToast("🚕 Uber pedido. La noche termino bien."); } else { checkGoal("bajon"); showToast("Los amigos pusieron la plata del Uber."); } } },
                { title: STATE.gender === "male" ? () => `Caminar con ${STATE.crushName} hasta el primer colectivo` : () => `Irse junto a ${STATE.crushName} compartiendo el Uber`, effect: "+25 Conexion final, el mejor cierre posible", action: () => { STATE.crushProgress += 25; checkGoal("bajon"); showToast("🌅 Se fueron juntos viendo amanecer. Noche completada."); } },
                { title: "Manejar el auto de tu amigo estando ebrio", effect: STATE.alcohol > 30 ? "PUESTO POLICIAL / GAME OVER" : "Llegada a casa", action: () => { if (STATE.alcohol > 30) { STATE.energy = 0; STATE.dignity = 0; alert("DESASTRE! Te paro el control policial. Alcoholemia positiva. GAME OVER."); } else { checkGoal("bajon"); } } }
            ]
        }
,
        {
            id: "previa_invitar_crush", turnMin: 3, turnMax: 5, used: false,
            condition: () => !STATE.crushAtPrevia,
            zone: "PREVIA - 00:00 HS", emoji: "📲",
            title: () => STATE.gender === "male" ? `¿Invitas a ${STATE.crushName} a la previa?` : `${STATE.crushName} pregunta si hay previa`,
            desc: () => STATE.gender === "male"
                ? `Tenes el numero de ${STATE.crushName}. La previa esta buenisima. ¿La invitas o la sorprendes en Pronto!?`
                : `Te llega un mensaje de ${STATE.crushName}: "Che, ¿hay previa en lo de ${STATE.amigo2} hoy?" Puede venir si le das bola.`,
            choices: () => STATE.gender === "male" ? [
                { title: () => `Llamar a ${STATE.crushName} y convencerla`, effect: "65% ella viene a la previa (+30 Conexion) / 35% ya tiene planes", action: () => { if (Math.random() < 0.65) { STATE.crushAtPrevia = true; STATE.crushProgress += 30; alert("¡" + STATE.crushName + " viene a la previa! La noche empezó bien."); } else { showToast(STATE.crushName + " no puede, pero quedaron en Pronto!."); } } },
                { title: () => `Mensaje casual: "Hay previa en lo de ${STATE.amigo2}, sumate"`, effect: "50% viene (+20 Conexion) / 50% ya esta con sus amigas", action: () => { if (Math.random() < 0.5) { STATE.crushAtPrevia = true; STATE.crushProgress += 20; showToast("¡" + STATE.crushName + " confirmo que viene!"); } else { showToast(STATE.crushName + ": 'Estoy con mis amigas, nos vemos en Pronto!.'"); } } },
                { title: "No invitarla, sorprenderla en el boliche", effect: "+10 Dignidad (estrategia del misterio)", action: () => { STATE.dignity += 10; } }
            ] : [
                { title: () => `Decirle que si: "Dale ${STATE.crushName}, venite"`, effect: "El crush viene a la previa: +25 Conexion", action: () => { STATE.crushAtPrevia = true; STATE.crushProgress += 25; showToast("¡" + STATE.crushName + " viene a la previa!"); } },
                { title: "Hacerte la dificil: 'No se si hay lugar...'", effect: "80% igual viene (+20 misterio) / 20% se ofende", action: () => { if (Math.random() < 0.8) { STATE.crushAtPrevia = true; STATE.crushProgress += 20; showToast("El misterio funciono. " + STATE.crushName + " igual vino."); } else { showToast(STATE.crushName + " se ofendio y no vino."); } } },
                { title: "No contestar, aparecer en el boliche directamente", effect: "+10 Dignidad, sin crush en la previa", action: () => { STATE.dignity += 10; } }
            ]
        },
        {
            id: "previa_crush_llego", turnMin: 2, turnMax: 4, used: false,
            condition: () => STATE.crushAtPrevia,
            zone: "PREVIA - 00:20 HS", emoji: "💫",
            title: () => `¡Llego ${STATE.crushName} a la previa!`,
            desc: () => `${STATE.crushName} llega a lo de ${STATE.amigo2}. Te busca con la mirada apenas entra. Es el primer momento cara a cara de la noche.`,
            choices: () => [
                { title: "Saludar con un abrazo largo y bienvenida", effect: "+20 Conexion, +10 Onda", action: () => { STATE.crushProgress += 20; STATE.vibes += 10; showToast("El abrazo fue largo. Muy largo. La noche promete."); } },
                { title: "Beso en la mejilla casual, como si nada", effect: "+15 Conexion, +10 Dignidad (control total)", action: () => { STATE.crushProgress += 15; STATE.dignity += 10; } },
                { title: "Hacerte el distraido y dejar que ella/el se acerque", effect: "Azar: 70% +25 Conexion (te busca) / 30% -10 Conexion (queda raro)", action: () => { if (Math.random() < 0.7) { STATE.crushProgress += 25; showToast(STATE.crushName + " se acerco solx y te saludó."); } else { STATE.crushProgress -= 10; showToast("Quedo raro. Le tuviste que hablar vos igual."); } } }
            ]
        },
        {
            id: "previa_botella_giratoria", turnMin: 3, turnMax: 6, used: false,
            condition: () => STATE.crushAtPrevia,
            zone: "PREVIA - 00:45 HS", emoji: "🍾",
            title: "Juego de la Botella Giratoria",
            desc: () => `Arman el juego de la botella. ${STATE.crushName} esta sentadx en el circulo. La botella gira. ¿A que lado la mandas?`,
            choices: () => [
                { title: "Girar la botella hacia la IZQUIERDA", effect: "Azar: 50% apunta a la crush (🔥) / 50% apunta a otro", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 35; alert("La botella apunto directo a " + STATE.crushName + ". Hubo un beso en la mejilla. +35 Conexion."); } else { STATE.vibes += 5; showToast(`La botella apunto a ${STATE.amigo2}. Momento incomodo para todos.`); } } },
                { title: "Girar la botella hacia la DERECHA", effect: "Azar: 50% apunta a la crush / 50% apunta a otro", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 35; alert("La botella apunto a " + STATE.crushName + ". Se miraron. Hubo tension. +35 Conexion."); } else { STATE.dignity += 10; showToast(`La botella apunto al ${STATE.amigo1}. El grupo se cago de risa.`); } } },
                { title: "Proponer cambiar a Verdad o Consecuencia", effect: "+15 Conexion si le preguntas algo personal", action: () => { STATE.crushProgress += 15; STATE.vibes += 10; showToast("Preguntaste '¿estuviste cerca de besarte con alguien esta noche?' y se sonrio."); } }
            ]
        },
        {
            id: "previa_copa_juego", turnMin: 4, turnMax: 7, used: false,
            condition: () => STATE.crushAtPrevia,
            zone: "PREVIA - 01:00 HS", emoji: "🥤",
            title: "Juego de los vasos con la crush",
            desc: () => `${STATE.amigo2} saca los vasos para jugar. ${STATE.crushName} esta en tu equipo. Es tu oportunidad de brillar o hacer el ridiculo.`,
            choices: () => [
                { title: "Jugar con todo, darle estrategia al equipo", effect: "Azar: 65% ganan (+15 Onda, +15 Conexion) / 35% pierden (todos toman)", action: () => { if (Math.random() < 0.65) { STATE.vibes += 15; STATE.crushProgress += 15; showToast("Ganaron! " + STATE.crushName + " te choco los cinco."); } else { STATE.alcohol += 15; STATE.bladder += 10; showToast("Perdieron. Los dos tomaron juntos. Igual fue divertido."); } } },
                { title: "Dejar que la crush lleve la estrategia (apoyo)", effect: "+20 Conexion (te ve como alguien sin ego)", action: () => { STATE.crushProgress += 20; showToast(STATE.crushName + " estratego todo y ganaron. Te miro y sonrio."); } },
                { title: "Hacer trampa descaradamente para ganar", effect: "Azar: 50% nadie nota y ganan (+10 Onda) / 50% te cagan a pedos -15 Dignidad", action: () => { if (Math.random() < 0.5) { STATE.vibes += 10; } else { STATE.dignity -= 15; showToast("Te agarraron haciendo trampa. La crush puso cara rara."); } } }
            ]
        },
        {
            id: "previa_verdad_consecuencia", turnMin: 4, turnMax: 7, used: false,
            zone: "PREVIA - 01:10 HS", emoji: "🎯",
            title: "Verdad o Consecuencia en la previa",
            desc: () => `Te toca a vos. ${STATE.amigo2} pregunta: '¿Le gustas a alguien de esta habitacion?' Todos te miran. ${STATE.crushAtPrevia ? STATE.crushName + " tambien." : ""}`,
            choices: () => [
                { title: "Elegir VERDAD y decirla", effect: STATE.crushAtPrevia ? "+40 Conexion (te la jugaste) -10 Dignidad si no te corresponde" : "+10 Onda, historia entretenida", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 40; STATE.dignity -= 10; alert("Dijiste que si y todos miraron a " + STATE.crushName + ". Se puso colorado/a."); } else { STATE.vibes += 10; } } },
                { title: "Elegir CONSECUENCIA (la accion que pide el grupo)", effect: "Azar: puede ser cualquier cosa epica o vergonzosa", action: () => { const r = Math.random(); if (r < 0.33) { STATE.crushProgress += 20; showToast("La consecuencia fue: bailar pegado a la crush 30 segundos. +20 Conexion."); } else if (r < 0.66) { STATE.dignity -= 10; STATE.vibes += 15; showToast("La consecuencia fue: contar el ultimo vergonzoso. La casa se rio. -10 Dignidad."); } else { STATE.alcohol += 10; showToast("La consecuencia fue: tomarse dos tragos seguidos."); } } },
                { title: "Esquivar con humor: 'Las respuestas estan en el viento'", effect: "+15 Onda (carismático), la tension queda en el aire", action: () => { STATE.vibes += 15; STATE.dignity += 5; } }
            ]
        },
        {
            id: "previa_regalo_frio", turnMin: 5, turnMax: 8, used: false,
            condition: () => STATE.crushAtPrevia,
            zone: "PREVIA - 01:20 HS", emoji: "🧥",
            title: () => `${STATE.crushName} tiene frio`,
            desc: () => `${STATE.crushName} dice que tiene frio. ${STATE.amigo2} tiene la calefaccion rota. Tenés la campera puesta.`,
            choices: () => [
                { title: "Ofrecerle la campera sin pensarlo dos veces", effect: "+30 Conexion, vos tenes frio pero vales mucho", action: () => { STATE.crushProgress += 30; STATE.energy -= 5; showToast(STATE.crushName + " se puso tu campera y te dijo 'sos un genio'."); } },
                { title: "Ofrecerle solo el brazo para calentarse", effect: "+20 Conexion, contacto fisico +10 Onda", action: () => { STATE.crushProgress += 20; STATE.vibes += 10; } },
                { title: () => `Decirle que busque una manta en el cuarto de ${STATE.amigo2}`, effect: "Neutral. Practico pero sin romanticismo", action: () => { STATE.dignity += 5; } }
            ]
        },
        {
            id: "previa_temazo_miradas", turnMin: 4, turnMax: 7, used: false,
            condition: () => STATE.crushAtPrevia,
            zone: "PREVIA - 01:15 HS", emoji: "🎵",
            title: () => `Suena un temazo y ${STATE.crushName} te mira`,
            desc: () => `Alguien sube el volumen. El tema pega justo en el ambiente. ${STATE.crushName} esta sentado/a cerca y hay una tension en el aire. En la previa no se baila, pero los ojos hablan.`,
            choices: () => [
                { title: () => `Sostener la mirada de ${STATE.crushName} y no bajarla`, effect: "Azar: 70% cruce de miradas que dice todo (+25 Conexion) / 30% el momento no llega", action: () => { if (Math.random() < 0.7) { STATE.crushProgress += 25; STATE.vibes += 10; showToast("Tres segundos de mirada sostenida. Sin palabras. El tema de fondo. Conexion real."); } else { STATE.crushProgress -= 5; showToast("El momento no se dio. Alguien interrumpio."); } } },
                { title: "Acercarte y comentar el tema de fondo", effect: "+20 Conexion (excusa perfecta para hablar), +10 Onda", action: () => { STATE.crushProgress += 20; STATE.vibes += 10; showToast(STATE.crushName + " dijo que era de sus favoritos. Empezo la primera charla real de la noche."); } },
                { title: "Cantar la letra en voz alta para que te escuche", effect: "Azar: 60% se rie y te sigue (+15 Conexion +15 Onda) / 40% te mira raro (-5 Dignidad)", action: () => { if (Math.random() < 0.6) { STATE.crushProgress += 15; STATE.vibes += 15; showToast("Te siguio la letra. Cantaron juntos el estribillo. Buen presagio."); } else { STATE.dignity -= 5; showToast("Nadie te siguio. Quedo un poco raro."); } } }
            ]
        },
        {
            id: "previa_playlist_debate", turnMin: 2, turnMax: 5, used: false,
            zone: "PREVIA - 00:30 HS", emoji: "🎶",
            title: "El debate de la playlist de la previa",
            desc: () => `${STATE.amigo2} quiere poner cumbia pero ${STATE.amigo1} insiste con reggaeton. El grupo esta dividido. ${STATE.crushAtPrevia ? STATE.crushName + " dijo que ella/el elige." : ""}`,
            choices: () => [
                { title: "Votar por reggaeton (+15% alcohol social)", effect: "+10 Onda, +10% Alcohol de ambiente", action: () => { STATE.vibes += 10; STATE.alcohol += 10; } },
                { title: "Proponer tecno y sorprender a todos", effect: "Azar: 60% el grupo prende (+20 Onda) / 40% nadie quiere (-5 Onda)", action: () => { if (Math.random() < 0.6) { STATE.vibes += 20; showToast("El tecno pego y la previa subio un nivel."); } else { STATE.vibes -= 5; } } },
                { title: STATE.crushAtPrevia ? () => "Dejar que " + STATE.crushName + " elija la musica" : "Votar cumbia para no generar conflicto", effect: STATE.crushAtPrevia ? "+20 Conexion (le das el control)" : "+5 Dignidad", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 20; showToast(STATE.crushName + " puso su playlist y fue impecable."); } else { STATE.dignity += 5; } } }
            ]
        },
        {
            id: "previa_viaje_resolver", turnMin: 9, turnMax: 10, used: false,
            zone: "PREVIA - 02:00 HS", emoji: "🚗",
            title: STATE.gender === "male" ? "El dilema: no tenes auto" : "¿Como van a Pronto!?",
            desc: () => STATE.gender === "male"
                ? `Ya es hora de ir a Pronto!. ${STATE.amigo1} queria llevarlos pero se tomo demasiado y no puede manejar. Hay que resolver el viaje.`
                : STATE.crushAtPrevia
                    ? `${STATE.crushName} ofrece llevarte a Pronto!. Es un momento a solas antes del boliche.`
                    : `Ya es hora de ir a Pronto!. La pregunta es: ¿como van?`,
            choices: () => {
                if (STATE.gender === "male") {
                    return [
                        { title: "Pedir un Uber entre todos (mas caro pero seguro)", effect: "-$4.000, llegada segura, +5 Dignidad", req: "Requiere $4.000", action: () => { if (STATE.money >= 4000) { STATE.money -= 4000; STATE.dignity += 5; showToast("Uber pedido. Llegaron bien a Pronto!."); } else { alert("No tenes plata suficiente. Hay que caminar o resolver de otra forma."); return false; } } },
                        { title: "Caminar los 20 minutos (gratis pero llegan agotados)", effect: "-15% Energia, $0, -10 Estilo (transpirado)", action: () => { STATE.energy -= 15; STATE.style -= 10; showToast("Llegaron caminando. Alguien llegó con el pie en llaga."); } },
                        { title: STATE.crushAtPrevia ? () => "Pedirle a " + STATE.crushName + " si puede manejar" : "Juntar plata entre todos para el Uber", effect: STATE.crushAtPrevia ? "Si acepta: +20 Conexion, viaje especial" : "-$2.000 cada uno, llegada decente", action: () => { if (STATE.crushAtPrevia) { if (Math.random() < 0.7) { STATE.crushProgress += 20; showToast(STATE.crushName + " manejo. Fueron solos los dos adelante."); } else { showToast(STATE.crushName + " tambien tomio. Tuvieron que pedir Uber igual."); } } else { STATE.money -= 2000; } } }
                    ];
                } else {
                    return [
                        { title: STATE.crushAtPrevia ? () => "Ir con " + STATE.crushName + " en su auto (solos)" : "Pedir Uber con el grupo", effect: STATE.crushAtPrevia ? "+30 Conexion (viaje a solas) +10 Onda" : "-$2.500, llegada normal", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 30; STATE.vibes += 10; showToast("Viajaron solos. Charlaron todo el viaje. La conexion fue real."); } else { STATE.money -= 2500; } } },
                        { title: "Ir separadas y verse directo en Pronto!", effect: "+10 Dignidad (independencia), sin momento intimo en el viaje", action: () => { STATE.dignity += 10; } },
                        { title: "Pedir que te busquen a vos sola (la caprichosa)", effect: "Azar: 65% te mandan el auto (+15 Onda) / 35% nadie puede -10 Onda", action: () => { if (Math.random() < 0.65) { STATE.vibes += 15; showToast("Vinieron a buscarte. Llegaste como reina a Pronto!."); } else { STATE.vibes -= 10; showToast("Nadie pudo ir a buscarte. Tuviste que pedir Uber igual."); } } }
                    ];
                }
            }
        },
        {
            id: "previa_empanadas", turnMin: 3, turnMax: 6, used: false,
            zone: "PREVIA - 00:50 HS", emoji: "🥟",
            title: "Llegaron las empanadas",
            desc: () => `${STATE.amigo2} pidio empanadas por la app. Llegaron 24 empanadas para 8 personas. El que no come bien antes del boliche siempre arrepiente despues.`,
            choices: () => [
                { title: "Comer bien, 3 empanadas y agua (prepararse para la noche)", effect: "+15% Energia, -5% Alcohol (bajaste un poco)", action: () => { STATE.energy += 15; STATE.alcohol = Math.max(0, STATE.alcohol - 5); } },
                { title: "Comer una sola (quedar liviano para el boliche)", effect: "+8% Energia, +5 Dignidad (practico)", action: () => { STATE.energy += 8; STATE.dignity += 5; } },
                { title: STATE.crushAtPrevia ? () => "Alcanzarle una empanada a " + STATE.crushName + " primero" : "Pedir empanada de carne Y de verdura (el voraz)", effect: STATE.crushAtPrevia ? "+20 Conexion (detalle lindo) +5 Energia" : "+12% Energia, +15% Vejiga (comiste mucho)", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 20; STATE.energy += 5; showToast(STATE.crushName + ": '¡Gracias! Que lindo detalle.'"); } else { STATE.energy += 12; STATE.bladder += 15; } } }
            ]
        },
        {
            id: "viaje_uber_espera", turnMin: 10, turnMax: 11, used: false,
            zone: "VIAJE AL PRONTO - 02:15 HS", emoji: "🚕",
            title: () => `Esperando el Uber afuera de lo de ${STATE.amigo2}`,
            desc: () => `El Uber esta a 8 minutos. Estan todos en la vereda. ${STATE.crushAtPrevia ? STATE.crushName + " esta al lado tuyo." : "El grupo esta cargado y con ganas."}`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Charlar con " + STATE.crushName + " mientras esperan" : "Usar el tiempo para scrollear Instagram", effect: STATE.crushAtPrevia ? "+15 Conexion, momento intimo de vereda" : "-10% Bateria, ver quien posteo que", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 15; showToast("Charlaron solos en la vereda. Se rieron mucho."); } else { STATE.battery -= 10; } } },
                { title: "Sacar una foto grupal en la vereda para las stories", effect: "-5% Bateria, +10 Onda", action: () => { STATE.battery -= 5; STATE.vibes += 10; if (STATE.crushAtPrevia) { STATE.crushProgress += 10; showToast("La foto grupal quedo epica. " + STATE.crushName + " aparece al lado tuyo."); } } },
                { title: "Mandarse a comprar al kiosco de la esquina mientras llega el Uber", effect: "Azar: 65% llegas antes del Uber (+$500 en snacks) / 35% el Uber llega y te dejan -20 Dignidad", action: () => { if (Math.random() < 0.65) { STATE.energy += 5; showToast("Llegaste antes con medialunas y todos te amaron."); } else { STATE.dignity -= 20; alert("El Uber llego y el grupo se subio. Tuviste que correr media cuadra."); } } }
            ]
        },
        {
            id: "viaje_en_el_uber", turnMin: 10, turnMax: 11, used: false,
            zone: "VIAJE AL PRONTO - 02:20 HS", emoji: "🎤",
            title: "En el Uber camino a Pronto!",
            desc: () => `El viaje a Pronto! dura 10 minutos. El chofer tiene una playlist de los 2000. La noche empieza a calentar.`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Elegir el asiento al lado de " + STATE.crushName : "Elegir el asiento del copiloto para tener mas espacio", effect: STATE.crushAtPrevia ? "+20 Conexion (contacto en el asiento), -10 Onda si el espacio es chico" : "+5 Energia (mas comodo)", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 20; if (Math.random() < 0.5) STATE.vibes -= 5; showToast("Viajaron apretados. Hubo mas contacto del necesario."); } else { STATE.energy += 5; } } },
                { title: "Poner musica del grupo de WhatsApp por el auto", effect: "+15 Onda, momento grupal epico", action: () => { STATE.vibes += 15; showToast("El viaje fue con gritos y canto. Llegaron encendidos a Pronto!."); } },
                { title: "Mandar mensajes a gente de Pronto! para ver donde estan parados", effect: "-5% Bateria, +10 Conexion (contacto previo)", action: () => { STATE.battery -= 5; STATE.crushProgress += 10; } }
            ]
        },
        {
            id: "llegada_selfie_puerta", turnMin: 11, turnMax: 13, used: false,
            zone: "PUERTA DEL PRONTO - 02:35 HS", emoji: "🤳",
            title: "Selfie grupal en la puerta de Pronto!",
            desc: () => `El cartel de neón del PRONTO brilla. Todo el mundo se para para la foto clasica de la puerta.`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Selfie solo con " + STATE.crushName + " frente al cartel" : "Foto grupal con todos", effect: STATE.crushAtPrevia ? "+25 Conexion, -8% Bateria (foto epica para el feed)" : "-5% Bateria, +10 Onda", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 25; STATE.battery -= 8; showToast("La foto fue epica. El cartel de Pronto de fondo y todo."); } else { STATE.battery -= 5; STATE.vibes += 10; } } },
                { title: "No tomarse la foto, entrar directo y no perder tiempo en la fila", effect: "+5 Energia (practico), -5 Onda", action: () => { STATE.energy += 5; STATE.vibes -= 5; } },
                { title: "Subir una historia desde afuera con la geoetiqueta de Pronto!", effect: "-8% Bateria, 50% chance que alguien de adentro te vea y te salve la fila", action: () => { STATE.battery -= 8; if (Math.random() < 0.5) { STATE.dignity += 15; showToast("Alguien de adentro te vio la historia y les dijo al patovica que eran del grupo. Entraron rapido."); } else { STATE.vibes += 5; } } }
            ]
        },
        {
            id: "llegada_conocido_entrada", turnMin: 11, turnMax: 13, used: false,
            zone: "PUERTA DEL PRONTO - 02:30 HS", emoji: "👋",
            title: "Te cruzas a un conocido en la fila",
            desc: () => `En la fila ves a alguien que conoces del colegio/trabajo. Esta con un grupo copado y parece que tiene llegada con los RRPP.`,
            choices: () => [
                { title: "Saludar y preguntar si puede meterlos en la lista", effect: "Azar: 70% entraron gratis por lista (+$3.000 ahorrados, +15 Onda) / 30% no puede ayudar", action: () => { if (Math.random() < 0.7) { STATE.money += 3000; STATE.vibes += 15; showToast("Los metio en la lista de RRPP. Entraron sin pagar y sin fila."); } else { STATE.dignity += 5; showToast("No pudo ayudar pero charlaron bien igual."); } } },
                { title: "Saludar rapido y seguir en la fila propia", effect: "+5 Dignidad, neutral", action: () => { STATE.dignity += 5; } },
                { title: "Unirse al grupo del conocido para entrar mas rapido", effect: "+10 Onda, posible separacion del propio grupo en el boliche", action: () => { STATE.vibes += 10; showToast("Entraron con el grupo del conocido. Se mezclaron los grupos dentro."); } }
            ]
        },
        {
            id: "barra_2x1", turnMin: 13, turnMax: 16, used: false,
            zone: "BARRA PRINCIPAL - 03:10 HS", emoji: "🍹",
            title: "Promo 2x1 en la barra de Pronto!",
            desc: () => `El barman te avisa: '2x1 en tragos simples los primeros 10 minutos. Aprovecha.'`,
            choices: () => [
                { title: "Pedir 2 Fernet y guardar uno para despues", effect: "-$3.500, +2 tragos (+25% Alcohol ahora, +20% despues cuando lo uses)", action: () => { STATE.money -= 3500; STATE.alcohol += 25; STATE.bladder += 15; showToast("2x1 aprovechado. Un Fernet en la mano y uno guardado."); } },
                { title: "Pedir 2 Gin Tonic para vos y alguien del grupo", effect: "-$4.000, +15% Alcohol, +20 Onda (invitas)", action: () => { STATE.money -= 4000; STATE.alcohol += 15; STATE.vibes += 20; } },
                { title: "Pedir 2 tragos para ofrecerle uno a la crush si la ves", effect: "-$4.000, trago disponible para el momento justo", action: () => { if (STATE.money >= 4000) { STATE.money -= 4000; STATE.alcohol += 10; STATE.crushProgress += 15; showToast("Tenes un trago listo para ofrecerle a " + STATE.crushName + " cuando la veas."); } else { alert("No alcanza la plata para el 2x1."); } } }
            ]
        },
        {
            id: "barra_plata_piso", turnMin: 13, turnMax: 17, used: false,
            zone: "BARRA PRINCIPAL - 03:15 HS", emoji: "💸",
            title: "Encontras plata en el piso de la barra",
            desc: () => `Al acercarte a la barra ves un billete en el piso. $2.000 limpios. Nadie lo vio todavia.`,
            choices: () => [
                { title: "Agacharte y guardartelo rapido", effect: "+$2.000 encontrados, +5 Onda (hoy es tu dia)", action: () => { STATE.money += 2000; STATE.vibes += 5; showToast("$2.000 en el bolsillo. La noche empieza con suerte."); } },
                { title: "Dejarlo, no es tuyo", effect: "+15 Dignidad (honesto), pero $0", action: () => { STATE.dignity += 15; } },
                { title: "Levantarlo y preguntarle a la barra si alguien lo perdio", effect: "+20 Dignidad, azar: 30% te dicen 'quedatelo' (+$2.000 igual)", action: () => { STATE.dignity += 20; if (Math.random() < 0.3) { STATE.money += 2000; showToast("El barman dijo 'quedatelo hermano, nadie va a preguntar'. Karma positivo."); } } }
            ]
        },
        {
            id: "barra_trago_equivocado", turnMin: 14, turnMax: 18, used: false,
            zone: "BARRA PRINCIPAL - 03:30 HS", emoji: "🥃",
            title: "Te traen el trago equivocado",
            desc: () => `Pediste Gin Tonic y te trajeron Fernet con Coca. El barman ya atendio a otra persona.`,
            choices: () => [
                { title: "Tomartelo igual, total es alcohol", effect: "+20% Alcohol extra inesperado, +15% Vejiga", action: () => { STATE.alcohol += 20; STATE.bladder += 15; showToast("Gratis y mas fuerte. La noche se acelero."); } },
                { title: "Reclamar y esperar el trago correcto (5 min)", effect: "Trago correcto, -5 Onda (perdiste tiempo)", action: () => { STATE.vibes -= 5; STATE.alcohol += 15; } },
                { title: "Usar el error como excusa para hablar con el barman y pedir consejo de tragos", effect: "+10 Onda, el barman puede darte info util del boliche", action: () => { STATE.vibes += 10; showToast("El barman te dijo que la crush estuvo antes pidiendo en la barra. Informacion valiosa."); STATE.crushProgress += 5; } }
            ]
        },
        {
            id: "barra_fiado", turnMin: 16, turnMax: 20, used: false,
            zone: "BARRA PRINCIPAL - 04:00 HS", emoji: "🤝",
            title: "Intentas fiar un trago en la barra",
            desc: () => `Se te acabo la plata pero falta mucho para que termine la noche. El barman de turno es nuevo.`,
            choices: () => [
                { title: "Intentar el chamuyo del fiado con el barman nuevo", effect: "Azar: 30% te dan el trago (+20% Alcohol gratis) / 70% te dicen que no (-10 Dignidad)", action: () => { if (Math.random() < 0.3) { STATE.alcohol += 20; showToast("El barman nuevo te fio el trago. Eres un genio social."); } else { STATE.dignity -= 10; showToast("Te dijeron que no y te miraron raro."); } } },
                { title: "Pedirle plata prestada a un amigo del grupo", effect: "+$3.000 prestados (deuda), +15% Alcohol", action: () => { STATE.money += 3000; STATE.alcohol += 15; showToast(`${STATE.amigo2} te presto $3.000. La deuda quedo anotada.`); } },
                { title: "Pedir agua gratis y aguantar el alcohol que tenes", effect: "-10% Alcohol (bajas un poco), +5 Dignidad", action: () => { STATE.alcohol = Math.max(0, STATE.alcohol - 10); STATE.dignity += 5; } }
            ]
        },
        {
            id: "pista_perdiste_grupo", turnMin: 15, turnMax: 20, used: false,
            zone: "PISTA PRINCIPAL - 03:45 HS", emoji: "🔍",
            title: "Te perdiste del grupo en la pista",
            desc: () => `La pista esta a reventar. Miras para todos lados y no ves a nadie del grupo. El celular no tiene senal.`,
            choices: () => [
                { title: "Ir directo al VIP, ahi suelen estar todos", effect: "Azar: 70% los encontras (+10 Onda) / 30% terminas conociendo gente nueva (+15 Onda igual)", action: () => { if (Math.random() < 0.7) { STATE.vibes += 10; showToast("Los encontraste en el VIP con tragos nuevos."); } else { STATE.vibes += 15; showToast("No encontraste al grupo pero hiciste 3 amigos nuevos."); } } },
                { title: "Ir a la barra (punto de encuentro clasico)", effect: "+10 Onda, -$2.000 si tenes que esperar con un trago", action: () => { STATE.money -= 2000; STATE.vibes += 10; STATE.alcohol += 15; } },
                { title: STATE.crushAtPrevia ? () => "Mandarle mensaje a " + STATE.crushName + " para encontrarte" : "Llamar a alguien del grupo", effect: STATE.crushAtPrevia ? "+15 Conexion (excusa perfecta para buscarse), -5% Bateria" : "-5% Bateria, los encontras en 5 min", action: () => { STATE.battery -= 5; if (STATE.crushAtPrevia) { STATE.crushProgress += 15; showToast(STATE.crushName + " te respondio: 'Estoy en el VIP, veni!'"); } } }
            ]
        },
        {
            id: "pista_circulo_baile", turnMin: 14, turnMax: 19, used: false,
            zone: "PISTA PRINCIPAL - 03:40 HS", emoji: "⭕",
            title: "Se arma un circulo de baile en la pista",
            desc: () => `El grupo forma un circulo y empiezan a mandarse al centro a bailar. ${STATE.crushAtPrevia ? STATE.crushName + " esta en el circulo mirando." : ""}`,
            choices: () => [
                { title: "Entrar al centro a dar todo sin vergüenza", effect: "Azar: 75% +25 Onda (eres la estrella) / 25% -15 Dignidad (pifiaste)", action: () => { if (Math.random() < 0.75) { STATE.vibes += 25; if (STATE.crushAtPrevia) STATE.crushProgress += 20; showToast("El circulo exploto. Todos te aplaudieron."); } else { STATE.dignity -= 15; showToast("El movimiento no salio bien. Hubo silencio incomodo."); } } },
                { title: "Aplaudir y animar desde afuera del circulo", effect: "+10 Onda, sin riesgo", action: () => { STATE.vibes += 10; } },
                { title: STATE.crushAtPrevia ? () => "Empujar a " + STATE.crushName + " al centro primero" : "Empujar al ${STATE.amigo1} al centro para que arranque", effect: STATE.crushAtPrevia ? "+15 Conexion (picarda) si se rie / -10 si se enoja" : "+20 Onda (${STATE.amigo1} es epico bailando)", action: () => { if (STATE.crushAtPrevia) { if (Math.random() < 0.8) { STATE.crushProgress += 15; showToast(STATE.crushName + " se cago de risa y bailo genial."); } else { STATE.crushProgress -= 10; showToast(STATE.crushName + " no se quiso mover y te miro raro."); } } else { STATE.vibes += 20; } } }
            ]
        },
        {
            id: "pronto_cm_mensaje", turnMin: 14, turnMax: 19, used: false,
            zone: "EN PRONTO! - 03:30 HS", emoji: "📱",
            title: "El CM de Pronto! te respondio el mensaje",
            desc: () => `Hace unos dias le mandaste un mensaje a la cuenta de Instagram de Pronto!. Esta noche, adentro del boliche, te llega la respuesta: "Hola! Sos fan de Pronto!? Pasa por la barra y pregunta por Nati, hay algo para vos."`,
            choices: () => [
                { title: "Ir directo a la barra a buscar a Nati de Pronto!", effect: "+$3.000 en consumicion gratis, +20 Onda (VIP treatment)", action: () => { STATE.money += 3000; STATE.vibes += 20; STATE.dignity += 10; alert("Nati de Pronto! te dio una consumicion VIP por ser fan. 'Gracias por el aguante de siempre!'"); } },
                { title: "Publicar el mensaje en tus stories (social proof)", effect: "-5% Bateria, +25 Onda, posible repost de Pronto!", action: () => { STATE.battery -= 5; STATE.vibes += 25; if (Math.random() < 0.4) { STATE.crushProgress += 15; showToast("Pronto reposteo tu historia! La crush lo vio y te escribio."); } } },
                { title: "Invitar a la crush a ir juntos a buscar el beneficio", effect: "+20 Conexion (excusa perfecta), +$1.500 en consumicion dividida", req: "Estrategia social", action: () => { STATE.crushProgress += 20; STATE.money += 1500; showToast("Fueron juntos a la barra. El gesto del CM de Pronto! fue el pretexto perfecto."); } }
            ]
        },
        {
            id: "pronto_rrpp_encuentro", turnMin: 12, turnMax: 15, used: false,
            zone: "ENTRADA DEL PRONTO - 02:45 HS", emoji: "🤵",
            title: "Te encontras al RRPP de Pronto!",
            desc: () => `Nico, el RRPP principal de Pronto!, esta en la puerta con su tablet. Te ve y te reconoce de verlo siempre. "Che, ¿como andan? Tengo mesa VIP disponible si juntan el grupo."`,
            choices: () => [
                { title: "Hablar con Nico RRPP y pedir mesa VIP con descuento", effect: "Mesa VIP por $15.000 en vez de $20.000 (-$5.000 de descuento al completar vaquita)", action: () => { STATE.vaquitaTarget = 15000; STATE.dignity += 15; showToast("Nico te consiguio el descuento VIP. La vaquita baja a $15.000."); } },
                { title: "Pedirle a Nico que meta al grupo en la lista gratis", effect: "Azar: 60% entran gratis todos (+20 Onda) / 40% solo vos gratis", action: () => { if (Math.random() < 0.6) { STATE.money += 6000; STATE.vibes += 20; showToast("Nico los metio a todos en la lista. Nadie pago entrada."); } else { STATE.money += 3000; STATE.vibes += 10; showToast("Nico te metio a vos solo en la lista. Los demas pagaron."); } } },
                { title: "Pedirle el contacto de Nico para futuras salidas a Pronto!", effect: "+15 Dignidad (vision a largo plazo), +10 Onda", action: () => { STATE.dignity += 15; STATE.vibes += 10; showToast("Guardaste el numero de Nico RRPP. Para la proxima es facil entrar."); } }
            ]
        },
        {
            id: "pronto_dj_bano", turnMin: 16, turnMax: 22, used: false,
            zone: "BAÑOS DEL PRONTO - 04:00 HS", emoji: "🎧",
            title: "Te encontras a uno de los DJs en el baño",
            desc: () => `En la fila del bano, adelante tuyo esta DJ Mati Blanco en persona. Esta en su break de 20 minutos. Ves la oportunidad de pedirle algo.`,
            choices: () => [
                { title: "Pedirle que ponga el tema favorito de la crush", effect: "+35 Conexion si lo pone (momento magico en la pista)", action: () => { if (Math.random() < 0.75) { STATE.crushProgress += 35; STATE.vibes += 20; alert("DJ Mati Blanco puso el pedido. El tema sono y vos mirastes a " + STATE.crushName + " directo. Momento cinematico."); } else { STATE.vibes += 10; showToast("Mati dijo que ya tenia la set lista pero igual fue un honor charlar."); } } },
                { title: "Pedirle una foto para las stories", effect: "+20 Onda, post viral potencial, -5% Bateria", action: () => { STATE.battery -= 5; STATE.vibes += 20; if (Math.random() < 0.5) { STATE.crushProgress += 10; showToast("La foto con DJ Mati fue epica. La crush la vio en las stories y te respondio."); } } },
                { title: "Charlar de musica y pedirle consejos de que boliche va a tocar la proxima", effect: "+15 Onda, info insider sobre el circuito nocturno", action: () => { STATE.vibes += 15; STATE.dignity += 10; showToast("Mati te invito a la inauguracion del proximo boliche de la temporada. Contacto VIP conseguido."); } }
            ]
        },
        {
            id: "pronto_dueño_avistamiento", turnMin: 19, turnMax: 24, used: false,
            zone: "SECTOR VIP - 04:30 HS", emoji: "👔",
            title: "El dueño de Pronto! aparece en el VIP",
            desc: () => `El dueño de Pronto!, Fabian, aparece en el VIP saludando mesas. Es el que toma las decisiones. Si te ve bien vestido y con onda, puede abrirte puertas.`,
            choices: () => [
                { title: "Acercarte y presentarte, decir que siempre venis a Pronto!", effect: STATE.style >= 70 ? "+30 Onda, Fabian te da consumicion VIP ($5.000 de valor)" : "+10 Onda pero sin beneficio extra por el outfit", action: () => { if (STATE.style >= 70) { STATE.money += 5000; STATE.vibes += 30; alert("Fabian te reconocio como un cliente frecuente y mando una ronda a tu mesa. Pronto! te tiene en la lista de la proxima."); } else { STATE.vibes += 10; showToast("Fabian saludó con onda pero se fue rapido."); } } },
                { title: "No molestarlo, es su trabajo y su noche tambien", effect: "+15 Dignidad (respeto), neutral", action: () => { STATE.dignity += 15; } },
                { title: "Pedirle una foto para las redes mencionando a Pronto!", effect: "+25 Onda, si posteas tageando a Pronto! pueden repostearte", action: () => { STATE.battery -= 10; STATE.vibes += 25; if (Math.random() < 0.5) { showToast("Pronto reposteo tu foto con Fabian. Hiciste 200 nuevos seguidores esta noche."); STATE.crushProgress += 10; } } }
            ]
        },
        {
            id: "pronto_juampa_cabina", turnMin: 17, turnMax: 22, used: false,
            zone: "CERCA DE LA CABINA - 04:10 HS", emoji: "⚡",
            title: "DJ Juampa Malpiedi esta en la cabina",
            desc: () => `Pasas cerca de la cabina y ves a DJ Juampa Malpiedi controlando la set. Te ve y hace un gesto. Alguien que conozcas le dijo que estabas ahi.`,
            choices: () => [
                { title: "Acercarte a la cabina y charlar un momento", effect: "+20 Onda, puede bajar el volumen del siguiente tema para que puedas hablar con la crush", action: () => { STATE.vibes += 20; STATE.crushProgress += 10; showToast("Juampa bajo el volumen 30 segundos justo cuando estabas al lado de " + STATE.crushName + ". Pudieron charlar."); } },
                { title: "Pedirle que ponga un techno mas tranquilo para tener mas charla", effect: "Cambia genero a techno melodico: +15 Energia, mejor ambiente para hablar", action: () => { STATE.musicGenre = "techno"; STATE.energy += 15; STATE.vibes += 10; showToast("Juampa Malpiedi bajo la intensidad. El ambiente cambio. Mas charla, menos pogo."); } },
                { title: "Pedirle que la suba al maximo para el pogo", effect: "+25 Onda, toda la pista explotó, -15% Energia", action: () => { STATE.vibes += 25; STATE.energy -= 15; showToast("Juampa subio el volumen al 100. Pronto! exploto. Pogo historico."); } }
            ]
        },
        {
            id: "derrame_trago_encima", turnMin: 14, turnMax: 20, used: false,
            zone: "PISTA / BARRA - 03:50 HS", emoji: "💧",
            title: "Alguien te derrama el trago encima",
            desc: () => `Un tipo distraido choca con vos y te tira el trago encima. La remera esta empapada. Todos lo vieron.`,
            choices: () => [
                { title: "Rearte y seguir, no darle importancia", effect: "+15 Dignidad (actitud), +10 Onda (carismático)", action: () => { STATE.dignity += 15; STATE.vibes += 10; showToast("Tu reaccion fue epica. El tipo se disculpo y te compro otro trago."); STATE.alcohol += 15; } },
                { title: "Reclamar y pedir que te compre otro trago", effect: "Azar: 70% te compra trago (+20% Alcohol gratis) / 30% se hace el boludo -15 Dignidad", action: () => { if (Math.random() < 0.7) { STATE.alcohol += 20; showToast("El tipo se disculpo y te invito el trago. Bien."); } else { STATE.dignity -= 15; showToast("El tipo se hizo el boludo y se fue. Te quedaste mojado y sin trago."); } } },
                { title: STATE.gender === "male" ? "Ir al baño a secarte y ver si la remera se recupera" : "Ir al baño a recuperar el look", effect: "-10 Onda (perdes tiempo), +10 Estilo si lo lograste", action: () => { STATE.vibes -= 10; if (Math.random() < 0.5) { STATE.style += 10; showToast("Lograste secar la remera. Volviste presentable."); } else { STATE.style -= 10; showToast("La mancha quedo. Mala noche para el outfit."); } } }
            ]
        },
        {
            id: "amigo_llorando_bano", turnMin: 17, turnMax: 21, used: false,
            zone: "BAÑOS DEL PRONTO - 04:15 HS", emoji: "😭",
            title: "Tu amigo esta llorando en el baño",
            desc: () => `Entras al baño y encontras al ${STATE.amigo2} llorando en el rincón. Le escribio a su ex y no le contestó. El alcohol hizo efecto.`,
            choices: () => [
                { title: "Quedarte 10 minutos bancandolo y hablar", effect: "-10 Onda (perdiste tiempo de boliche), +25 Dignidad (amigo de verdad)", action: () => { STATE.dignity += 25; STATE.vibes -= 10; showToast(`Lo bancaste. ${STATE.amigo2} dijo 'sos el mejor hermano'. Vale mas que cualquier conquista.`); } },
                { title: "Darle un vaso de agua y decirle que salga a bailar para olvidar", effect: () => `+10 Onda (solucion rapida), pero ${STATE.amigo2} queda medio mal`, action: () => { STATE.vibes += 10; STATE.dignity += 5; } },
                { title: () => `Llamar al ${STATE.amigo1} para que lo ayude y seguir con tu noche`, effect: "+15 Onda (delegas bien), -10 Dignidad (lo abandonate un poco)", action: () => { STATE.vibes += 15; STATE.dignity -= 10; } }
            ]
        },
        {
            id: "amigo_enamora_amiga", turnMin: 16, turnMax: 21, used: false,
            zone: "EN PRONTO! - 04:00 HS", emoji: "💕",
            title: "Tu amigo se enamoro de la mejor amiga de la crush",
            desc: () => `${STATE.amigo2} te agarra del brazo: "${STATE.crushName} tiene una amiga que me volo la cabeza. ¿Me presentas?" Puede ayudarte o complicarte la noche.`,
            choices: () => [
                { title: "Presentarlos de inmediato (ayudas al amigo)", effect: () => `+20 Dignidad (buen amigo), y la amiga puede tirar data de la crush al ${STATE.amigo2} (+10 Conexion)`, action: () => { STATE.dignity += 20; STATE.crushProgress += 10; showToast("Los presentaste. La amiga de " + STATE.crushName + " le conto al ${STATE.amigo2} que la crush ya te habia mencionado."); } },
                { title: "Decirle que lo presentes vos mismo directamente", effect: () => `+15 Onda para ${STATE.amigo2}, vos quedas como facilitador social`, action: () => { STATE.vibes += 15; STATE.dignity += 10; } },
                { title: "Decirle que primero necesitas avanzar vos con la crush antes de mezclar grupos", effect: () => `+10 Dignidad (estrategia), ${STATE.amigo2} se copa igual`, action: () => { STATE.dignity += 10; STATE.crushProgress += 5; } }
            ]
        },
        {
            id: "ex_nueva_pareja", turnMin: 15, turnMax: 22, used: false,
            zone: "EN PRONTO! - 03:50 HS", emoji: "😤",
            title: "Tu ex esta con alguien nuevo en el boliche",
            desc: () => `Ves a tu ex bailando con alguien. Esta bien vestido/a, parece copado/a. Te vio y miro para otro lado.`,
            choices: () => [
                { title: "Ignorarlos completamente y enfocarte en la crush", effect: "+20 Dignidad, +15 Conexion (enfocado)", action: () => { STATE.dignity += 20; STATE.crushProgress += 15; showToast("Ignoraste al ex completamente. La madurez del siglode. Te enfocaste en " + STATE.crushName + "."); } },
                { title: "Saludar con clase y seguir de largo", effect: "+25 Dignidad (impecable), +10 Onda", action: () => { STATE.dignity += 25; STATE.vibes += 10; } },
                { title: "Tomar un trago extra para procesar el momento", effect: "+20% Alcohol, -5 Dignidad (lo necesitabas)", action: () => { STATE.money -= 3000; STATE.alcohol += 20; STATE.bladder += 10; STATE.dignity -= 5; } }
            ]
        },
        {
            id: "concurso_baile", turnMin: 16, turnMax: 21, used: false,
            zone: "PISTA PRINCIPAL - 04:00 HS", emoji: "🏆",
            title: "Pronto arma un concurso de baile",
            desc: () => `En la pista se forma un circulo espontaneo. Alguien grita: '¡Concurso de baile! El que mejor baila se lleva una consumicion libre!' Pronto! entra en modo campeonato.`,
            choices: () => [
                { title: "Anotarse y entrar al concurso", effect: "Azar: 40% ganas (consumicion libre $8.000) / 60% perdes pero +20 Onda igual", action: () => { if (Math.random() < 0.4) { STATE.money += 8000; STATE.vibes += 30; STATE.crushProgress += 20; alert("GANASTE el concurso de baile de Pronto!! Consumicion libre y todos te aplaudieron. " + STATE.crushName + " te miro con otros ojos."); } else { STATE.vibes += 20; showToast("No ganaste pero el publico te aplaudio igual. Momento epico."); } } },
                { title: STATE.crushAtPrevia ? () => "Mandar a " + STATE.crushName + " al concurso y alentarlo/a" : "Alentar desde afuera y filmar para las stories", effect: STATE.crushAtPrevia ? "+25 Conexion (lo/la apoyaste), -5% Bateria" : "-5% Bateria, +10 Onda", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 25; STATE.battery -= 5; showToast(STATE.crushName + " concurso y gano. Te busco primero con la mirada."); } else { STATE.battery -= 5; STATE.vibes += 10; } } },
                { title: "Quedarse viendo desde lejos", effect: "+5 Dignidad (sin exposicion)", action: () => { STATE.dignity += 5; } }
            ]
        },
        {
            id: "crush_pista_bailando", turnMin: 19, turnMax: 23, used: false,
            condition: () => STATE.crushAtPrevia || STATE.crushProgress > 40,
            zone: "PISTA PRINCIPAL - 04:30 HS", emoji: "💃",
            title: () => `${STATE.crushName} te invita a bailar`,
            desc: () => `De la nada, ${STATE.crushName} se acerca y te agarra de la mano: 'Dale, veni a bailar.' La pista esta en llamas.`,
            choices: () => [
                { title: "Seguirle el ritmo con confianza total", effect: STATE.alcohol >= 35 ? "+40 Conexion (momento magico) +15 Onda" : "+25 Conexion (faltaba un poco de coraje)", action: () => { const bonus = STATE.alcohol >= 35 ? 40 : 25; STATE.crushProgress += bonus; STATE.vibes += 15; showToast("Bailaron juntos. El boliche desaparecio por un momento."); } },
                { title: "Bailar pero mantener distancia (jugarsela lento)", effect: "+20 Conexion, +15 Dignidad (respeto)", action: () => { STATE.crushProgress += 20; STATE.dignity += 15; } },
                { title: "Proponer salir un momento al patio para charlar mejor", effect: "+30 Conexion (intimidad real) si acepta, 80% acepta", action: () => { if (Math.random() < 0.8) { STATE.crushProgress += 30; showToast("Se fueron al patio a charlar. Momento mas real que toda la pista."); } else { STATE.crushProgress += 10; showToast("Prefirio quedarse bailando. Seguiste igual."); } } }
            ]
        },
        {
            id: "crush_amigos_test", turnMin: 18, turnMax: 22, used: false,
            zone: "SECTOR VIP - 04:20 HS", emoji: "👥",
            title: () => `Las amigas de ${STATE.crushName} te evaluan`,
            desc: () => `Las amigas de ${STATE.crushName} te rodean con cara de detectives. Una te pregunta directamente: '¿Y vos que onda tenes?'`,
            choices: () => [
                { title: "Ser natural y copado, hablar con confianza sin querer caerle bien", effect: "Azar: 75% aprueban (+25 Conexion) / 25% no convences (-5 Conexion)", action: () => { if (Math.random() < 0.75) { STATE.crushProgress += 25; showToast("Las amigas aprobaron. Una le susurro algo a " + STATE.crushName + " y se sonrio."); } else { STATE.crushProgress -= 5; showToast("Una de las amigas frunció el ceño. La evaluacion fue dura."); } } },
                { title: "Invitar una ronda a todo el grupo para caer bien", effect: "-$6.000, +30 Conexion (aprobado por el grupo)", req: "Requiere $6.000", action: () => { if (STATE.money >= 6000) { STATE.money -= 6000; STATE.crushProgress += 30; showToast("Las amigas dijeron 'este si'. La mejor inversion de la noche."); } else { alert("No tenes plata para la ronda."); return false; } } },
                { title: "Ser honesto: 'Me gusta " + STATE.crushName + " y vine a hablar con ella/el'", effect: "+35 Conexion (valentia pura) -10 Dignidad (exposicion total)", action: () => { STATE.crushProgress += 35; STATE.dignity -= 10; showToast("Las amigas se miraron y dijeron 'qué directo'. " + STATE.crushName + " se puso roja/o."); } }
            ]
        },
        {
            id: "crush_celos_situacion", turnMin: 20, turnMax: 24, used: false,
            zone: "SECTOR VIP - 04:45 HS", emoji: "😒",
            title: () => `${STATE.crushName} parece celoso/a`,
            desc: () => `Alguien te estuvo hablando un rato en la pista. Cuando volviste, ${STATE.crushName} te miro diferente. Parece celoso/a.`,
            choices: () => [
                { title: "Ignorar la situacion y acercarte a la crush como si nada", effect: "+20 Conexion (confianza), dejas que lo procese solo/a", action: () => { STATE.crushProgress += 20; showToast("Te acercaste con naturalidad. " + STATE.crushName + " se relajo de a poco."); } },
                { title: "Explicar quien era la otra persona para que no haya drama", effect: "+15 Conexion, -5 Dignidad (un poco defensivo)", action: () => { STATE.crushProgress += 15; STATE.dignity -= 5; } },
                { title: "Provocar un poco mas para que los celos suban (alto riesgo)", effect: "Azar: 40% funciona y la crush actua (+30 Conexion) / 60% se enoja y se va (-20 Conexion)", action: () => { if (Math.random() < 0.4) { STATE.crushProgress += 30; showToast(STATE.crushName + " actuo. Se acerco y tomo el control de la situacion."); } else { STATE.crushProgress -= 20; showToast(STATE.crushName + " se fue con sus amigas. El plan salio mal."); } } }
            ]
        },
        {
            id: "crush_tip_amiga", turnMin: 19, turnMax: 23, used: false,
            zone: "SECTOR VIP - 04:35 HS", emoji: "🤫",
            title: () => `La mejor amiga de ${STATE.crushName} te da un tip`,
            desc: () => `La mejor amiga de la crush te lleva a un lado y te dice en voz baja: '¿Sabes que te menciona bastante? Pero es muy orgullosa. Tenes que dar el primer paso vos.'`,
            choices: () => [
                { title: "Ir directo a hablar con la crush ahora que tenes info", effect: "+35 Conexion (momento de accion), alta adrenalina", action: () => { STATE.crushProgress += 35; showToast("Fuiste con todo. La crush se sorprendio pero le gusto. Momento decisivo de la noche."); } },
                { title: "Agradecer el tip y tomarte unos minutos para prepararte", effect: "+20 Conexion (planificado), +10 Dignidad", action: () => { STATE.crushProgress += 20; STATE.dignity += 10; } },
                { title: "Pedirle a la amiga que le diga algo de tu parte primero", effect: "Azar: 60% funciona (+25 Conexion) / 40% la crush se ofende por el indirecto -10", action: () => { if (Math.random() < 0.6) { STATE.crushProgress += 25; showToast("La amiga hizo de mensajera. " + STATE.crushName + " te busco con la mirada."); } else { STATE.crushProgress -= 10; showToast(STATE.crushName + ": 'Si me quiere decir algo que me lo diga el/ella.'"); } } }
            ]
        },
        {
            id: "celular_muerto", turnMin: 18, turnMax: 24, used: false,
            condition: () => STATE.battery <= 15,
            zone: "EN PRONTO! - 04:30 HS", emoji: "🔋",
            title: "El celular se esta quedando sin bateria",
            desc: () => `${STATE.battery}% de bateria. Si se apaga te quedas sin mapa, sin contacto con el grupo y sin stories.`,
            choices: () => [
                { title: "Buscar un cargador en la barra o preguntar al staff", effect: "Azar: 60% encuentras cargador (+30% Bateria) / 40% no hay", action: () => { if (Math.random() < 0.6) { STATE.battery += 30; showToast("El barman tenia un cable. Conectaste 10 minutos. +30% Bateria."); } else { showToast("No habia cargador disponible. El reloj sigue corriendo."); } } },
                { title: "Poner el celular en modo avion para ahorrar bateria", effect: "+15 Bateria ahorrada (no gastas mas por un rato), sin stories ni mensajes", action: () => { STATE.battery += 15; showToast("Celular en modo avion. La bateria dura mas pero no podes ver mensajes."); } },
                { title: "Usarlo para lo mas importante: mandar un mensaje a la crush antes que se apague", effect: "-5% Bateria, +20 Conexion si responde", action: () => { STATE.battery -= 5; STATE.crushProgress += 20; showToast("Usaste los ultimos jugos del cel para escribirle. Vale la pena."); } }
            ]
        },
        {
            id: "open_bar_sorpresa", turnMin: 15, turnMax: 20, used: false,
            zone: "BARRA PRINCIPAL - 03:45 HS", emoji: "🎉",
            title: "Pronto anuncia Open Bar sorpresa",
            desc: () => `Por los parlantes suena una sirena y el DJ toma el micro: '¡30 MINUTOS DE OPEN BAR PARA TODOS! ¡Cortesia de Pronto!' El salon explota.`,
            choices: () => [
                { title: "Ir a la barra y tomar todo lo que se pueda en 30 minutos", effect: "+35% Alcohol, +20% Vejiga, +20 Onda (modo salvaje ON)", action: () => { STATE.alcohol += 35; STATE.bladder += 20; STATE.vibes += 20; showToast("Open bar aprovechado al maximo. La noche se fue a otro nivel."); } },
                { title: "Tomar uno solo e invitar a la crush", effect: "+20 Conexion (gesto), +15% Alcohol, -0 plata", action: () => { STATE.alcohol += 15; STATE.crushProgress += 20; showToast("Invitaste a " + STATE.crushName + " aprovechando el open bar. Gesto sin costo."); } },
                { title: "Aprovechar para pedir agua y bajar el alcohol existente", effect: "-15% Alcohol (bajaste), +10 Dignidad, la cabeza despejada para el momento decisivo", action: () => { STATE.alcohol = Math.max(0, STATE.alcohol - 15); STATE.dignity += 10; } }
            ]
        },
        {
            id: "fotógrafo_pronto", turnMin: 15, turnMax: 21, used: false,
            zone: "EN PRONTO! - 03:55 HS", emoji: "📸",
            title: "El fotografo oficial de Pronto! quiere sacarte una foto",
            desc: () => `El fotografo de Pronto! te apunta con la camara. Si la foto sale bien va al Instagram del boliche y te etiquetan.`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Jalar a " + STATE.crushName + " para salir en la foto juntos" : "Posar con todo el grupo", effect: STATE.crushAtPrevia ? "+30 Conexion (foto juntos en el Instagram de Pronto!)" : "+20 Onda, foto viral potencial", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 30; STATE.battery -= 5; showToast("Pronto subio la foto y los etiqueto a los dos. La foto fue el momento de la noche."); } else { STATE.vibes += 20; showToast("Pronto subio la foto del grupo. 300 likes en 20 minutos."); } } },
                { title: "Posar solo/a con toda la actitud", effect: "+15 Onda, si la crush te ve en el Instagram de Pronto! +15 Conexion", action: () => { STATE.vibes += 15; if (Math.random() < 0.6) STATE.crushProgress += 15; } },
                { title: "Esquivar la foto, no queres aparecer en las redes del boliche", effect: "+10 Dignidad (privacidad)", action: () => { STATE.dignity += 10; } }
            ]
        },
        {
            id: "vip_famoso", turnMin: 18, turnMax: 23, used: false,
            zone: "SECTOR VIP - 04:25 HS", emoji: "⭐",
            title: "Hay alguien famoso en el VIP de Pronto!",
            desc: () => `Se corre la voz: hay un influencer/jugador de futbol en la mesa de al lado en el VIP. Todos quieren sacarse una foto.`,
            choices: () => [
                { title: "Acercarse y sacarse una foto para las stories", effect: "-8% Bateria, +20 Onda, potencial de 100 seguidores nuevos", action: () => { STATE.battery -= 8; STATE.vibes += 20; if (Math.random() < 0.4) { showToast("El famoso reposteo tu historia. +150 seguidores nuevos. La crush te escribio preguntando como llegaste ahi."); STATE.crushProgress += 15; } } },
                { title: "No molestar al famoso, tener clase", effect: "+15 Dignidad (elegancia)", action: () => { STATE.dignity += 15; } },
                { title: "Intentar presentarle a la crush al famoso (excusa social)", effect: "+20 Conexion (inventiva), el famoso puede o no coparlo", action: () => { STATE.crushProgress += 20; if (Math.random() < 0.5) { showToast("El famoso fue copado. Los tres charlaron 5 minutos. Moment inolvidable."); STATE.vibes += 15; } } }
            ]
        },

        {
            id: "sorteo_boliche", turnMin: 15, turnMax: 22, used: false,
            zone: "EN PRONTO! - 04:00 HS", emoji: "🎟️",
            title: "Pronto sortea algo en el salon",
            desc: () => `Pronto! anuncia por los parlantes que van a sortear una mesa VIP para el proximo sabado entre todos los presentes. Tenes que poner tu Instagram para participar.`,
            choices: () => [
                { title: "Anotar el Instagram y participar del sorteo", effect: "Azar: 10% ganas mesa VIP proximo sabado (+50 Onda, historia epica) / 90% no ganas pero igual", action: () => { STATE.battery -= 5; if (Math.random() < 0.1) { STATE.vibes += 50; STATE.dignity += 20; alert("¡GANASTE LA MESA VIP DEL PROXIMO SABADO EN PRONTO!! Te llamaron al frente. Todo el salon te aplaudio."); } else { STATE.vibes += 5; showToast("No ganaste pero participaste. El proximo puede ser."); } } },
                { title: "No participar, estas enfocado/a en la noche de hoy", effect: "+10 Dignidad (presente en el momento)", action: () => { STATE.dignity += 10; } },
                { title: STATE.crushAtPrevia ? () => "Anotar a " + STATE.crushName + " tambien y apostar a que si gana van juntos" : "Anotar al grupo entero para mas chances", effect: STATE.crushAtPrevia ? "+20 Conexion (ya planificando el proximo sabado juntos)" : "+5 Onda", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 20; showToast("Le anotaste a los dos. Si ganan, ya tienen plan para el proximo sabado."); } else { STATE.vibes += 5; } } }
            ]
        },
        {
            id: "patovica_conflicto", turnMin: 16, turnMax: 22, used: false,
            zone: "EN PRONTO! - 04:05 HS", emoji: "🚫",
            title: "Un patovica te quiere sacar del boliche",
            desc: () => `Un patovica te agarra del brazo: 'Vos, afuera. Te vi haciendo algo que no corresponde.' No entiendiste que hiciste.`,
            choices: () => [
                { title: "Mantener la calma y explicar que no fue nada malo", effect: "Azar: 70% te cree y te deja estar (+15 Dignidad) / 30% igual te saca -30 Energia (fin de noche)", action: () => { if (Math.random() < 0.7) { STATE.dignity += 15; showToast("El patovica te escucho. Te dejo quedar con una advertencia."); } else { STATE.energy -= 30; alert("El patovica no escucho razones. Te saco del boliche 30 minutos. Perdiste tiempo valioso."); } } },
                { title: "Llamar al RRPP Nico para que interceda", effect: STATE.vibes >= 50 ? "+20 Dignidad (conoces gente), el patovica te suelta" : "Azar 50/50", action: () => { if (STATE.vibes >= 50) { STATE.dignity += 20; showToast("Nico RRPP aparecio y hablo con el patovica. Te dejaron quedar."); } else { if (Math.random() < 0.5) { STATE.dignity += 10; } else { STATE.energy -= 20; } } } },
                { title: "Aceptar salir 10 minutos y volver mas tranquilo/a", effect: "-10 Onda (baja un poco), +5 Dignidad, volviste con la cabeza fria", action: () => { STATE.vibes -= 10; STATE.dignity += 5; STATE.alcohol = Math.max(0, STATE.alcohol - 10); } }
            ]
        },
        {
            id: "tarot_patio", turnMin: 17, turnMax: 23, used: false,
            zone: "PATIO DEL PRONTO - 04:15 HS", emoji: "🔮",
            title: "Hay una tarotista en el patio de Pronto!",
            desc: () => `En el patio exterior hay una tarotista leyendo cartas. Una cola de chicas espera. Los chicos la miran de costado.`,
            choices: () => [
                { title: "Pagar $1.500 y hacerte leer el tarot", effect: "Azar: puede predecir la noche con la crush (outcome aleatorio)", action: () => { if (STATE.money >= 1500) { STATE.money -= 1500; const r = Math.random(); if (r < 0.33) { STATE.crushProgress += 25; alert("La tarotista: 'Veo una persona especial muy cerca. Esta noche algo va a pasar.' Te sonries."); } else if (r < 0.66) { STATE.dignity += 15; alert("La tarotista: 'Veo que estas tomando buenas decisiones. La noche es tuya.'"); } else { STATE.vibes += 20; alert("La tarotista: 'Salud, amor y plata. Todo llega. Esta noche es de festejo.'"); } } else { alert("No tenes plata para el tarot."); } } },
                { title: "Hacer que la tarotista lea la carta de la crush (sin decirle el nombre)", effect: "+15 Onda (la experiencia fue divertida), -$1.000", action: () => { if (STATE.money >= 1000) { STATE.money -= 1000; STATE.vibes += 15; showToast("La tarotista dijo que la persona que tenes en mente ya siente algo. O quizas dijo cualquier cosa. Igual suena bien."); } } },
                { title: "Mirar de lejos con escepticismo pero con curiosidad", effect: "+5 Dignidad (no cres en eso), igual te quedaste pensando", action: () => { STATE.dignity += 5; } }
            ]
        },
        {
            id: "crisis_existencial", turnMin: 20, turnMax: 25, used: false,
            zone: "PISTA PRINCIPAL - 05:00 HS", emoji: "🌀",
            title: "Crisis existencial en la pista a las 5 AM",
            desc: () => `Son las 5 de la mañana. La pista esta cargada de humo. Te quedas quieto un momento y de repente te preguntás: '¿Que estoy haciendo con mi vida?'`,
            choices: () => [
                { title: "Abrazar el caos y seguir bailando sin pensar", effect: "+20 Onda (no pienses, actua), -5 Dignidad (el existencialismo puede esperar)", action: () => { STATE.vibes += 20; STATE.dignity -= 5; showToast("Decidiste que las preguntas pueden esperar. Seguiste bailando."); } },
                { title: STATE.crushAtPrevia ? () => "Contarle la crisis a " + STATE.crushName + " (momento de vulnerabilidad)" : "Salir al patio a tomar aire y ordenar los pensamientos", effect: STATE.crushAtPrevia ? "+30 Conexion (intimidad real, vulnerabilidad) -10 Dignidad" : "+10 Energia, +5 Dignidad", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 30; STATE.dignity -= 10; showToast(STATE.crushName + " te escucho. Fue el momento mas real de la noche."); } else { STATE.energy += 10; STATE.dignity += 5; } } },
                { title: "Pedir otro trago para acallar el existencialismo", effect: "+15% Alcohol (cura temporal), -5 Dignidad (evitando el problema)", action: () => { STATE.money -= 3000; STATE.alcohol += 15; STATE.bladder += 10; STATE.dignity -= 5; } }
            ]
        },
        {
            id: "pista_tema_favorito", turnMin: 15, turnMax: 19, used: false,
            zone: "PISTA PRINCIPAL - 03:50 HS", emoji: "🎵",
            title: () => `DJ Mati Blanco pone el temazo que a todos enloquece`,
            desc: () => `De la nada explota un tema que todos conocen. La pista se mueve sola. ${STATE.crushAtPrevia || STATE.crushProgress > 30 ? STATE.crushName + " levanta los brazos y te mira." : "Es el pico de la noche."}`,
            choices: () => [
                { title: "Buscar a la crush y bailar el temazo juntos", effect: STATE.crushAtPrevia || STATE.crushProgress > 30 ? "+30 Conexion (momento de magia pura) +15 Onda" : "+15 Onda (fue epico igual)", action: () => { if (STATE.crushAtPrevia || STATE.crushProgress > 30) { STATE.crushProgress += 30; STATE.vibes += 15; showToast("Bailaron el temazo juntos. Los dos lo van a recordar."); } else { STATE.vibes += 15; } } },
                { title: "Cantar la letra completa con el grupo", effect: "+25 Onda, momento grupal epico", action: () => { STATE.vibes += 25; showToast("El grupo canto entero. Clasico de la noche para siempre."); } },
                { title: "Sacar el celular y filmar para las stories antes de disfrutarlo", effect: "-8% Bateria, +10 Onda, capturaste el momento (pero vivis a medias)", action: () => { STATE.battery -= 8; STATE.vibes += 10; } }
            ]
        },
        {
            id: "otro_grupo_invite", turnMin: 18, turnMax: 22, used: false,
            zone: "SECTOR VIP - 04:20 HS", emoji: "🥂",
            title: "Un grupo desconocido te invita a su mesa",
            desc: () => `Un grupo de gente copada en el VIP te hace señas: 'Che, tenemos botella de mas, sumentate.' No los conoces pero parecen buena onda.`,
            choices: () => [
                { title: "Unirte y mezclar, puede salir cualquier cosa", effect: "+20 Onda, posibilidad de conocer gente util para la noche", action: () => { STATE.vibes += 20; STATE.alcohol += 15; if (Math.random() < 0.4) { showToast("En la mesa habia alguien que conocia a la crush. Informacion util conseguida."); STATE.crushProgress += 15; } } },
                { title: "Agradecer y declinar, preferis tu grupo", effect: "+10 Dignidad, lealtad al grupo propio", action: () => { STATE.dignity += 10; } },
                { title: "Ir vos solo y despues traer al resto del grupo", effect: "+15 Onda (explorador social), trago gratis garantizado", action: () => { STATE.vibes += 15; STATE.alcohol += 20; showToast("Te sumaste primero. Despues llamaste a los demas. La botella alcanzo para todos."); } }
            ]
        },
        {
            id: "pronto_marti_pista", turnMin: 15, turnMax: 20, used: false,
            zone: "PISTA PRINCIPAL - 03:45 HS", emoji: "🌀",
            title: "DJ Marti Pieli sube el reggaeton al maximo",
            desc: () => `DJ Marti Pieli agarra el micro: '¡Vamos Pronto! ¿Quieren que lo suba?' La pista ruge. La noche llega a otro nivel.`,
            choices: () => [
                { title: "Ir al frente de la pista cuando sube el volumen", effect: "+20 Onda, -10% Energia (pogo total), si la crush esta: +20 Conexion", action: () => { STATE.vibes += 20; STATE.energy -= 10; if (STATE.crushAtPrevia || STATE.crushProgress > 35) { STATE.crushProgress += 20; } } },
                { title: "Pedir un tema especifico a Marti por señas desde la pista", effect: "Azar: 50% lo pone (+25 Conexion si es el tema de la crush) / 50% no te ve", action: () => { if (Math.random() < 0.5) { STATE.crushProgress += 25; STATE.vibes += 15; showToast("Marti Pieli te vio y puso el tema. La crush te miro desde el otro lado de la pista."); } else { STATE.vibes += 5; } } },
                { title: "Quedarse al costado disfrutando la musica y esperando el momento justo", effect: "+5 Energia (guardas fuerza), +10 Dignidad", action: () => { STATE.energy += 5; STATE.dignity += 10; } }
            ]
        },
        {
            id: "pronto_juan_aciti_charla", turnMin: 18, turnMax: 23, used: false,
            zone: "BARRA / PATIO - 04:25 HS", emoji: "🎵",
            title: "Juan Aciti esta en el patio en su break",
            desc: () => `Juan Aciti, pelo largo, copa en mano, esta tomando aire en el patio de Pronto!. Es accesible y esta de buen humor.`,
            choices: () => [
                { title: "Charlar de musica, decirle que su set estuvo brutal", effect: "+20 Onda, Juan Aciti puede darte acceso backstage", action: () => { STATE.vibes += 20; if (Math.random() < 0.5) { STATE.isVipUnlocked = true; checkGoal("vip"); showToast("Juan Aciti te dio pase de backstage. Accediste al area VIP desde atras."); } } },
                { title: "Pedirle foto y tagear a Pronto! en la story", effect: "+15 Onda, -5% Bateria, posible repost", action: () => { STATE.battery -= 5; STATE.vibes += 15; showToast("Juan Aciti posó re copado. Las stories fueron epicas."); } },
                { title: "Pedirle que cuando vuelva a la cabina ponga algo lento para hablar con la crush", effect: "+25 Conexion si lo pone (ambiente para charlar), 70% acepta", action: () => { if (Math.random() < 0.7) { STATE.crushProgress += 25; showToast("Juan Aciti cumplió. Puso un tema lento. El ambiente cambio."); } else { STATE.vibes += 10; } } }
            ]
        },
        {
            id: "bajon_amanecer", turnMin: 26, turnMax: 28, used: false,
            zone: "EL BAJON - 06:15 HS", emoji: "🌅",
            title: "El amanecer en la puerta de Pronto!",
            desc: () => `El sol empieza a asomar. Afuera de Pronto!, en la vereda, el grupo esta ahi parado mirando como amanece. Es el cierre de la noche.`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Ver el amanecer con " + STATE.crushName + " (el mejor final posible)" : "Sacar una foto del amanecer para las stories", effect: STATE.crushAtPrevia ? "+30 Conexion (momento cinematico) checkGoal bajon" : "-5% Bateria, momento epico capturado", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 30; checkGoal("bajon"); showToast("Vieron el amanecer juntos. Sin palabras. Solo el sol y ustedes."); } else { STATE.battery -= 5; STATE.vibes += 15; checkGoal("bajon"); } } },
                { title: "Hacer un recap en voz alta de los mejores momentos de la noche", effect: "+20 Onda, el grupo se une en el cierre", action: () => { STATE.vibes += 20; checkGoal("bajon"); showToast("Repasaron la noche entera riendose. Momentos para recordar."); } },
                { title: "Proponer hacer esto todos los sabados", effect: "+15 Onda, +15 Dignidad (sois legendarios)", action: () => { STATE.vibes += 15; STATE.dignity += 15; checkGoal("bajon"); } }
            ]
        },
        {
            id: "bajon_kiosco_24h", turnMin: 27, turnMax: 29, used: false,
            zone: "EL BAJON - 06:30 HS", emoji: "🏪",
            title: "Parada obligatoria en el kiosco 24 horas",
            desc: () => `El kiosco de la esquina esta abierto. Agua, medialunas, chicles, todo lo necesario para el bajón de la madrugada.`,
            choices: () => [
                { title: "Comprar agua y medialunas para todos (el que cierra la noche bien)", effect: "-$2.000, +15% Energia, +20 Dignidad (la gente de bien)", action: () => { if (STATE.money >= 2000) { STATE.money -= 2000; STATE.energy += 15; STATE.dignity += 20; STATE.alcohol = Math.max(0, STATE.alcohol - 10); showToast("Repartiste medialunas en la vereda. Sos el heroe del bajón."); } else { STATE.energy += 5; } } },
                { title: STATE.crushAtPrevia ? () => "Comprarle algo rico a " + STATE.crushName + " para el viaje" : "Comprar solo para vos, que ya gastaste suficiente", effect: STATE.crushAtPrevia ? "+20 Conexion (gesto de cierre), -$1.000" : "+10% Energia, -$1.000", action: () => { if (STATE.money >= 1000) { STATE.money -= 1000; if (STATE.crushAtPrevia) { STATE.crushProgress += 20; showToast(STATE.crushName + ": 'Sos lo mas.' El kiosco fue el mejor momento del cierre."); } else { STATE.energy += 10; } } } },
                { title: "Pasar de largo, llegar a casa y comer ahi", effect: "+5 Dignidad (disciplina del bajón)", action: () => { STATE.dignity += 5; checkGoal("bajon"); } }
            ]
        },
        {
            id: "bajon_crush_mensaje_final", turnMin: 28, turnMax: 30, used: false,
            condition: () => STATE.crushProgress > 50,
            zone: "EL BAJON - 07:00 HS", emoji: "💬",
            title: () => `${STATE.crushName} te manda un mensaje al amanecer`,
            desc: () => `Son las 7 de la mañana. Te llega un mensaje de ${STATE.crushName}: "Che, estuvo muy buena la noche. Gracias por todo." ¿Como cierras?`,
            choices: () => [
                { title: "Responder: 'La mejor noche. Hagamos otra pronto'", effect: "+30 Conexion (proposicion directa de rever), meta 'crush' casi cumplida", action: () => { STATE.crushProgress += 30; checkGoal("bajon"); showToast(STATE.crushName + " respondio en 30 segundos con un corazon. La noche termino perfecta."); } },
                { title: "Llamar directamente en vez de escribir", effect: "Azar: 80% contesta y hablan (+35 Conexion) / 20% no contesta (durmio)", action: () => { if (Math.random() < 0.8) { STATE.crushProgress += 35; checkGoal("bajon"); alert(STATE.crushName + " atendio el telefono. Hablaron 10 minutos. El sol salio para los dos."); } else { STATE.crushProgress += 10; showToast(STATE.crushName + " no atendio. Probablemente ya durmio. Le escribiste igual."); } } },
                { title: "Responder: 'Si, estuvo genial. Buenas noches' (casual)", effect: "+15 Conexion, seguro pero sin comprometerte", action: () => { STATE.crushProgress += 15; checkGoal("bajon"); } }
            ]
        },
        {
            id: "pronto_dj_musica_azar", turnMin: 13, turnMax: 25, used: false,
            zone: "EN PRONTO! - CABINA DJ", emoji: "🎰",
            title: "Ruleta de generos musicales en Pronto!",
            desc: () => `El boliche va rotando DJs. Cada uno trae su genero. A veces pega con tu estado de animo. A veces no. Esta vez es azar puro.`,
            choices: () => [
                { title: "Aceptar el genero que suena y adaptarte", effect: "Azar: cada genero tiene un efecto distinto en tus stats", action: () => { const g = ["reggaeton","cumbia","techno","rkt","pop"][Math.floor(Math.random() * 5)]; STATE.musicGenre = g; const fx = { reggaeton: () => { STATE.vibes += 15; STATE.crushProgress += 10; showToast("Reggaeton! DJ Marti Pieli en la cabina. +15 Onda +10 Conexion."); }, cumbia: () => { STATE.dignity += 10; STATE.vibes += 12; showToast("Cuarteto! DJ Mati Blanco. +10 Dignidad +12 Onda."); }, techno: () => { STATE.energy += 15; STATE.bladder += 10; showToast("Techno! DJ Juampa Malpiedi. +15 Energia +10 Vejiga."); }, rkt: () => { STATE.energy += 20; STATE.vibes += 10; STATE.dignity -= 5; showToast("RKT total! Pogo. +20 Energia +10 Onda -5 Dignidad."); }, pop: () => { STATE.crushProgress += 15; STATE.dignity += 10; showToast("Pop internacional! DJ Juan Aciti. +15 Conexion +10 Dignidad."); } }; if (fx[g]) fx[g](); } },
                { title: "Pedirle al DJ que cambie el genero a algo mas de onda", effect: "Cuesta un turno extra: azar 60% cambia a lo que queres / 40% te dice que no", action: () => { if (Math.random() < 0.6) { STATE.musicGenre = "reggaeton"; STATE.vibes += 20; showToast("El DJ cambio el set. La pista te lo agradecio."); } else { STATE.vibes -= 5; showToast("El DJ te ignoro con auriculares puestos."); } } },
                { title: "Adaptarte y usarlo como excusa para acercarte a la crush", effect: "+20 Conexion (cualquier genero puede ser una excusa)", action: () => { STATE.crushProgress += 20; showToast("'Che, este tema es raro pero igual copa.' Fue el inicio de la conversacion."); } }
            ]
        },
        {
            id: "remera_manchada", turnMin: 15, turnMax: 21, used: false,
            zone: "EN PRONTO! - 03:55 HS", emoji: "👕",
            title: "Te manchas la remera con un trago",
            desc: () => `Se te fue la mano con el Fernet y te manchaste la remera. La mancha es obvia y bastante grande.`,
            choices: () => [
                { title: "Usar la mancha como conversacion: 'Signo de buena noche'", effect: "+10 Onda (actitud epica), +5 Dignidad", action: () => { STATE.vibes += 10; STATE.dignity += 5; } },
                { title: "Ir al baño a limpiar la mancha con agua fria", effect: "-5 Onda (perdiste tiempo), +5 Estilo (quedo mejor)", action: () => { STATE.vibes -= 5; STATE.style += 5; } },
                { title: "Sacar la remera y quedar con la musculosa si la tenes abajo", effect: "Azar: 50% +15 Onda (quedaste bien) / 50% -10 Estilo (frio y raro)", action: () => { if (Math.random() < 0.5) { STATE.vibes += 15; STATE.style += 5; } else { STATE.style -= 10; STATE.dignity -= 5; } } }
            ]
        },
        {
            id: "patio_aire_fresco", turnMin: 16, turnMax: 22, used: false,
            zone: "PATIO DEL PRONTO - 04:05 HS", emoji: "🌿",
            title: "Salir al patio a tomar aire",
            desc: () => `El boliche esta lleno de humo. Salis al patio exterior de Pronto! a respirar. El ambiente afuera es mas tranquilo y se puede charlar.`,
            choices: () => [
                { title: STATE.crushAtPrevia ? () => "Invitar a " + STATE.crushName + " al patio para charlar" : "Salir solo y aprovechar para ordenar la cabeza", effect: STATE.crushAtPrevia ? "+25 Conexion (charla de patio sin musica, momento real)" : "+10 Energia, +5 Dignidad", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 25; STATE.energy += 10; showToast("El patio fue el momento mas real. Sin musica, sin ruido. Solo charla."); } else { STATE.energy += 10; STATE.dignity += 5; } } },
                { title: "Quedarse en el patio fumando o tomando agua", effect: "+15 Energia, -10% Alcohol (te recuperas)", action: () => { STATE.energy += 15; STATE.alcohol = Math.max(0, STATE.alcohol - 10); } },
                { title: "Conocer gente nueva en el patio", effect: "+15 Onda, posibilidad de contacto util", action: () => { STATE.vibes += 15; if (Math.random() < 0.3) { showToast("Conociste a alguien que conoce a la crush. Intercambio de info social."); STATE.crushProgress += 10; } } }
            ]
        },
        {
            id: "bano_filosofia_fila", turnMin: 16, turnMax: 22, used: false,
            zone: "BAÑOS DEL PRONTO - 04:10 HS", emoji: "💭",
            title: "Conversacion filosofica en la fila del bano",
            desc: () => `Hay 20 personas en la fila. Un tipo de 50 años con saco de cuadros empieza a hablar de la vida, el amor y por que los boliches siguen abiertos.`,
            choices: () => [
                { title: "Engancharte en la conversacion existencial", effect: "+15 Onda (experiencia humana), pero perdes 5 minutos de boliche", action: () => { STATE.vibes += 15; STATE.dignity += 10; showToast("El tipo te dijo algo que no vas a olvidar. Wisdom de la fila del bano de Pronto!."); } },
                { title: "Escuchar pero no meterte, observar", effect: "+10 Dignidad, +5 Onda", action: () => { STATE.dignity += 10; STATE.vibes += 5; } },
                { title: "Hacerte el que tiene auriculares y evitar la charla", effect: "+5 Energia (te ahorraste el drama)", action: () => { STATE.energy += 5; } }
            ]
        },
        {
            id: "pronto_instagram_pronto_story", turnMin: 14, turnMax: 20, used: false,
            zone: "EN PRONTO! - 03:35 HS", emoji: "📲",
            title: "Pronto te etiqueta en una story",
            desc: () => `La cuenta oficial de Pronto! subio una story de la noche y te etiqueto. ${STATE.crushName} probablemente ya lo vio.`,
            choices: () => [
                { title: "Repostear la story de Pronto! en tu cuenta", effect: "+20 Onda, +15 Conexion (la crush te vio en el Instagram de Pronto!)", action: () => { STATE.battery -= 5; STATE.vibes += 20; STATE.crushProgress += 15; showToast("La crush respondio tu repost: '¡Estas ahi! No te vi.'"); } },
                { title: "Ignorar la story, no queres que sepan donde estas", effect: "+10 Dignidad (privacidad)", action: () => { STATE.dignity += 10; } },
                { title: "Responderle al Instagram de Pronto! agradeciendoles", effect: "+10 Onda, el CM puede responderte (y ya estableciste contacto)", action: () => { STATE.vibes += 10; STATE.dignity += 5; showToast("El CM de Pronto! respondio con un corazon. Ya tienen tu contacto."); } }
            ]
        },
        {
            id: "bajon_uber_pool", turnMin: 27, turnMax: 29, used: false,
            zone: "EL BAJON - 06:45 HS", emoji: "🚕",
            title: "El Uber Pool del regreso",
            desc: () => `Pidieron Uber Pool para ahorrar. Van a subir 2 desconocidos mas al viaje. Pueden ser cualquier persona.`,
            choices: () => [
                { title: "Intentar quedarte dormido/a en el viaje", effect: "+15 Energia recuperada, pero podes perderte algo", action: () => { STATE.energy += 15; if (Math.random() < 0.2) { showToast("Te dormiste y te pasaste de parada. Tuviste que pedir otro Uber."); STATE.money -= 1500; } } },
                { title: "Charlar con los desconocidos del Uber Pool", effect: "Azar: pueden ser copados (+15 Onda) o una pesadilla (-10 Onda)", action: () => { if (Math.random() < 0.6) { STATE.vibes += 15; showToast("Los desconocidos resultaron copados. Intercambiaron Instagrams. Nueva gente en tu circulo."); } else { STATE.vibes -= 10; showToast("Eran insoportables. El viaje fue eterno."); } } },
                { title: STATE.crushAtPrevia ? () => "Aprovechar el viaje para hablar con " + STATE.crushName + " en voz baja" : "Poner audifonos y sobrevivir el viaje", effect: STATE.crushAtPrevia ? "+20 Conexion (cierre del viaje juntos)" : "+5 Dignidad", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 20; checkGoal("bajon"); showToast("Hablaron en voz baja en el asiento de atras. El Uber Pool fue el mejor final."); } else { STATE.dignity += 5; checkGoal("bajon"); } } }
            ]
        },
        {
            id: "bajon_promesas_grupales", turnMin: 27, turnMax: 30, used: false,
            zone: "EL BAJON - 06:50 HS", emoji: "🤝",
            title: "Las promesas del bajón de madrugada",
            desc: () => `En la vereda de Pronto!, con los ojos rojos, el grupo hace las promesas clasicas del bajón: 'La proxima no tomamos tanto', 'Nos juntamos a comer el domingo', 'Esto fue historico'.`,
            choices: () => [
                { title: "Sumar tu propia promesa: ir todas las semanas a Pronto!", effect: "+20 Onda, el grupo lo jura con la mano en el corazon", action: () => { STATE.vibes += 20; checkGoal("bajon"); showToast("El grupo juro por Pronto!. Rituales de madrugada."); } },
                { title: STATE.crushAtPrevia ? () => "Hacer la promesa de volver con " + STATE.crushName + " el proximo sabado" : "Prometerse algo concreto: el proximo sabado vuelven", effect: STATE.crushAtPrevia ? "+25 Conexion (ya tienen plan conjunto)" : "+15 Onda, el grupo sonrie", action: () => { if (STATE.crushAtPrevia) { STATE.crushProgress += 25; checkGoal("bajon"); showToast("Prometieron que el proximo sabado vuelven. Ya hay fecha."); } else { STATE.vibes += 15; checkGoal("bajon"); } } },
                { title: "Escuchar las promesas sin hacer ninguna (el sabio del grupo)", effect: "+15 Dignidad (realismo nocturno)", action: () => { STATE.dignity += 15; checkGoal("bajon"); } }
            ]
        }
,
        {
            id: "previa_barra_selector", turnMin: 1, turnMax: 1, used: false,
            zone: "PREVIA - 00:00 HS", emoji: "🏠",
            title: () => STATE.gender === "male" ? "Con que previa arrancas esta noche?" : "Con que barra salis esta noche?",
            desc: () => STATE.gender === "male"
                ? "Son las 12 de la noche. Tenes varias opciones de previa. Cada una tiene su casa, su escabio y su onda. Con quienes arrancas?"
                : "Son las 12 de la noche. Tenes varias opciones de barra. Cada una pone la casa, el trago y el ambiente. Con quienes salis?",
            choices: () => {
                const isMale = STATE.gender === "male";
                const crushChoice = {
                    title: () => isMale
                        ? `La previa de las amigas de ${STATE.crushName} (va a estar desde el arranque)`
                        : `La previa de los amigos de ${STATE.crushName} (el ya sabe que vas)`,
                    effect: () => `Casa de amigos/as de ${STATE.crushName} · Fernet + Cerveza · Crush presente · +25 Conexion -8 Dignidad`,
                    action: () => {
                        STATE.barra = "crush"; STATE.barraName = "La previa del crush";
                        STATE.crushAtPrevia = true; STATE.crushProgress += 25;
                        STATE.alcohol += 18; STATE.dignity -= 8; STATE.bladder += 10;
                        STATE.vaquita += 5000;
                        showToast(STATE.crushName + " ya sabe que vas. Entre todos pusieron $5.000 para la mesa VIP.");
                    }
                };
                const townPool = [
                    {
                        title: isMale ? "Los de Rosario (los chetos de la ciudad)" : "Las chicas de Rosario (llegaron con todo)",
                        effect: "Depa del centro · Gin + Champagne · Llegada impecable · +20 Dignidad +15 Estilo -$4.000",
                        action: () => { STATE.barra = "rosario"; STATE.barraName = "Los de Rosario"; STATE.dignity += 20; STATE.style += 15; STATE.money -= 4000; STATE.alcohol += 10; STATE.vaquita += 8000; showToast("Depa del centro de Rosario. Champagne de bienvenida. La barra puso $8.000 para la mesa VIP. Llegada de otro nivel."); }
                    },
                    {
                        title: isMale ? "La barra de Venado Tuerto (la ciudad grande)" : "Las de Venado Tuerto (energia pura)",
                        effect: "Casa de zona · Cerveza + Whisky · Ambiente cargado · +12 Energia +18% Alcohol +10 Onda",
                        action: () => { STATE.barra = "venado"; STATE.barraName = "La barra de Venado"; STATE.energy += 12; STATE.alcohol += 18; STATE.vibes += 10; STATE.bladder += 10; STATE.vaquita += 6000; showToast("Barra de Venado Tuerto. Ya arrancaron hace rato. Pusieron $6.000 para la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los pibes de Casilda (banda tranquila)" : "Las chicas de Casilda (copadas de siempre)",
                        effect: "Casa del barrio · Fernet + Vino · Relajado y conocido · +10 Dignidad +10 Energia +12% Alcohol",
                        action: () => { STATE.barra = "casilda"; STATE.barraName = "Los de Casilda"; STATE.dignity += 10; STATE.energy += 10; STATE.alcohol += 12; STATE.bladder += 8; STATE.vaquita += 5000; showToast("Previa en Casilda. Todo tranquilo, gente de confianza. Entre todos pusieron $5.000 para la mesa VIP."); }
                    },
                    {
                        title: isMale ? "La banda de Firmat (los de siempre)" : "La barra de Firmat (las de toda la vida)",
                        effect: "Quincho del barrio · Fernet compartido · Banda completa · +10 Energia +15% Alcohol +8 Onda",
                        action: () => { STATE.barra = "firmat"; STATE.barraName = "La banda de Firmat"; STATE.energy += 10; STATE.alcohol += 15; STATE.vibes += 8; STATE.bladder += 8; STATE.vaquita += 4500; showToast("Quincho de Firmat. Fernet de litro, musica y toda la banda. $4.500 a la vaquita del VIP."); }
                    },                    {
                        title: isMale ? "Los pibes de Villada (modo bestia)" : "Las de Villada (a full desde el arranque)",
                        effect: "Quincho campo · Cerveza sin parar · Nivel bestia · +15 Energia +25% Alcohol -12 Dignidad",
                        action: () => { STATE.barra = "villada"; STATE.barraName = "Los de Villada"; STATE.energy += 15; STATE.alcohol += 25; STATE.vibes += 18; STATE.dignity -= 12; STATE.bladder += 15; STATE.vaquita += 4000; showToast("Quincho de Villada. Cerveza en canon, musica a full. $4.000 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "La barra de Alcorta (los tranquilos)" : "Las chicas de Alcorta (vino y charla)",
                        effect: "Casa familiar · Vino + Fernet · Ambiente tranquilo · +12 Dignidad +8 Energia +10% Alcohol",
                        action: () => { STATE.barra = "alcorta"; STATE.barraName = "Los de Alcorta"; STATE.dignity += 12; STATE.energy += 8; STATE.alcohol += 10; STATE.vaquita += 4000; showToast("Previa en Alcorta. Vino, charla tranquila. Entre todos pusieron $4.000 para la vaquita."); }
                    },
                    {
                        title: isMale ? "Los de Corral de Bustos (cuarteteros)" : "Las de Corral de Bustos (festivas)",
                        effect: "Quincho festivo · Cerveza + Cuarteto · Alta energia · +18 Energia +20% Alcohol +15 Onda",
                        action: () => { STATE.barra = "corral"; STATE.barraName = "Los de Corral"; STATE.energy += 18; STATE.alcohol += 20; STATE.vibes += 15; STATE.bladder += 12; STATE.vaquita += 4500; showToast("Quincho de Corral de Bustos. Cuarteto, cerveza y gente que sabe festejar. $4.500 para el VIP."); }
                    },
                    {
                        title: isMale ? "La banda de Chabas (pibes del campo)" : "Las chicas de Chabas (a full)",
                        effect: "Patio con asado · Fernet + Cerveza · Campo puro · +14 Energia +20% Alcohol -8 Dignidad",
                        action: () => { STATE.barra = "chabas"; STATE.barraName = "Los de Chabas"; STATE.energy += 14; STATE.alcohol += 20; STATE.vibes += 12; STATE.dignity -= 8; STATE.bladder += 12; STATE.vaquita += 4000; showToast("Patio de Chabas. Asado, fernet y cerveza. $4.000 al fondo de la mesa VIP."); }
                    },
                    {
                        title: isMale ? "Los de Bombal (todos se conocen)" : "Las de Bombal (la barra unida)",
                        effect: "Casa de siempre · Fernet + Sidra · Muy unidos · +10 Energia +15% Alcohol +10 Onda",
                        action: () => { STATE.barra = "bombal"; STATE.barraName = "Los de Bombal"; STATE.energy += 10; STATE.alcohol += 15; STATE.vibes += 10; STATE.bladder += 8; STATE.vaquita += 4000; showToast("Previa en Bombal. Todos se conocen de siempre. $4.000 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "La barra de Acebal (los copados)" : "Las chicas de Acebal (copa de siempre)",
                        effect: "Patio barrio · Fernet + Pizza · Relajado · +10 Energia +12% Alcohol +8 Onda",
                        action: () => { STATE.barra = "acebal"; STATE.barraName = "Los de Acebal"; STATE.energy += 10; STATE.alcohol += 12; STATE.vibes += 8; STATE.bladder += 8; STATE.vaquita += 4000; showToast("Previa en Acebal. Pizza, fernet y la barra de siempre. $4.000 para la mesa VIP."); }
                    },                    {
                        title: isMale ? "Los pibes de Bigand" : "Las chicas de Bigand",
                        effect: "Casa conocida · Fernet + Cerveza · Ambiente de pueblo · +10 Energia +15% Alcohol",
                        action: () => { STATE.barra = "bigand"; STATE.barraName = "Los de Bigand"; STATE.energy += 10; STATE.alcohol += 15; STATE.bladder += 8; STATE.vaquita += 3500; showToast("Previa en Bigand. La barra del pueblo completa. $3.500 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "La banda de Arequito (tranquilos pero van con todo)" : "Las chicas de Arequito",
                        effect: "Casa tranquila · Vino + Fernet · Ambiente copado · +10 Dignidad +8 Energia +10% Alcohol",
                        action: () => { STATE.barra = "arequito"; STATE.barraName = "Los de Arequito"; STATE.dignity += 10; STATE.energy += 8; STATE.alcohol += 10; STATE.vaquita += 4000; showToast("Previa tranquila en Arequito. Llegan bien parados. $4.000 para la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los de Sanford (barra fiel)" : "Las de Sanford (las de siempre)",
                        effect: "Patio de barrio · Fernet · Barra unida · +8 Energia +12% Alcohol +10 Onda",
                        action: () => { STATE.barra = "sanford"; STATE.barraName = "Los de Sanford"; STATE.energy += 8; STATE.alcohol += 12; STATE.vibes += 10; STATE.bladder += 8; STATE.vaquita += 3500; showToast("Barra de Sanford lista para la noche. $3.500 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los pibes de Pujato" : "Las chicas de Pujato",
                        effect: "Casa familiar · Sidra + Fernet · Tranquilo · +8 Energia +10% Alcohol +8 Dignidad",
                        action: () => { STATE.barra = "pujato"; STATE.barraName = "Los de Pujato"; STATE.energy += 8; STATE.alcohol += 10; STATE.dignity += 8; STATE.bladder += 6; STATE.vaquita += 3500; showToast("Previa en Pujato. Sidra y fernet. $3.500 para la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "La barra de Fuentes (alegres por naturaleza)" : "Las de Fuentes (siempre de buen humor)",
                        effect: "Patio · Cerveza + Fernet · Energia alta · +12 Energia +15% Alcohol +10 Onda",
                        action: () => { STATE.barra = "fuentes"; STATE.barraName = "Los de Fuentes"; STATE.energy += 12; STATE.alcohol += 15; STATE.vibes += 10; STATE.bladder += 8; STATE.vaquita += 4000; showToast("Barra de Fuentes. La alegria del pueblo se siente. $4.000 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los pibes de Hughes (barra de fierro)" : "Las chicas de Hughes (barra unida)",
                        effect: "Quincho · Cerveza · Muy unidos · +15 Energia +20% Alcohol +12 Onda",
                        action: () => { STATE.barra = "hughes"; STATE.barraName = "Los de Hughes"; STATE.energy += 15; STATE.alcohol += 20; STATE.vibes += 12; STATE.dignity -= 5; STATE.bladder += 10; STATE.vaquita += 4500; showToast("Barra de Hughes. Cerveza y union de pueblo. $4.500 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los de Labordeboy (todos se conocen)" : "Las de Labordeboy (barra chica muy unida)",
                        effect: "Casa de siempre · Fernet + Sidra · Conocidos de toda la vida · +10 Energia +10% Alcohol +8 Dignidad",
                        action: () => { STATE.barra = "labordeboy"; STATE.barraName = "Los de Labordeboy"; STATE.energy += 10; STATE.alcohol += 10; STATE.dignity += 8; STATE.bladder += 6; STATE.vaquita += 3500; showToast("Previa en Labordeboy. Barra chica pero de confianza total. $3.500 para la vaquita."); }
                    },
                    {
                        title: isMale ? "La barra de Villa Canias (copados)" : "Las chicas de Villa Canias",
                        effect: "Casa del barrio · Fernet + Cerveza · Onda positiva · +10 Energia +14% Alcohol +10 Onda",
                        action: () => { STATE.barra = "villacanias"; STATE.barraName = "Los de Villa Cañas"; STATE.energy += 10; STATE.alcohol += 14; STATE.vibes += 10; STATE.bladder += 8; STATE.vaquita += 4000; showToast("Previa en Villa Cañas. Buena onda, fernet. $4.000 a la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "Los de Melincue (relajados de la laguna)" : "Las de Melincue (tranquilas y copadas)",
                        effect: "Patio · Cerveza + Fernet · Ambiente relajado · +10 Energia +12% Alcohol +5 Onda +8 Dignidad",
                        action: () => { STATE.barra = "melincue"; STATE.barraName = "Los de Melincue"; STATE.energy += 10; STATE.alcohol += 12; STATE.vibes += 5; STATE.dignity += 8; STATE.bladder += 8; STATE.vaquita += 3500; showToast("Barra de Melincue. Llegaron relajados. $3.500 para la vaquita del VIP."); }
                    },
                    {
                        title: isMale ? "La banda de Santa Teresa (tranquilos pero van)" : "Las chicas de Santa Teresa (copadas)",
                        effect: "Casa tranquila · Vino + Fernet · Ambiente tranquilo · +8 Dignidad +10 Energia +10% Alcohol",
                        action: () => { STATE.barra = "santateresa"; STATE.barraName = "Los de Santa Teresa"; STATE.dignity += 8; STATE.energy += 10; STATE.alcohol += 10; STATE.vaquita += 3500; showToast("Previa tranquila en Santa Teresa. $3.500 para la vaquita del VIP."); }
                    }
                ];
                for (let i = townPool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [townPool[i], townPool[j]] = [townPool[j], townPool[i]];
                }
                return [crushChoice, ...townPool.slice(0, 4)];
            }
        },
        // ── FILLER EVENTS (sin condiciones, turno amplio, rellenan el pool) ──
        {
            id: "filler_selfie_nocturna", turnMin: 8, turnMax: 26, used: false,
            zone: "EN PRONTO! - MADRUGADA", emoji: "🤳",
            title: "La selfie de la noche",
            desc: () => `Alguien del grupo propone una foto grupal antes de que la noche termine. El celular esta a full, el momento es ahora.`,
            choices: () => [
                { title: "Selfie grupal con toda la cara, subirla ahora", effect: "-8% Bateria, +15 Onda, posible interaccion del crush", action: () => { STATE.battery -= 8; STATE.vibes += 15; if (Math.random() < 0.45) { STATE.crushProgress += 12; showToast(STATE.crushName + " le dio like a la foto en segundos."); } else { showToast("47 likes en 10 minutos. La foto salio bien."); } } },
                { title: "Sacar vos la foto (sos el fotografo del grupo)", effect: "+10 Dignidad, te queda la mejor foto del grupo", action: () => { STATE.dignity += 10; STATE.battery -= 3; showToast("Sacaste la mejor foto del grupo. Todos te la pidieron despues."); } },
                { title: "Guardar bateria, no sacar nada", effect: "+12% Bateria conservada, sin fotos", action: () => { STATE.battery += 12; } }
            ]
        },
        {
            id: "filler_sed_repentina", turnMin: 10, turnMax: 25, used: false,
            zone: "EN PRONTO! - MADRUGADA", emoji: "💧",
            title: "La sed de madrugada",
            desc: () => `De repente te cae el peso de la noche: seco, con la garganta seca y el alcohol pegando. Necesitas hidratarte.`,
            choices: () => [
                { title: "Pedir agua en la barra (gratis)", effect: "-15% Alcohol, +8% Energia, +8 Dignidad", action: () => { STATE.alcohol = Math.max(0, STATE.alcohol - 15); STATE.energy += 8; STATE.dignity += 8; showToast("Un vaso de agua fria. Todo cambia."); } },
                { title: "Comprar una gaseosa", effect: "-$800, -10% Alcohol, +10% Energia, -10% Vejiga", req: "Requiere $800", action: () => { if (STATE.money >= 800) { STATE.money -= 800; STATE.alcohol = Math.max(0, STATE.alcohol - 10); STATE.energy += 10; STATE.bladder -= 10; } else { STATE.alcohol = Math.max(0, STATE.alcohol - 5); showToast("No tenes plata, te dieron agua igual."); } } },
                { title: "Ignorarlo y seguir bailando", effect: "+5 Onda (aguante), +8% Alcohol (sigue pegando)", action: () => { STATE.vibes += 5; STATE.alcohol += 8; showToast("Seguiste de largo. El cuerpo acepto las condiciones."); } }
            ]
        },
        {
            id: "filler_conocido_boliche", turnMin: 12, turnMax: 24, used: false,
            zone: "EN PRONTO! - MADRUGADA", emoji: "👋",
            title: "Te cruzas a alguien conocido",
            desc: () => `En el medio de la pista o en la barra, ves una cara conocida: alguien del colegio, del trabajo o del barrio. No es la crush pero tampoco es nadie.`,
            choices: () => [
                { title: "Saludarlo/a con toda la buena onda", effect: "+12 Onda, puede conectar al grupo con gente nueva", action: () => { STATE.vibes += 12; if (Math.random() < 0.4) { STATE.crushProgress += 8; showToast("El conocido te presento a alguien que conoce a " + STATE.crushName + "."); } else { showToast("Buena charla rapida. Prometieron juntarse que nunca pasa."); } } },
                { title: "Saludar rapido y seguir de largo", effect: "+5 Dignidad (no te perdiste en la charla)", action: () => { STATE.dignity += 5; showToast("Saludo corto. La noche sigue."); } },
                { title: "Hacer que no lo/la viste", effect: "+8 Energia (te ahorraste la charla)", action: () => { STATE.energy += 8; if (Math.random() < 0.3) { STATE.dignity -= 10; showToast("Te vio igual cuando ya pasaste de largo. Incomodo."); } } }
            ]
        },
        {
            id: "filler_momento_patio", turnMin: 14, turnMax: 24, used: false,
            zone: "PATIO - MADRUGADA", emoji: "🌙",
            title: "Salir al patio a tomar aire",
            desc: () => `La musica adentro esta a tope. Salis al patio por un momento. El aire fresco de la madrugada te pega en la cara. El grupo se dispersa un poco.`,
            choices: () => [
                { title: () => `Buscar a ${STATE.crushName} en el patio aprovechando el momento`, effect: "Azar: 55% chance de encontrarla (+20 Conexion en ambiente tranquilo)", action: () => { if (Math.random() < 0.55) { STATE.crushProgress += 20; STATE.dignity += 5; showToast("El patio fue el momento. Mas tranquilos, mas reales."); } else { STATE.energy += 10; showToast("No estaba en el patio. Pero el aire fresco valió la pena."); } } },
                { title: "Quedarte solo/a un momento, ordenar los pensamientos", effect: "+15 Energia, +10 Dignidad, bajás el alcohol un poco", action: () => { STATE.energy += 15; STATE.dignity += 10; STATE.alcohol = Math.max(0, STATE.alcohol - 8); showToast("Cinco minutos de aire. Volviste siendo otro/a."); } },
                { title: "Llamar a alguien de afuera del boliche para contar la noche", effect: "-12% Bateria, +5 Onda, pero te perdes algo adentro", action: () => { STATE.battery -= 12; STATE.vibes += 5; showToast("Llamaste para contar la noche. La otra persona no entendia nada."); } }
            ]
        },
        {
            id: "filler_chisme_del_grupo", turnMin: 13, turnMax: 23, used: false,
            zone: "EN PRONTO! - MADRUGADA", emoji: "🗣️",
            title: "Chisme en el grupo",
            desc: () => `${STATE.amigo1} te agarra del brazo con cara de que tiene info urgente. Hay un chisme fresco que involucra a alguien del grupo y a alguien de Pronto!.`,
            choices: () => [
                { title: "Escuchar el chisme con atencion y participar", effect: "+15 Onda (sos parte del nucleo del grupo)", action: () => { STATE.vibes += 15; STATE.battery -= 5; showToast(STATE.amigo1 + " te conto todo. Sos el depositario de los secretos del grupo."); } },
                { title: "Pasar el chisme a los demas del grupo", effect: "+10 Onda, -10 Dignidad (quilombero/a)", action: () => { STATE.vibes += 10; STATE.dignity -= 10; showToast("El chisme corrio rapido. Todos se enteraron en 3 minutos."); } },
                { title: "No querer saber nada, mantener distancia del drama", effect: "+15 Dignidad, +5 Energia", action: () => { STATE.dignity += 15; STATE.energy += 5; showToast("Sano. Los chismes de boliche no terminan bien."); } }
            ]
        },
        {
            id: "filler_carga_celular", turnMin: 11, turnMax: 25, used: false,
            zone: "EN PRONTO! - MADRUGADA", emoji: "🔋",
            title: "El celular se esta muriendo",
            desc: () => `Baja el brillo de la pantalla, la bateria llego al ${STATE.battery}%. Alguien tiene un cable cargador en el bar, pero hay que esperar.`,
            choices: () => [
                { title: "Enchufar el celular y esperar 15 minutos en la barra", effect: "+25% Bateria, -15 Onda (te quedaste quieto)", action: () => { STATE.battery += 25; STATE.vibes -= 15; showToast("El celular cargo. Sacrificaste 15 minutos de pista."); } },
                { title: "Usarlo para lo mas importante primero (mandar mensaje al crush)", effect: "-10% Bateria, +15 Conexion", action: () => { STATE.battery -= 10; STATE.crushProgress += 15; showToast("Usaste los ultimos jugos del cel para escribirle. Respondio rapido."); } },
                { title: "Modo avion y a bailar", effect: "+15% Bateria conservada, sin mensajes ni stories", action: () => { STATE.battery += 15; STATE.vibes += 8; showToast("Modo avion activado. Presente en la pista, ausente en el mundo."); } }
            ]
        }
    ];

    function getCurrentEvent() {
        const unused = e => !e.used && (!e.condition || e.condition());
        // Primary: exact turn range
        let pool = EVENT_DECK.filter(e => STATE.turn >= e.turnMin && STATE.turn <= e.turnMax && unused(e));
        // Fallback 1: within ±5 turns of current turn
        if (pool.length === 0) {
            pool = EVENT_DECK.filter(e => Math.abs(e.turnMin - STATE.turn) <= 5 && unused(e));
        }
        // Fallback 2: any unused event, prefer those without conditions
        if (pool.length === 0) {
            pool = EVENT_DECK.filter(e => unused(e) && !e.condition);
        }
        // Fallback 3: any unused
        if (pool.length === 0) {
            pool = EVENT_DECK.filter(e => !e.used);
        }
        // Last resort: reset all used flags and restart
        if (pool.length === 0) {
            EVENT_DECK.forEach(e => { if (e.id !== "previa_barra_selector") e.used = false; });
            pool = EVENT_DECK.filter(e => STATE.turn >= e.turnMin && STATE.turn <= e.turnMax && unused(e));
            if (pool.length === 0) pool = EVENT_DECK.filter(unused);
        }
        const evt = pool[Math.floor(Math.random() * pool.length)];
        evt.used = true;
        return evt;
    }
    function renderEventCard() {
        const evt = getCurrentEvent();
        const zoneText = typeof evt.zone === "function" ? evt.zone() : evt.zone;

        document.getElementById("card-zone").textContent = zoneText.toUpperCase().includes("PRONTO") ? zoneText : `${zoneText} · PRONTO!`;
        document.getElementById("card-turn").textContent = `${STATE.timeString} · T${STATE.turn}/${STATE.maxTurns}`;
        document.getElementById("card-emoji").textContent = typeof evt.emoji === "function" ? evt.emoji() : evt.emoji;
        document.getElementById("card-title").textContent = typeof evt.title === "function" ? evt.title() : evt.title;
        document.getElementById("card-desc").textContent = typeof evt.desc === "function" ? evt.desc() : evt.desc();

        const choicesContainer = document.getElementById("card-choices");
        choicesContainer.innerHTML = "";

        const choicesList = evt.choices();

        choicesList.forEach((c) => {
            const btn = document.createElement("button");
            btn.className = "choice-btn";
            
            const titleSpan = document.createElement("span");
            titleSpan.className = "choice-btn-title";
            titleSpan.textContent = typeof c.title === "function" ? c.title() : c.title;

            const effectSpan = document.createElement("span");
            effectSpan.className = "choice-btn-effect";
            effectSpan.textContent = typeof c.effect === "function" ? c.effect() : c.effect;

            btn.appendChild(titleSpan);
            btn.appendChild(effectSpan);

            if (c.req) {
                const reqSpan = document.createElement("span");
                reqSpan.className = "choice-btn-req";
                reqSpan.textContent = c.req;
                btn.appendChild(reqSpan);
            }

            btn.addEventListener("click", () => {
                if (STATE.gameEnded || btn.disabled) return;
                btn.disabled = true;
                sfx.playClick();
                const shouldAdvance = c.action() !== false;
                if (!shouldAdvance) {
                    btn.disabled = false;
                    return;
                }
                advanceTurn();
            });

            choicesContainer.appendChild(btn);
        });
    }

    // --------------------------------------------------------------------------
    // 7. TURN ADVANCEMENT & INTERCONNECTED LOOP
    // --------------------------------------------------------------------------
    function advanceTurn() {
        if (STATE.gameEnded) return;

        STATE.alcohol = Math.max(0, STATE.alcohol - 8);
        STATE.battery = Math.max(0, STATE.battery - 4);
        STATE.energy = Math.max(0, STATE.energy - 5);

        if (STATE.gender === "female") {
            STATE.feetFatigue = Math.min(100, STATE.feetFatigue + 10);
            if (STATE.feetFatigue >= 90) {
                STATE.dignity = Math.max(0, STATE.dignity - 10);
            }
        }

        STATE.turn++;

        if (STATE.energy <= 0) {
            triggerEndGame(false, "⚡ Te colapsaste de cansancio en la pista.");
            return;
        }

        if (STATE.alcohol >= 100) {
            triggerEndGame(false, "🚨 El patovica te vio descontrolado y te sacó del boliche a patadas.");
            return;
        }

        if (STATE.dignity <= 0) {
            triggerEndGame(false, "✨ Hiciste un papelón desastroso y perdiste toda tu dignidad.");
            return;
        }

        if (STATE.turn > STATE.maxTurns) {
            triggerEndGame(true, "🌅 ¡Llegó el amanecer a las 07:30 AM! Noche completada con éxito.");
            return;
        }

        updateUI();
        renderEventCard();
    }

    // --------------------------------------------------------------------------
    // 8. ENDGAME & VOUCHER REWARD DISPLAY
    // --------------------------------------------------------------------------
    function triggerEndGame(isVictory, reasonText) {
        if (STATE.gameEnded) return;
        STATE.gameEnded = true;

        updateUI();

        const modal = document.getElementById("modal-endgame");
        const titleEl = document.getElementById("endgame-title");
        const subtitleEl = document.getElementById("endgame-subtitle");
        const iconEl = document.getElementById("endgame-header-icon");
        const voucherBox = document.getElementById("voucher-reward-box");

        document.getElementById("story-player-name").textContent = STATE.playerName;
        document.getElementById("story-avatar").textContent = STATE.gender === "male" ? "🕺" : "💃";
        document.getElementById("story-stat-energy").textContent = STATE.energy + "%";
        document.getElementById("story-stat-dignity").textContent = STATE.dignity + "%";
        document.getElementById("story-stat-crush").textContent = STATE.crushProgress + "%";
        
        const completedCount = STATE.goals.filter(g => g.completed).length;
        document.getElementById("story-stat-goals").textContent = `${completedCount}/${STATE.goals.length}`;
        STATE.lastScore = calculateFinalScore();
        document.getElementById("story-score").textContent = STATE.lastScore.toString().padStart(4, "0");

        // Track attempts for telemetry; prize odds stay fixed at 10 winners per 2,000 players.
        const attempts = parseInt(localStorage.getItem("prontoAttempts") || "0");
        localStorage.setItem("prontoAttempts", (attempts + 1).toString());
        const winProb = PRIZE_WIN_PROBABILITY;

        if (isVictory && completedCount >= 3) {
            sfx.playVictory();
            iconEl.textContent = "🏆";
            titleEl.textContent = "¡NOCHE COMPLETADA!";
            subtitleEl.textContent = reasonText;

            let rank = "👑 Leyenda de Pronto!";
            if (completedCount <= 3) rank = "🎖️ Sobreviviente Nocturno";
            else if (completedCount <= 5) rank = "🔥 Rey/Reina de la Pista";

            document.getElementById("story-rank").textContent = rank;
            document.getElementById("story-headline").textContent =
                `"Sobrevivio la noche en Pronto!, metio ${STATE.lastScore} puntos arcade, logro un ${STATE.crushProgress}% de conexion con ${STATE.crushName} y volvio a salvo!"`;

            const wonPrize = Math.random() < winProb;
            const noPrizeBox = document.getElementById("no-prize-box");

            if (wonPrize) {
                if (noPrizeBox) noPrizeBox.classList.add("hidden");
                const voucherRes = issueVoucherIfEligible();
                voucherBox.classList.remove("hidden");
                document.getElementById("voucher-code-display").textContent = voucherRes.code;

                if (voucherRes.qualified) {
                    document.getElementById("voucher-quota-text").textContent =
                        `Cupo reclamado: #${voucherRes.count} / ${voucherRes.max} tragos entregados hoy. Completa tus datos para activarlo!`;
                } else {
                    document.getElementById("voucher-quota-text").textContent =
                        `Cupo diario completo (${voucherRes.max}/${voucherRes.max}). Igual registrate para guardar tu codigo!`;
                }

                onGameWin(voucherRes.code);
                if (CURRENT_USER) {
                    const wf = document.getElementById("winner-data-form");
                    if (wf) {
                        const fill = (id, val) => { const el = document.getElementById(id); if (el && !el.value) el.value = val; };
                        fill("winner-name", CURRENT_USER.name);
                        fill("winner-phone", CURRENT_USER.phone);
                        fill("winner-email", CURRENT_USER.email);
                        fill("winner-dni", CURRENT_USER.dni);
                    }
                }
            } else {
                voucherBox.classList.add("hidden");
                if (noPrizeBox) {
                    noPrizeBox.classList.remove("hidden");
                    const msg = noPrizeBox.querySelector(".no-prize-msg");
                    const sub = noPrizeBox.querySelector(".no-prize-sub");
                    if (msg) msg.textContent = "Completaste la noche pero el trago no salio esta vez.";
                    if (sub) sub.textContent = `Solo ganan ${PRIZE_WINNERS} de cada ${PRIZE_PLAYER_POOL} jugadores. Intento #${attempts + 1} en Pronto Arcade: seguila peleando!`;
                }
                onGameEnd();
            }
        } else if (isVictory) {
            sfx.playVictory();
            iconEl.textContent = "🌙";
            titleEl.textContent = "SOBREVIVISTE LA NOCHE";
            subtitleEl.textContent = "Llegaste hasta el amanecer, pero no fue suficiente para ganarte el trago.";
            document.getElementById("story-rank").textContent = "😴 Sobreviviente";
            document.getElementById("story-headline").textContent =
                `"${STATE.playerName} completo la noche en Pronto! con ${STATE.lastScore} puntos, pero le falto mas para ganarse el premio."`;
            voucherBox.classList.add("hidden");
            const noPrizeBox = document.getElementById("no-prize-box");
            if (noPrizeBox) {
                noPrizeBox.classList.remove("hidden");
                const msg = noPrizeBox.querySelector(".no-prize-msg");
                const sub = noPrizeBox.querySelector(".no-prize-sub");
                if (msg) msg.textContent = "Llegaste hasta las 7:30 AM pero necesitas al menos 3 objetivos para poder ganar el trago.";
                if (sub) sub.textContent = `Intento #${attempts + 1}. La chance del premio es fija: ${PRIZE_WINNERS} de cada ${PRIZE_PLAYER_POOL}.`;
            }
            onGameEnd();
        } else {
            sfx.playAlert();
            iconEl.textContent = "❌";
            titleEl.textContent = "GAME OVER";
            subtitleEl.textContent = reasonText;
            document.getElementById("story-rank").textContent = "💀 Derrota Nocturna";
            document.getElementById("story-headline").textContent = `"La noche en Pronto fue demasiado descontrolada, pero dejo ${STATE.lastScore} puntos para la revancha arcade..."`;
            voucherBox.classList.add("hidden");
            onGameEnd();
        }

        modal.classList.remove("hidden");
    }

    // --------------------------------------------------------------------------
    // 9. INITIALIZATION & TELEMETRY LISTENERS
    // --------------------------------------------------------------------------
    function initEvents() {
        document.getElementById("btn-sound").addEventListener("click", () => {
            sfx.init();
            sfx.enabled = !sfx.enabled;
            document.getElementById("btn-sound").textContent = sfx.enabled ? "🔊" : "🔇";
        });

        document.getElementById("btn-goals-toggle").addEventListener("click", () => {
            sfx.playClick();
            renderGoalsList();
            document.getElementById("modal-goals").classList.remove("hidden");
        });

        document.getElementById("btn-close-goals").addEventListener("click", () => {
            sfx.playClick();
            document.getElementById("modal-goals").classList.add("hidden");
        });

        document.getElementById("btn-copy-code").addEventListener("click", () => {
            sfx.playClick();
            const code = document.getElementById("voucher-code-display").textContent;
            navigator.clipboard.writeText(code).then(() => {
                alert(`📋 ¡Código ${code} copiado al portapapeles! Presentalo en la barra de Pronto.`);
            }).catch(() => {
                alert(`🎟️ Tu código de consumición es: ${code}`);
            });
        });

        document.getElementById("btn-share-score").addEventListener("click", () => {
            sfx.playClick();
            shareScoreToInstagram();
        });

        // WINNER FORM SUBMISSION TELEMETRY
        document.getElementById("winner-data-form").addEventListener("submit", (e) => {
            e.preventDefault();
            sfx.playCashRegister();

            const winnerPayload = {
                id: "WIN-" + Date.now(),
                timestamp: new Date().toLocaleString(),
                code: document.getElementById("voucher-code-display").textContent,
                playerName: document.getElementById("winner-name").value,
                phone: document.getElementById("winner-phone").value,
                email: document.getElementById("winner-email").value,
                dni: document.getElementById("winner-dni").value,
                gender: STATE.gender,
                crushName: STATE.crushName,
                crushProgress: STATE.crushProgress + "%",
                dignity: STATE.dignity + "%",
                vibes: STATE.vibes,
                goalsCompleted: STATE.goals.filter(g => g.completed).length + "/6"
            };

            saveWinnerToDatabase(winnerPayload);

            document.getElementById("btn-submit-winner").style.display = "none";
            document.getElementById("winner-sent-msg").classList.remove("hidden");
            alert(`✅ ¡Registro exitoso, ${winnerPayload.playerName}! Todos los datos del premio fueron enviados al organizador.`);
        });

        const genderBtns = document.querySelectorAll(".btn-gender");
        genderBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                sfx.playClick();
                genderBtns.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                STATE.gender = btn.dataset.gender;
                renderArchetypes();
            });
        });

        const outfitBtns = document.querySelectorAll(".btn-outfit");
        outfitBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                sfx.playClick();
                outfitBtns.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                STATE.outfit = btn.dataset.outfit;
            });
        });

        document.getElementById("btn-vaquita-add").addEventListener("click", () => {
            sfx.playCashRegister();
            if (STATE.money >= 5000) {
                STATE.money -= 5000;
                STATE.vaquita += 5000;
                updateUI();
                alert("💵 Aportaste $5.000 a la Vaquita de la Mesa VIP.");
            } else {
                alert("❌ No tenés suficiente dinero en la billetera.");
            }
        });

        const shopBtns = document.querySelectorAll(".shop-btn");
        shopBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                const item = btn.dataset.item;
                buyShopItem(item);
            });
        });

        // DJ Toggle: cycles through all 4 DJs
        const ALL_DJS = [
            {
                id: "marti",
                name: "DJ Marti Pieli 🌀",
                sets: ["reggaeton"],
                banner: () => `EN LA CABINA: DJ Marti Pieli 🌀 — Reggaeton & Trap Latino`
            },
            {
                id: "aciti",
                name: "DJ Juan Aciti 🎵",
                sets: ["pop"],
                banner: () => `EN LA CABINA: DJ Juan Aciti 🎵 — Pop Internacional & Hits del Momento`
            },
            {
                id: "mati",
                name: "DJ Mati Blanco 🔥",
                sets: ["cuarteto"],
                banner: () => `EN LA CABINA: DJ Mati Blanco 🔥 — Cuarteto Cordobes & Fiesta Total`
            },
            {
                id: "juampa",
                name: "DJ Juampa Malpiedi ⚡",
                sets: ["cumbia"],
                banner: () => `EN LA CABINA: DJ Juampa Malpiedi ⚡ — Cumbia & RKT Bravo`
            }
        ];
        let currentDJIndex = 0;

        const genreEffectMap = {
            reggaeton: "Reggaeton (+💘 Conexión & +😎 Onda) — DJ Marti Pieli",
            pop: "Pop (+💘 Conexión & +✨ Dignidad) — DJ Juan Aciti",
            cuarteto: "Cuarteto (+✨ Dignidad & +😎 Onda) — DJ Mati Blanco",
            cumbia: "Cumbia (+✨ Dignidad & +😎 Onda) — DJ Juampa Malpiedi"
        };

        function setActiveDJTag(djId) {
            document.querySelectorAll(".dj-card").forEach(t => t.classList.remove("active"));
            const tag = document.querySelector(`.dj-card[data-dj="${djId}"]`);
            if (tag) tag.classList.add("active");
        }

        document.getElementById("btn-dj-change").addEventListener("click", () => {
            sfx.playClick();
            currentDJIndex = (currentDJIndex + 1) % ALL_DJS.length;
            const dj = ALL_DJS[currentDJIndex];
            STATE.musicGenre = dj.sets[Math.floor(Math.random() * dj.sets.length)];

            document.getElementById("music-vibe-text").textContent = dj.banner(STATE.musicGenre);
            const nextDJ = ALL_DJS[(currentDJIndex + 1) % ALL_DJS.length];
            document.getElementById("btn-dj-change").textContent = `🔀 ${nextDJ.name}`;

            setActiveDJTag(dj.id);

            // Stat boosts por género — el crush NO se llena cambiando DJs
            const boosts = {
                reggaeton: () => { STATE.vibes = Math.min(100, STATE.vibes + 10); STATE.crushProgress = Math.min(100, STATE.crushProgress + 5); },
                pop:       () => { STATE.crushProgress = Math.min(100, STATE.crushProgress + 8); STATE.dignity = Math.min(100, STATE.dignity + 8); },
                cuarteto:  () => { STATE.dignity = Math.min(100, STATE.dignity + 10); STATE.vibes = Math.min(100, STATE.vibes + 10); STATE.energy = Math.min(100, STATE.energy + 5); },
                cumbia:    () => { STATE.dignity = Math.min(100, STATE.dignity + 8); STATE.vibes = Math.min(100, STATE.vibes + 12); STATE.energy = Math.min(100, STATE.energy + 5); }
            };
            if (boosts[STATE.musicGenre]) boosts[STATE.musicGenre]();
            showToast(`🎧 ${dj.name} toma la cabina! | ${genreEffectMap[STATE.musicGenre]}`);
            // Cambiar DJ consume un turno (pasa el tiempo)
            if (STATE.gameStarted) {
                advanceTurn();
            } else {
                updateUI();
            }
        });

        // Init lineup bar — Marti Pieli arranca en reggaeton
        setActiveDJTag("marti");
        document.getElementById("btn-dj-change").textContent = `🔀 ${ALL_DJS[1].name}`;
        document.getElementById("music-vibe-text").textContent = ALL_DJS[0].banner();

        document.getElementById("btn-start-game").addEventListener("click", () => {
            sfx.init();
            sfx.playClick();
            
            STATE.playerName = document.getElementById("input-player-name").value || "Nico";
            STATE.crushName = document.getElementById("input-crush-name").value || "Valentina";
            const f1 = document.getElementById("input-friend1"); const f2 = document.getElementById("input-friend2");
            STATE.amigo1 = (f1 && f1.value.trim()) || (STATE.gender === "male" ? "Maxi" : "Vale");
            STATE.amigo2 = (f2 && f2.value.trim()) || (STATE.gender === "male" ? "Rulo" : "Caro");

            const activeArchBtn = document.querySelector(".btn-archetype.active");
            if (activeArchBtn) STATE.archetype = activeArchBtn.dataset.arch;

            if (STATE.gender === "male") {
                STATE.money = 15000;
                STATE.dignity = 70;
                if (STATE.archetype === "garpa_rondas") STATE.money += 10000;
                if (STATE.archetype === "rey_pogo") STATE.energy += 20;
                if (STATE.archetype === "chamuyero") STATE.vibes += 25;
            } else {
                STATE.money = 10000;
                STATE.dignity = 90;
                if (STATE.archetype === "reina_pista") { STATE.vibes += 25; STATE.aura += 15; }
                if (STATE.archetype === "infiltrada_vip") STATE.isVipUnlocked = true;
                if (STATE.archetype === "conductora") STATE.energy += 30;
            }

            if (STATE.outfit === "cheto") {
                STATE.money -= 5000;
                STATE.style = 85;
            } else if (STATE.outfit === "urbano") {
                STATE.money -= 2500;
                STATE.style = 55;
            } else {
                STATE.style = 20;
            }

            STATE.gameStarted = true;
            document.getElementById("modal-char-select").classList.add("hidden");
            switchTab("game");
            updateUI();
            renderEventCard();
        });

        document.getElementById("btn-restart-game").addEventListener("click", () => {
            location.reload();
        });

        // Tab navigation (mobile)
        document.querySelectorAll(".tab-btn").forEach(btn => {
            btn.addEventListener("click", () => switchTab(btn.dataset.target));
        });
    }

    function renderArchetypes() {
        const grid = document.getElementById("archetype-grid");
        grid.innerHTML = "";
        const list = ARCHETYPES[STATE.gender];

        list.forEach((arch, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `btn-archetype ${idx === 0 ? 'active' : ''}`;
            btn.dataset.arch = arch.id;

            btn.innerHTML = `
                <span>${arch.icon} ${arch.name}</span>
                <small>${arch.desc}</small>
            `;

            btn.addEventListener("click", () => {
                sfx.playClick();
                document.querySelectorAll(".btn-archetype").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                STATE.archetype = arch.id;
            });

            grid.appendChild(btn);
        });
    }

    function buyShopItem(item) {
        if (item === "fernet") {
            if (STATE.money >= 3500) {
                sfx.playCashRegister();
                STATE.money -= 3500;
                STATE.alcohol += 25;
                STATE.bladder += 20;
                alert("🥃 Te tomaste un Fernet Branca (+25% Alcohol, +20% Vejiga).");
            } else alert("❌ Plata insuficiente.");
        } else if (item === "gin") {
            if (STATE.money >= 4000) {
                sfx.playCashRegister();
                STATE.money -= 4000;
                STATE.alcohol += 18;
                STATE.vibes += 10;
                alert("🍸 Te tomaste un Gin Tonic (+18% Alcohol, +10 Onda).");
            } else alert("❌ Plata insuficiente.");
        } else if (item === "energizante") {
            if (STATE.money >= 2500) {
                sfx.playCashRegister();
                STATE.money -= 2500;
                STATE.energy = Math.min(100, STATE.energy + 25);
                STATE.bladder += 25;
                alert("⚡ Te tomaste un Energizante (+25% Energía, +25% Vejiga).");
            } else alert("❌ Plata insuficiente.");
        } else if (item === "agua") {
            if (STATE.money >= 1500) {
                sfx.playCashRegister();
                STATE.money -= 1500;
                STATE.alcohol = Math.max(0, STATE.alcohol - 15);
                STATE.bladder += 10;
                alert("💧 Tomaste Agua Mineral (-15% Alcohol).");
            } else alert("❌ Plata insuficiente.");
        }
        updateUI();
    }

    function renderGoalsList() {
        const container = document.getElementById("goals-list");
        container.innerHTML = "";

        STATE.goals.forEach(g => {
            const card = document.createElement("div");
            card.className = `goal-card ${g.completed ? 'completed' : ''}`;

            card.innerHTML = `
                <div class="goal-check">${g.completed ? '✅' : '⏳'}</div>
                <div class="goal-info">
                    <h4>${g.title} ${g.epic ? '🌟' : ''}</h4>
                    <p>${g.desc}</p>
                </div>
            `;
            container.appendChild(card);
        });
    }

    // ==========================================================================
    // USER DATABASE ENGINE
    // ==========================================================================
    const DB_KEY = "pronto_users_db";
    const SESSION_KEY = "pronto_session_uid";

    function getUsers() {
        try { return JSON.parse(localStorage.getItem(DB_KEY) || "[]"); }
        catch { return []; }
    }

    function saveUsers(users) {
        localStorage.setItem(DB_KEY, JSON.stringify(users));
    }

    function getUserByDNI(dni) {
        return getUsers().find(u => u.dni === dni.trim());
    }

    function registerUser(data) {
        const users = getUsers();
        // Check for duplicate DNI
        if (users.find(u => u.dni === data.dni)) return null;
        const uid = "U" + Date.now() + Math.random().toString(36).slice(2, 6).toUpperCase();
        const user = {
            uid,
            name: data.name,
            phone: data.phone,
            email: data.email,
            dni: data.dni,
            age: data.age,
            instagram: data.instagram || "",
            registeredAt: new Date().toISOString(),
            registeredDate: new Date().toLocaleDateString("es-AR"),
            gender: "",
            gamesPlayed: 0,
            won: false,
            wonCode: ""
        };
        users.push(user);
        saveUsers(users);
        return user;
    }

    function updateUserGameData(uid, gender, won, wonCode) {
        const users = getUsers();
        const idx = users.findIndex(u => u.uid === uid);
        if (idx === -1) return;
        users[idx].gamesPlayed = (users[idx].gamesPlayed || 0) + 1;
        users[idx].gender = gender;
        if (won && !users[idx].won) {
            users[idx].won = true;
            users[idx].wonCode = wonCode;
            users[idx].wonAt = new Date().toISOString();
        }
        saveUsers(users);
    }

    function getSessionUser() {
        const uid = sessionStorage.getItem(SESSION_KEY);
        if (!uid) return null;
        return getUsers().find(u => u.uid === uid) || null;
    }

    function setSession(uid) {
        sessionStorage.setItem(SESSION_KEY, uid);
    }

    // ==========================================================================
    // REGISTRATION & LOGIN FLOW
    // ==========================================================================
    let CURRENT_USER = null;

    function showRulesModal() {
        document.getElementById("modal-register").classList.add("hidden");
        document.getElementById("modal-rules").classList.remove("hidden");
    }

    function showCharModal() {
        document.getElementById("modal-rules").classList.add("hidden");
        document.getElementById("modal-char-select").classList.remove("hidden");
    }

    function initRegistrationFlow() {
        const modalReg = document.getElementById("modal-register");
        const form = document.getElementById("register-form");
        const errorMsg = document.getElementById("reg-error-msg");
        const loginPanel = document.getElementById("login-panel");
        const loginError = document.getElementById("login-error");

        document.getElementById("btn-rules-play").addEventListener("click", showCharModal);

        // Check if user already has a session
        const sessionUser = getSessionUser();
        if (sessionUser) {
            CURRENT_USER = sessionUser;
            document.getElementById("input-player-name").value = sessionUser.name.split(" ")[0];
            showWelcomeBadge(sessionUser);
            showRulesModal();
            return;
        }

        // Toggle to login panel
        document.getElementById("btn-login-existing").addEventListener("click", () => {
            form.classList.add("hidden");
            loginPanel.classList.remove("hidden");
            loginError.classList.add("hidden");
        });

        // Back to register
        document.getElementById("btn-back-register").addEventListener("click", () => {
            loginPanel.classList.add("hidden");
            form.classList.remove("hidden");
        });

        // Login with DNI
        document.getElementById("btn-login-go").addEventListener("click", () => {
            const dni = document.getElementById("login-dni-input").value.trim();
            const user = getUserByDNI(dni);
            if (user) {
                CURRENT_USER = user;
                setSession(user.uid);
                document.getElementById("input-player-name").value = user.name.split(" ")[0];
                showWelcomeBadge(user);
                showRulesModal();
            } else {
                loginError.classList.remove("hidden");
            }
        });

        // Register form submit
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const name = document.getElementById("reg-name").value.trim();
            const phone = document.getElementById("reg-phone").value.trim();
            const email = document.getElementById("reg-email").value.trim();
            const dni = document.getElementById("reg-dni").value.trim();
            const age = parseInt(document.getElementById("reg-age").value) || 0;
            const instagram = document.getElementById("reg-instagram").value.trim();
            const consent = document.getElementById("reg-consent").checked;

            // Validation
            let valid = true;
            [
                { id: "reg-name", val: name },
                { id: "reg-phone", val: phone },
                { id: "reg-email", val: email && email.includes("@") },
                { id: "reg-dni", val: dni && dni.length >= 6 },
                { id: "reg-age", val: age >= 18 && age <= 70 }
            ].forEach(({ id, val }) => {
                const el = document.getElementById(id);
                if (!val) { el.classList.add("error"); valid = false; }
                else el.classList.remove("error");
            });

            if (!consent) { valid = false; }

            if (!valid) {
                errorMsg.classList.remove("hidden");
                return;
            }
            errorMsg.classList.add("hidden");

            // Check duplicate DNI
            if (getUserByDNI(dni)) {
                // Auto-login instead
                const user = getUserByDNI(dni);
                CURRENT_USER = user;
                setSession(user.uid);
                document.getElementById("input-player-name").value = user.name.split(" ")[0];
                showWelcomeBadge(user);
                showRulesModal();
                return;
            }

            const user = registerUser({ name, phone, email, dni, age, instagram });
            if (user) {
                CURRENT_USER = user;
                setSession(user.uid);
                document.getElementById("input-player-name").value = name.split(" ")[0];
                showRulesModal();
                showWelcomeBadge(user);
            }
        });
    }

    function showWelcomeBadge(user) {
        // Show welcome badge in character modal
        const charModal = document.getElementById("modal-char-select");
        const existing = charModal.querySelector(".user-welcome-badge");
        if (existing) existing.remove();

        const badge = document.createElement("div");
        badge.className = "user-welcome-badge";
        badge.innerHTML = `✅ <strong>${user.name}</strong> — Sesión activa`;

        const neonTitle = charModal.querySelector(".neon-title");
        if (neonTitle) neonTitle.parentNode.insertBefore(badge, neonTitle);
    }

    // ==========================================================================
    // ADMIN PANEL
    // ==========================================================================
    function renderAdminPanel() {
        const users = getUsers();
        const today = new Date().toLocaleDateString("es-AR");
        const todayUsers = users.filter(u => u.registeredDate === today);
        const winners = users.filter(u => u.won && u.wonCode);
        const vouchersUsed = getClaimedVouchersCount();

        document.getElementById("admin-total-users").textContent = users.length;
        document.getElementById("admin-today-users").textContent = todayUsers.length;
        document.getElementById("admin-total-winners").textContent = winners.length;
        document.getElementById("admin-vouchers-left").textContent = Math.max(0, DAILY_VOUCHER_QUOTA - vouchersUsed);
        document.getElementById("admin-stats-line").textContent =
            `Última actualización: ${new Date().toLocaleTimeString("es-AR")} | Base de datos local (localStorage)`;

        const tbody = document.getElementById("admin-table-body");
        tbody.innerHTML = "";

        if (users.length === 0) {
            tbody.innerHTML = `<tr><td colspan="12" style="text-align:center;color:var(--text-muted);padding:24px;">Sin usuarios registrados aún.</td></tr>`;
            return;
        }

        users.forEach((u, i) => {
            const tr = document.createElement("tr");
            if (u.won) tr.classList.add("winner-row");

            const regDate = u.registeredAt
                ? new Date(u.registeredAt).toLocaleString("es-AR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" })
                : u.registeredDate;

            tr.innerHTML = `
                <td>${i + 1}</td>
                <td><strong>${u.name}</strong></td>
                <td>${u.dni}</td>
                <td>${u.phone}</td>
                <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis">${u.email}</td>
                <td>${u.age || "—"}</td>
                <td style="color:var(--neon-cyan)">${u.instagram ? "@" + u.instagram.replace("@","") : "—"}</td>
                <td style="color:var(--text-muted);font-size:0.7rem">${regDate}</td>
                <td>${u.gender === "male" ? "♂️ Hombre" : u.gender === "female" ? "♀️ Mujer" : "—"}</td>
                <td style="text-align:center">${u.gamesPlayed || 0}</td>
                <td style="text-align:center">${u.won ? "🏆 Sí" : "—"}</td>
                <td class="${u.wonCode ? 'winner-code-cell' : 'no-winner-cell'}">${u.wonCode || "Sin código"}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    function exportUsersCSV() {
        const users = getUsers();
        if (users.length === 0) { alert("No hay usuarios para exportar."); return; }

        const headers = ["#","Nombre","DNI","Teléfono","Email","Edad","Instagram","Registro","Género","Partidas","Ganó","Código"];
        const rows = users.map((u, i) => [
            i + 1,
            `"${u.name}"`,
            u.dni,
            `"${u.phone}"`,
            `"${u.email}"`,
            u.age || "",
            u.instagram ? `"@${u.instagram.replace("@","")}"` : "",
            u.registeredAt ? new Date(u.registeredAt).toLocaleString("es-AR") : u.registeredDate,
            u.gender === "male" ? "Hombre" : u.gender === "female" ? "Mujer" : "",
            u.gamesPlayed || 0,
            u.won ? "Sí" : "No",
            u.wonCode || ""
        ].join(","));

        const csv = [headers.join(","), ...rows].join("\n");
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `pronto_usuarios_${new Date().toISOString().slice(0,10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function initAdminPanel() {
        // Check URL param ?panel=admin
        const params = new URLSearchParams(window.location.search);
        if (params.get("panel") === "admin") {
            document.getElementById("btn-open-admin").classList.remove("hidden");
        }

        document.getElementById("btn-open-admin").addEventListener("click", () => {
            renderAdminPanel();
            document.getElementById("modal-admin").classList.remove("hidden");
        });

        document.getElementById("btn-close-admin").addEventListener("click", () => {
            document.getElementById("modal-admin").classList.add("hidden");
        });

        document.getElementById("btn-export-csv").addEventListener("click", exportUsersCSV);

        document.getElementById("btn-clear-db").addEventListener("click", () => {
            if (confirm("⚠️ ¿Seguro que querés borrar TODA la base de datos de usuarios? Esta acción no se puede deshacer.")) {
                localStorage.removeItem(DB_KEY);
                renderAdminPanel();
            }
        });
    }

    // ==========================================================================
    // HOOK INTO GAME WIN TO UPDATE USER DATA
    // ==========================================================================
    function onGameWin(code) {
        if (CURRENT_USER) {
            updateUserGameData(CURRENT_USER.uid, STATE.gender, true, code);
        }
    }

    function onGameEnd() {
        if (CURRENT_USER) {
            updateUserGameData(CURRENT_USER.uid, STATE.gender, false, "");
        }
    }

    window.addEventListener("DOMContentLoaded", () => {
        renderArchetypes();
        initEvents();
        initRegistrationFlow();
        initAdminPanel();
    });

})();
