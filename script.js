// Simple Pong game
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const restartBtn = document.getElementById('restart');
  const difficultySelect = document.getElementById('difficulty');
  const statusEl = document.getElementById('status');

  const W = canvas.width;
  const H = canvas.height;

  const paddleWidth = 12;
  const paddleHeight = 100;
  const ballRadius = 8;

  let leftScore = 0;
  let rightScore = 0;

  let paused = false;

  const leftPaddle = {
    x: 20,
    y: (H - paddleHeight) / 2,
    width: paddleWidth,
    height: paddleHeight,
    vy: 0,
    speed: 6
  };

  const rightPaddle = {
    x: W - 20 - paddleWidth,
    y: (H - paddleHeight) / 2,
    width: paddleWidth,
    height: paddleHeight,
  };

  const ball = {
    x: W / 2,
    y: H / 2,
    vx: 6 * (Math.random() > 0.5 ? 1 : -1),
    vy: randomSpeedY(),
    radius: ballRadius,
    speed: 6
  };

  let aiResponsiveness = parseFloat(difficultySelect.value); // fraction: lower -> faster AI

  let upPressed = false;
  let downPressed = false;

  function randomSpeedY(){
    // random vertical start component
    return (Math.random() * 4 - 2);
  }

  function resetBall(direction = null){
    ball.x = W / 2;
    ball.y = H / 2;
    ball.speed = 6;
    const dir = direction === 'left' ? -1 : direction === 'right' ? 1 : (Math.random() > 0.5 ? 1 : -1);
    ball.vx = dir * ball.speed;
    ball.vy = randomSpeedY();
  }

  function drawNet(){
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    const step = 18;
    for(let y = 0; y < H; y += step){
      ctx.fillRect(W/2 - 1, y + 4, 2, step/2);
    }
  }

  function draw(){
    // clear
    ctx.clearRect(0,0,W,H);

    // background
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0,0,W,H);

    // net
    drawNet();

    // paddles
    ctx.fillStyle = '#00d1b2';
    roundRect(ctx, leftPaddle.x, leftPaddle.y, leftPaddle.width, leftPaddle.height, 6, true, false);
    roundRect(ctx, rightPaddle.x, rightPaddle.y, rightPaddle.width, rightPaddle.height, 6, true, false);

    // ball
    ctx.beginPath();
    ctx.fillStyle = '#e6eef3';
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI*2);
    ctx.fill();

    // scores
    ctx.fillStyle = '#e6eef3';
    ctx.font = '48px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(leftScore, W/2 - 120, 70);
    ctx.fillText(rightScore, W/2 + 120, 70);

    // small footer text
    ctx.fillStyle = 'rgba(230,238,243,0.5)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Left: You — Right: Computer', W/2, H - 12);
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    if (typeof stroke == 'undefined') stroke = true;
    if (typeof r === 'undefined') r = 5;
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function update(){
    if(paused) return;

    // update player paddle from keys
    if(upPressed) leftPaddle.y -= leftPaddle.speed;
    if(downPressed) leftPaddle.y += leftPaddle.speed;

    // constrain left paddle
    leftPaddle.y = clamp(leftPaddle.y, 0, H - leftPaddle.height);

    // simple AI for right paddle
    const targetY = ball.y - (rightPaddle.height / 2);
    // move fractionally towards target; responsiveness: lower means faster
    rightPaddle.y += (targetY - rightPaddle.y) * (1 - aiResponsiveness);
    rightPaddle.y = clamp(rightPaddle.y, 0, H - rightPaddle.height);

    // move ball
    ball.x += ball.vx;
    ball.y += ball.vy;

    // top/bottom wall collisions
    if(ball.y - ball.radius <= 0){
      ball.y = ball.radius;
      ball.vy = -ball.vy;
    }
    if(ball.y + ball.radius >= H){
      ball.y = H - ball.radius;
      ball.vy = -ball.vy;
    }

    // left paddle collision
    if(ball.x - ball.radius <= leftPaddle.x + leftPaddle.width){
      if(ball.y >= leftPaddle.y && ball.y <= leftPaddle.y + leftPaddle.height){
        // collided
        ball.x = leftPaddle.x + leftPaddle.width + ball.radius; // prevent sticking
        reflectFromPaddle(leftPaddle);
      }
    }

    // right paddle collision
    if(ball.x + ball.radius >= rightPaddle.x){
      if(ball.y >= rightPaddle.y && ball.y <= rightPaddle.y + rightPaddle.height){
        ball.x = rightPaddle.x - ball.radius;
        reflectFromPaddle(rightPaddle);
      }
    }

    // scoring
    if(ball.x < 0){
      // CPU scores
      rightScore++;
      resetBall('right'); // send ball to right (toward CPU), then it will travel to player side
      // small pause
      paused = true;
      statusEl.textContent = 'Point scored — resuming...';
      setTimeout(()=>{ paused = false; statusEl.textContent = 'Press Space to pause / resume'; }, 800);
    } else if(ball.x > W){
      // player scores
      leftScore++;
      resetBall('left');
      paused = true;
      statusEl.textContent = 'Point scored — resuming...';
      setTimeout(()=>{ paused = false; statusEl.textContent = 'Press Space to pause / resume'; }, 800);
    }
  }

  function reflectFromPaddle(paddle){
    // increase speed a tad
    ball.speed *= 1.03;
    const dir = ball.vx < 0 ? 1 : -1;
    // compute hit position relative to paddle center (-1..1)
    const paddleCenter = paddle.y + paddle.height / 2;
    const relativeIntersectY = (ball.y - paddleCenter);
    const normalized = relativeIntersectY / (paddle.height/2);
    const maxBounceAngle = Math.PI/3; // 60 degrees
    const bounceAngle = normalized * maxBounceAngle;

    const speed = ball.speed;
    // new velocity
    ball.vx = speed * Math.cos(bounceAngle) * (paddle === leftPaddle ? 1 : -1);
    ball.vy = speed * Math.sin(bounceAngle);
    // ensure ball moves away from paddle
    if(paddle === leftPaddle && ball.vx < 3) ball.vx = 3;
    if(paddle === rightPaddle && ball.vx > -3) ball.vx = -3;
  }

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  function gameLoop(){
    update();
    draw();
    requestAnimationFrame(gameLoop);
  }

  // input handling
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseY = e.clientY - rect.top;
    leftPaddle.y = clamp(mouseY - leftPaddle.height/2, 0, H - leftPaddle.height);
  });

  window.addEventListener('keydown', (e) => {
    if(e.key === 'ArrowUp'){ upPressed = true; e.preventDefault(); }
    if(e.key === 'ArrowDown'){ downPressed = true; e.preventDefault(); }
    if(e.key === ' ' || e.code === 'Space'){ paused = !paused; statusEl.textContent = paused ? 'Paused' : 'Press Space to pause / resume'; e.preventDefault(); }
  });

  window.addEventListener('keyup', (e) => {
    if(e.key === 'ArrowUp'){ upPressed = false; }
    if(e.key === 'ArrowDown'){ downPressed = false; }
  });

  restartBtn.addEventListener('click', () => {
    leftScore = 0;
    rightScore = 0;
    leftPaddle.y = (H - leftPaddle.height)/2;
    rightPaddle.y = (H - rightPaddle.height)/2;
    resetBall();
    paused = false;
    statusEl.textContent = 'Press Space to pause / resume';
  });

  difficultySelect.addEventListener('change', (e) => {
    aiResponsiveness = parseFloat(e.target.value);
  });

  // start
  resetBall();
  requestAnimationFrame(gameLoop);

})();