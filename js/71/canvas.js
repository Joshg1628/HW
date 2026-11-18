const canvas = document.getElementById('myCanvas');
const ctx = canvas.getContext('2d');
ctx.strokeRect(500, 500, 1000, 1000);

ctx.fillStyle = 'blue';
ctx.fillRect(50, 50, 100, 100);

ctx.beginPath();
ctx.moveTo(50, 50);
ctx.lineTo(150, 150);
ctx.stroke();

ctx.closePath();

ctx.beginPath();
ctx.arc(200, 200, 50, 0, Math.PI * 2); 
ctx.stroke();
ctx.closePath();