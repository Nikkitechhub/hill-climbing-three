
// ===================================
// HILL CLIMBING 3 - GAME ENGINE
// ===================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

// SAVE DATA
let save = JSON.parse(localStorage.getItem("hc3save")) || {
    coins: 500,
    gems: 10,
    vehicle: 0,
    map: 0,
    engine: 1,
    suspension: 1,
    fuel: 1,
    missions: []
};

function saveGame() {
    localStorage.setItem("hc3save", JSON.stringify(save));
    updateWallet();
}

function updateWallet() {
    document.getElementById("coins").textContent = save.coins;
    document.getElementById("gems").textContent = save.gems;
}

// VEHICLES

const vehicles = [
    {name: "Jeep", price: 0, speed: 1, color: "#e53935"},
    {name: "Sports Car", price: 700, speed: 1.4, color: "#2196f3"},
    {name: "Monster Truck", price: 1200, speed: 1.2, color: "#ff9800"},
    {name: "Bike", price: 1800, speed: 1.7, color: "#9c27b0"},
    {name: "Super Truck", price: 3000, speed: 1.5, color: "#4caf50"}
];

let unlocked = [true, false, false, false, false];

// Restore purchased vehicles
if (Array.isArray(save.unlocked)) {
    unlocked = save.unlocked;
}

function showGarage() {
    showScreen("garage");

    document.getElementById("vehicleList").innerHTML = "";

    vehicles.forEach((v, i) => {
        const div = document.createElement("div");
        div.className = "vehicle-card";

        if (save.vehicle === i) div.classList.add("selected");

        div.innerHTML = `
            <h3>${v.name}</h3>
            <p>🚗 Speed: ${v.speed}</p>
            <p>${unlocked[i] ? "UNLOCKED" : "Price: " + v.price + " coins"}</p>
        `;

        const button = document.createElement("button");

        button.textContent = unlocked[i] ? "SELECT" : "BUY";

        button.onclick = () => {
            if (unlocked[i]) {
                save.vehicle = i;
            } else if (save.coins >= v.price) {
                save.coins -= v.price;
                unlocked[i] = true;
                save.vehicle = i;
            } else {
                alert("Not enough coins!");
                return;
            }

            save.unlocked = unlocked;
            saveGame();
            showGarage();
        };

        div.appendChild(button);
        document.getElementById("vehicleList").appendChild(div);
    });

    updateUpgrades();
}

function updateUpgrades() {
    document.getElementById("engineLevel").textContent = save.engine;
    document.getElementById("suspensionLevel").textContent = save.suspension;
    document.getElementById("fuelLevel").textContent = save.fuel;
}

function upgrade(type) {
    const price = 200 * (save[type] || 1);

    if (save.coins < price) {
        alert("Not enough coins!");
        return;
    }

    if (save[type] >= 10) {
        alert("Maximum upgrade reached!");
        return;
    }

    save.coins -= price;
    save[type]++;

    saveGame();
    updateUpgrades();
}

// MAPS

const maps = [
    {name: "Green Hills", color: "#4caf50", sky: "#78d8fa"},
    {name: "Desert", color: "#d6a34a", sky: "#ffc77d"},
    {name: "Snow Mountains", color: "#dcebf4", sky: "#9dc8ef"},
    {name: "Moon", color: "#85858d", sky: "#151c38"},
    {name: "Forest", color: "#246b3d", sky: "#86c7e5"}
];

function showMaps() {
    showScreen("maps");

    document.getElementById("mapList").innerHTML = "";

    maps.forEach((map, i) => {
        const div = document.createElement("div");
        div.className = "map-card";

        if (save.map === i) div.classList.add("selected");

        div.innerHTML = `
            <h3>${map.name}</h3>
            <p>Environment ${i + 1}</p>
        `;

        const button = document.createElement("button");
        button.textContent = "SELECT MAP";

        button.onclick = () => {
            save.map = i;
            saveGame();
            showMaps();
        };

        div.appendChild(button);
        document.getElementById("mapList").appendChild(div);
    });
}

// GAME VARIABLES

let running = false;
let paused = false;
let gameEnded = false;

let distance = 0;
let runCoins = 0;
let fuelAmount = 100;
let nitroAmount = 100;

let speed = 0;
let verticalSpeed = 0;
let carY = 250;
let rotation = 0;

let camera = 0;
let wheelAngle = 0;

let coinsOnTrack = [];
let fuelOnTrack = [];
let nextPickup = 350;

let controls = {
    accelerate: false,
    brake: false,
    nitro: false
};

// TERRAIN

function terrain(x) {
    return 340
        + Math.sin(x * 0.006) * 55
        + Math.sin(x * 0.015) * 20
        + Math.sin(x * 0.002) * 35;
}

// BUTTON CONTROLS

function bindButton(id, control) {
    const button = document.getElementById(id);

    button.addEventListener("pointerdown", e => {
        e.preventDefault();
        controls[control] = true;
        button.setPointerCapture(e.pointerId);
    });

    ["pointerup", "pointercancel", "lostpointercapture"].forEach(event => {
        button.addEventListener(event, () => {
            controls[control] = false;
        });
    });
}

