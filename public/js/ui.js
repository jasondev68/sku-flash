// Hiệu ứng hoa rơi
const canvas = document.getElementById('petals');
const ctx = canvas.getContext('2d');
let petals = [];
const petalCount = 40;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function createPetal() {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height - canvas.height,
    size: Math.random() * 12 + 6,
    speed: Math.random() * 2 + 1,
    drift: Math.random() * 2 - 1,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: Math.random() * 0.02 - 0.01
  };
}
for (let i = 0; i < petalCount; i++) petals.push(createPetal());

function drawPetals() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  petals.forEach(p => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = 'rgba(255, 120, 150, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(p.size / 2, p.size / 2, p.size, p.size * 2, 0, p.size * 3);
    ctx.bezierCurveTo(-p.size, p.size * 2, -p.size / 2, p.size / 2, 0, 0);
    ctx.fill();
    ctx.restore();

    p.y += p.speed;
    p.x += p.drift;
    p.rotation += p.rotationSpeed;

    if (p.y > canvas.height) {
      p.y = -10;
      p.x = Math.random() * canvas.width;
    }
  });
  requestAnimationFrame(drawPetals);
}
drawPetals();

// Log System
const log = (msg, color = '#00ff00') => {
  const el = document.getElementById('systemLog');
  el.innerHTML += `<br><span style="color:${color}">[${new Date().toLocaleTimeString()}] ${msg}</span>`;
  el.scrollTop = el.scrollHeight;
};

// GM Button
let streak = 1, total = 1;
document.getElementById('gmBtn').addEventListener('click', () => {
  streak++;
  total++;
  document.getElementById('streak').innerText = `🔥 Streak: ${streak}`;
  document.getElementById('total').innerText = `Total: ${total}`;
  log('GM Success! Reward received.');
});

// Deploy Buttons
document.querySelectorAll('.deployBtn').forEach(btn => {
  btn.addEventListener('click', () => {
    log(`Deploying ${btn.dataset.type}...`, 'yellow');
    setTimeout(() => log(`${btn.dataset.type} Deployed Successfully!`, '#00ff00'), 1000);
  });
});