bindButton("accelerate", "accelerate");
bindButton("brake", "brake");
bindButton("nitro", "nitro");

// KEYBOARD

document.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "d") controls.accelerate = true;
    if (e.key === "ArrowLeft" || e.key === "a") controls.brake = true;
    if (e.key === " ") controls.nitro = true;
});

document.addEventListener("keyup", e => {
    if (e.key === "ArrowRight" || e.key === "d") controls.accelerate = false;
    if (e.key === "ArrowLeft" || e.key === "a") controls.brake = false;
    if (e.key === " ") controls.nitro = false;
});

// START GAME

function startGame() {
    showScreen("game");

    distance = 0;
    runCoins = 0;
    fuelAmount = 100;
    nitroAmount = 100;

    speed = 0;
    verticalSpeed = 0;
    carY = terrain(100) - 25;
    rotation = 0;
    camera = 0;

    coinsOnTrack = [];
    fuelOnTrack = [];

    nextPickup = 350;

    paused = false;
    gameEnded = false;
    running = true;

    controls.accelerate = false;
    controls.brake = false;
    controls.nitro = false;

    document.getElementById("pauseButton").textContent = "PAUSE";

    requestAnimationFrame(loop);
}

// PICKUPS

function createPickups() {
    while (nextPickup < camera + W + 500) {
        if (Math.random() > 0.25) {
            coinsOnTrack.push({
                x: nextPickup,
                y: 0,
                taken: false
            });
        }

        if (Math.random() > 0.8) {
            fuelOnTrack.push({
                x: nextPickup + 100,
                taken: false
            });
        }

        nextPickup += 220 + Math.random() * 180;
    }
}

// UPDATE

function update() {
    if (!running || paused || gameEnded) return;

    const vehicle = vehicles[save.vehicle];

    let acceleration = 0.12 * vehicle.speed * (1 + save.engine * 0.12);

    if (controls.accelerate && fuelAmount > 0) {
        speed += acceleration;
    }

    if (controls.brake) {
        speed -= 0.18;
    }

    if (controls.nitro && nitroAmount > 0 && speed > 0) {
        speed += 0.15;
        nitroAmount -= 0.8;
    } else {
        nitroAmount = Math.min(100, nitroAmount + 0.08);
    }

    speed *= 0.992;
    speed = Math.max(-2, Math.min(12, speed));

    if (speed > 0) {
        fuelAmount -= 0.008 * (1 + speed * 0.06);
    }

    fuelAmount = Math.max(0, fuelAmount);

    camera += speed;
    distance = Math.max(0, Math.floor(camera));

    const ground = terrain(camera + 100);

    verticalSpeed += 0.32;
    carY += verticalSpeed;

    if (carY > ground - 25) {
        carY = ground - 25;
        verticalSpeed = 0;
    }

    const slope = terrain(camera + 110) - terrain(camera + 90);

    rotation += (slope * 0.003 - rotation) * 0.08;

    wheelAngle += speed * 0.08;

    createPickups();

    // Coins
    coinsOnTrack.forEach(c => {
        c.y = terrain(c.x) - 55;

        if (!c.taken &&
            Math.abs(c.x - (camera + 100)) < 35 &&
            Math.abs(carY - c.y) < 65) {

            c.taken = true;
            runCoins++;
        }
    });

    // Fuel
    fuelOnTrack.forEach(f => {
        if (!f.taken &&
            Math.abs(f.x - (camera + 100)) < 30 &&
            Math.abs(carY - terrain(camera + 100)) < 75) {

            f.taken = true;
            fuelAmount = Math.min(100, fuelAmount + 35);
        }
    });

    coinsOnTrack = coinsOnTrack.filter(c => c.x > camera - 100);
    fuelOnTrack = fuelOnTrack.filter(f => f.x > camera - 100);

    updateHUD();

    if (fuelAmount <= 0 || distance >= 10000) {
        endGame();
    }
}

// HUD

function updateHUD() {
    document.getElementById("runCoins").textContent = runCoins;
    document.getElementById("distance").textContent = distance;
    document.getElementById("fuel").textContent = Math.floor(fuelAmount);
}

// DRAW TERRAIN

function drawTerrain() {
    const map = maps[save.map];

    ctx.fillStyle = map.sky;
    ctx.fillRect(0, 0, W, H);

    // Sun
    if (save.map !== 3) {
        ctx.fillStyle = "#ffeb76";
        ctx.beginPath();
        ctx.arc(800, 70, 35, 0, Math.PI * 2);
        ctx.fill();
    }

    // Mountains in background
    ctx.fillStyle = "rgba(70,100,120,0.4)";
    ctx.beginPath();
    ctx.moveTo(0, 300);

    for (let x = 0; x <= W; x += 20) {
        ctx.lineTo(x, 250 + Math.sin(x * 0.01) * 35);
    }

    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();

    // Ground
    ctx.fillStyle = map.color;
    ctx.beginPath();
    ctx.moveTo(0, H);

    for (let x = 0; x <= W; x += 5) {
        ctx.lineTo(x, terrain(x + camera));
    }

    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Ground detail
    ctx.strokeStyle = "#5b3b24";
    ctx.lineWidth = 5;
    ctx.beginPath();

    for (let x = 0; x <= W; x += 5) {
        const y = terrain(x + camera) + 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }

    ctx.stroke();
}

// DRAW CAR

function drawCar() {
    const vehicle = vehicles[save.vehicle];

    ctx.save();

    ctx.translate(100, carY);
    ctx.rotate(rotation);

    // Body
    ctx.fillStyle = vehicle.color;
    ctx.fillRect(-35, -22, 70, 23);

    // Cabin
    ctx.fillStyle = "#26394b";
    ctx.fillRect(-15, -39, 32, 19);

    // Windows
    ctx.fillStyle = "#8ee5ff";
    ctx.fillRect(-10, -35, 10, 11);
    ctx.fillRect(3, -35, 10, 11);

    // Wheels
    for (let x of [-23, 23]) {
        ctx.fillStyle = "#202020";
        ctx.beginPath();
        ctx.arc(x, 0, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#c3c3c3";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, 0, 5, wheelAngle, wheelAngle + Math.PI * 1.5);
        ctx.stroke();
    }

    // Nitro flames
    if (controls.nitro && nitroAmount > 0 && speed > 0) {
        ctx.fillStyle = "#39d9ff";
        ctx.beginPath();
        ctx.moveTo(-35, -12);
        ctx.lineTo(-60, -5);
        ctx.lineTo(-35, -2);
        ctx.fill();
    }

    ctx.restore();
}

// DRAW PICKUPS

function drawPickups() {
    coinsOnTrack.forEach(c => {
        if (c.taken) return;

        const x = c.x - camera;

        if (x < -30 || x > W + 30) return;

        ctx.fillStyle = "#ffd700";
        ctx.beginPath();
        ctx.arc(x, terrain(c.x) - 55, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#8a5b00";
        ctx.font = "bold 14px Arial";
        ctx.fillText("$", x - 4, terrain(c.x) - 50);
    });

    fuelOnTrack.forEach(f => {
        if (f.taken) return;

        const x = f.x - camera;

        if (x < -30 || x > W + 30) return;

        ctx.fillStyle = "red";
        ctx.fillRect(x - 10, terrain(f.x) - 60, 20, 25);

        ctx.fillStyle = "white";
        ctx.fillText("F", x - 5, terrain(f.x) - 42);
    });
}

// RENDER

function draw() {
    drawTerrain();
    drawPickups();
    drawCar();

    // Nitro bar
    ctx.fillStyle = "#222";
    ctx.fillRect(20, 20, 130, 14);

    ctx.fillStyle = "#28caff";
    ctx.fillRect(20, 20, 130 * nitroAmount / 100, 14);

    ctx.fillStyle = "white";
    ctx.font = "12px Arial";
    ctx.fillText("NITRO", 20, 48);

    if (paused) {
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "white";
        ctx.font = "bold 42px Arial";
        ctx.fillText("PAUSED", 370, 240);
    }
}

// GAME LOOP

function loop() {
    if (!running) return;

    update();
    draw();

    if (!gameEnded) {
        requestAnimationFrame(loop);
    }
}

// END GAME

function endGame() {
    gameEnded = true;
    running = false;

    save.coins += runCoins;
    saveGame();

    document.getElementById("finalDistance").textContent = distance;
    document.getElementById("finalCoins").textContent = runCoins;

    // Mission progress
    if (distance >= 500) save.missions[0] = true;
    if (distance >= 1000) save.missions[1] = true;
    if (runCoins >= 20) save.missions[2] = true;

    saveGame();

    showScreen("gameOver");
}

// PAUSE

function togglePause() {
    if (!running || gameEnded) return;

    paused = !paused;

    document.getElementById("pauseButton").textContent =
        paused ? "RESUME" : "PAUSE";

    if (!paused) {
        requestAnimationFrame(loop);
    }
}

// MISSIONS

function showMissions() {
    showScreen("missions");

    const tasks = [
        "Drive 500 metres",
        "Drive 1000 metres",
        "Collect 20 coins"
    ];

    document.getElementById("missionList").innerHTML =
        tasks.map((task, i) => `
            <div class="mission-card">
                <h3>${task}</h3>
                <p>${save.missions[i] ? "✅ COMPLETED" : "🔒 NOT COMPLETED"}</p>
            </div>
        `).join("");
}

// SCREEN MANAGEMENT

function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => {
        s.classList.add("hidden");
    });

    document.getElementById(id).classList.remove("hidden");
}

function goHome() {
    running = false;
    paused = false;
    controls.accelerate = false;
    controls.brake = false;
    controls.nitro = false;

    showScreen("menu");
}

// INITIALIZATION

updateWallet();
showScreen("menu");
