// --- Variables Globales ---
var player;
var stars;
var bombs;
var platforms;
var cursors;
var breakableBlocks; 
var score = 0;
var gameOver = false;
var scoreText;
var lives = 3;
var level = 1;
var livesText;
var levelText;
var timeLeft = 30;
var timerText;
var powerUps;
var scores = [];
var gameStarted = false;
var difficulty = 'normal';
var achievements = {
    firstStar: false,
    level5: false,
    score1000: false,
    timeWarrior: false
};
var powerMessage; 
var menuContainer = null; 
// ➡️ NUEVAS VARIABLES para Controles Táctiles
var jumpButton;
var leftButton;
var rightButton;

var config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 300 },
            debug: false
        }
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

var game = new Phaser.Game(config);

function preload ()
{
    this.load.image('sky','./assets/cielo2.png');
    this.load.image('ground', './assets/platform.png');
    this.load.image('star', './assets/rojastar.png');
    this.load.image('bomb', './assets/bomba2.png');
    this.load.image('powerup', './assets/star.png');
    
    // ➡️ Carga del bloque rompible
    this.load.image('breakable_block', './assets/bloque3.png'); 
    
    // ➡️ NUEVOS CONTROLES TÁCTILES (¡AGREGA ESTOS ARCHIVOS!)
    this.load.image('flecha_izq', './assets/botonlados2.png'); 
    this.load.image('salto', './assets/botonarriba1.png'); 
    
    // ✅ Dimensiones de 50x108
    this.load.spritesheet('dude', './assets/robot5.png', { frameWidth: 50, frameHeight: 108 });
}

function create ()
{
    // 1. Inicializar 'cursors' antes de cualquier "return"
    cursors = this.input.keyboard.createCursorKeys(); 

    // Mostrar menú si el juego no ha empezado
    if (!gameStarted) {
        showMainMenu(this);
        return;
    }
    
    // Al iniciar el juego, resetear 'player' a null para que 'update' sepa que está cargando.
    player = null; 

    // --- Configuración de Dificultad ---
    switch (difficulty) {
        case 'easy': lives = 5; timeLeft = 45; break;
        case 'hard': lives = 2; timeLeft = 20; break;
        default: lives = 3; timeLeft = 30; break;
    }

    // --- Creación de Objetos ---
    this.add.image(400, 300, 'sky');
    
    // Grupos de Plataformas
    platforms = this.physics.add.staticGroup();
    breakableBlocks = this.physics.add.staticGroup(); // ⬅️ Inicialización de bloques rompibles

    // Plataformas estáticas (suelo y plataformas normales)
    platforms.create(400, 568, 'ground').setScale(2).refreshBody();
    platforms.create(600, 400, 'ground');
    platforms.create(50, 250, 'ground');
    platforms.create(750, 220, 'ground');

    // ➡️ BLOQUES ROMPIBLES
    breakableBlocks.create(300, 300, 'breakable_block');
    breakableBlocks.create(100, 150, 'breakable_block');

    // ¡Aquí se crea el objeto 'player' finalmente!
    player = this.physics.add.sprite(100, 450, 'dude'); 
    player.setBounce(0.2);
    player.setCollideWorldBounds(true);

    // Animaciones
    this.anims.create({ key: 'left', frames: this.anims.generateFrameNumbers('dude', { start: 1, end: 2 }), frameRate: 8, repeat: -1 });
    this.anims.create({ key: 'turn', frames: [ { key: 'dude', frame: 0 } ], frameRate: 20 });
    this.anims.create({ key: 'right', frames: this.anims.generateFrameNumbers('dude', { start: 3, end: 4 }), frameRate: 8, repeat: -1 });

    stars = this.physics.add.group({ key: 'star', repeat: 11, setXY: { x: 12, y: 0, stepX: 70 } });
    stars.children.iterate(function (child) {
        child.setBounceY(Phaser.Math.FloatBetween(0.4, 0.8));
    });

    bombs = this.physics.add.group();
    powerUps = this.physics.add.group();
    
    // UI
    scoreText = this.add.text(16, 16, 'Score: ' + score, { fontSize: '24px', fill: '#000', backgroundColor: '#ffffff', padding: { x: 8, y: 4 } });
    livesText = this.add.text(16, 50, '❤️ Vidas: ' + lives, { fontSize: '24px', fill: '#ff0000', backgroundColor: '#ffffff', padding: { x: 8, y: 4 } });
    levelText = this.add.text(780, 16, '⭐ ' + level, { fontSize: '24px', fill: '#000', backgroundColor: '#ffffff', padding: { x: 8, y: 4 } }).setOrigin(1, 0);
    timerText = this.add.text(400, 16, '⏱️ Tiempo: ' + timeLeft + 's', { fontSize: '24px', fill: '#000', backgroundColor: '#ffffff', padding: { x: 8, y: 4 } }).setOrigin(0.5, 0);

    powerMessage = this.add.text(16, 90, '', { fontSize: '20px', fill: '#ffff00', backgroundColor: '#000000', padding: { x: 8, y: 4 } });
    powerMessage.setDepth(5);

    // Colisiones
    this.physics.add.collider(player, platforms);
    
    // ➡️ COLISIONES BLOQUE ROMPIBLE: Usa hitBlock como callback para lógica.
    this.physics.add.collider(player, breakableBlocks, hitBlock, null, this); 
    
    // Colisión de otros elementos con el Bloque
    this.physics.add.collider(stars, platforms);
    this.physics.add.collider(stars, breakableBlocks); // Estrellas rebotan en ellos
    
    this.physics.add.collider(bombs, platforms);
    this.physics.add.collider(bombs, breakableBlocks); // Bombas rebotan en ellos
    
    this.physics.add.overlap(player, stars, collectStar, null, this);
    this.physics.add.collider(player, bombs, hitBomb, null, this);
    this.physics.add.overlap(player, powerUps, collectPowerUp, null, this);
    
    // Temporizador
    this.time.addEvent({ delay: 1000, callback: updateTimer, loop: true, callbackScope: this });
    
    loadScores();
    
    // --- IMPLEMENTACIÓN DE CONTROLES TÁCTILES ---
    if (!this.sys.game.device.os.desktop) {
        
        // ➡️ Botón IZQUIERDA
        leftButton = this.add.sprite(50, 520, 'flecha_izq') 
            .setInteractive()
            .setAlpha(0.6) 
            .setScrollFactor(0) 
            .setScale(1.2) 
            .setDepth(10); 
            
        leftButton.on('pointerdown', () => { cursors.left.isDown = true; });
        leftButton.on('pointerup', () => { cursors.left.isDown = false; });
        
        // ➡️ Botón DERECHA (Reutiliza la imagen y la voltea)
        rightButton = this.add.sprite(150, 520, 'flecha_izq') 
            .setInteractive()
            .setAlpha(0.6)
            .setScrollFactor(0)
            .setScale(1.2) 
            .setFlipX(true) // ⬅️ ¡Voltear!
            .setDepth(10); 
            
        rightButton.on('pointerdown', () => { cursors.right.isDown = true; });
        rightButton.on('pointerup', () => { cursors.right.isDown = false; });

        // ➡️ Botón SALTAR
        jumpButton = this.add.sprite(750, 520, 'salto') 
            .setInteractive()
            .setAlpha(0.7)
            .setScrollFactor(0)
            .setScale(1.2) 
            .setDepth(10); 

        jumpButton.on('pointerdown', () => { cursors.up.isDown = true; });
        jumpButton.on('pointerup', () => { cursors.up.isDown = false; });
    }
}

// ---------------------------------------------------------------------
// FUNCIÓN UPDATE
// ---------------------------------------------------------------------

function update ()
{
    if (!gameStarted) return;

    if (gameOver) {
        if (this.input.keyboard.checkDown(cursors.r, 250)) {
            location.reload();
        }
        return;
    }
    
    if (!player) return; 

    if (cursors.left.isDown) {
        player.setVelocityX(-160);
        player.anims.play('left', true);
    }
    else if (cursors.right.isDown) {
        player.setVelocityX(160);
        player.anims.play('right', true);
    }
    else {
        player.setVelocityX(0);
        player.anims.play('turn');
    }

    if ((cursors.up.isDown || this.input.keyboard.checkDown(this.input.keyboard.addKey('SPACE'), 250)) && player.body.touching.down) {
        player.setVelocityY(-330);
    }
}

// ---------------------------------------------------------------------
// LÓGICA DE BLOQUE ROMPIBLE 🧱 (CORREGIDA)
// ---------------------------------------------------------------------

function hitBlock (player, block)
{
    // El bloque se rompe SOLO si:
    // 1. player.body.velocity.y < 0: El jugador se mueve hacia arriba (saltando).
    // 2. block.body.touching.up: La colisión ocurre en la parte inferior del bloque.

    if (player.body.velocity.y < 0 && block.body.touching.up) {
        
        // 1. Deshabilitar/Romper el Bloque
        block.disableBody(true, true);
        
        // 2. Generar una Recompensa (50% Star, 50% Power-up)
        let reward = Phaser.Math.RND.pick(['star', 'powerup']); 
        
        // Crear la recompensa ligeramente por encima del bloque roto
        if (reward === 'star') {
            var star = stars.create(block.x, block.y - 30, 'star');
            star.setBounceY(Phaser.Math.FloatBetween(0.4, 0.8));
        } else {
            // El power-up subirá y luego caerá
            var powerup = powerUps.create(block.x, block.y - 30, 'powerup');
            powerup.setBounce(0.8);
            powerup.setVelocityY(-150); // Pequeño impulso hacia arriba
        }

        // Detenemos el salto para simular el impacto
        player.setVelocityY(0); 
    }
}

// ---------------------------------------------------------------------
// LÓGICA DEL JUEGO (Resto de funciones)
// ---------------------------------------------------------------------

function collectStar (player, star)
{
    star.disableBody(true, true);
    score += 10;
    scoreText.setText('Score: ' + score);
    
    let scene = game.scene.scenes[0];

    if (stars.countActive(true) === 0) {
        level++;
        levelText.setText('⭐ ' + level);
        
        stars.children.iterate(c => {
            c.enableBody(true, c.x, 0, true, true);
        });

        let x = (player.x < 400) ? Phaser.Math.Between(400, 800) : Phaser.Math.Between(0, 400);
        let bomb = bombs.create(x, 16, 'bomb');
        bomb.setBounce(1);
        bomb.setCollideWorldBounds(true);
        bomb.setVelocity(Phaser.Math.Between(-200, 200), 20);
        
        if (level % 3 === 0) {
             let puX = (player.x < 400) ? Phaser.Math.Between(0, 400) : Phaser.Math.Between(400, 800);
             let powerup = powerUps.create(puX, 0, 'powerup');
             powerup.setBounce(0.8);
        }
    }
    
    if (!achievements.firstStar) {
        achievements.firstStar = true;
        showAchievement(scene, '¡Primer Coleccionista! ⭐');
    }
    
    if (score >= 1000 && !achievements.score1000) {
        achievements.score1000 = true;
        showAchievement(scene, '¡Puntuación Épica: 1000! 🏅');
    }
}

function collectPowerUp(player, powerup) {
    powerup.disableBody(true, true);
    lives++;
    livesText.setText('❤️ Vidas: ' + lives);
    showPowerMessage(game.scene.scenes[0], '¡Vida Extra! ❤️');
}

function hitBomb (player, bomb)
{
    let scene = game.scene.scenes[0];
    scene.cameras.main.shake(300);
    lives--;
    livesText.setText('❤️ Vidas: ' + lives);
    
    if (lives <= 0) {
        scene.physics.pause();
        player.setTint(0xff0000);
        player.anims.play('turn');
        gameOver = true;
        saveScore();

        let bg = scene.add.graphics();
        bg.fillStyle(0x000000, 0.7);
        bg.fillRect(0, 0, 800, 600);

        scene.add.text(400, 150, '💥 GAME OVER 💥', { fontSize: '64px', fill: '#ff0000' }).setOrigin(0.5);
        scene.add.text(400, 230, 'Puntuación Final: ' + score, { fontSize: '32px', fill: '#ffff00' }).setOrigin(0.5);
        scene.add.text(400, 280, 'Nivel Alcanzado: ' + level, { fontSize: '32px', fill: '#ffff00' }).setOrigin(0.5);
        let top3 = getTopScores();
        scene.add.text(400, 360, '🏆 TOP 3 🏆', { fontSize: '28px', fill: '#ffff00' }).setOrigin(0.5);
        scene.add.text(400, 400, top3, { fontSize: '20px', fill: '#fff', align: 'center' }).setOrigin(0.5);
        scene.add.text(400, 540, 'Presiona R para reiniciar', { fontSize: '24px', fill: '#00ff00' }).setOrigin(0.5);
    } else {
        player.setPosition(100, 450);
        player.clearTint();
        bomb.destroy();
    }
}

function updateTimer ()
{
    if (!gameOver && gameStarted) {
        timeLeft--;
        timerText.setText('⏱️ Tiempo: ' + timeLeft + 's');
        
        if (timeLeft <= 10) {
            timerText.setFill('#ff0000');
        } else {
            timerText.setFill('#000');
        }
        
        if (timeLeft <= 0) {
            gameOver = true;
            let scene = game.scene.scenes[0];
            scene.physics.pause();

            let bg = scene.add.graphics();
            bg.fillStyle(0x000000, 0.7);
            bg.fillRect(0, 0, 800, 600);

            scene.add.text(400, 150, '⏰ TIEMPO AGOTADO ⏰', { fontSize: '64px', fill: '#ff0000', fontWeight: 'bold' }).setOrigin(0.5);
            scene.add.text(400, 230, 'Puntuación Final: ' + score, { fontSize: '32px', fill: '#ffff00' }).setOrigin(0.5);
            scene.add.text(400, 280, 'Nivel Alcanzado: ' + level, { fontSize: '32px', fill: '#ffff00' }).setOrigin(0.5);
            saveScore();
            let top3 = getTopScores();
            scene.add.text(400, 380, '🏆 TOP 3 🏆', { fontSize: '28px', fill: '#ffff00' }).setOrigin(0.5);
            scene.add.text(400, 420, top3, { fontSize: '20px', fill: '#fff', align: 'center' }).setOrigin(0.5);
            scene.add.text(400, 540, 'Presiona R para reiniciar', { fontSize: '24px', fill: '#00ff00', fontStyle: 'italic' }).setOrigin(0.5);
        }
    }
}

// ---------------------------------------------------------------------
// MENÚ Y ARRANQUE DEL JUEGO
// ---------------------------------------------------------------------

function showMainMenu (scene)
{
    if (menuContainer) return;

    menuContainer = scene.add.container(0, 0);

    let bg = scene.add.graphics();
    bg.fillStyle(0x101522, 1);
    bg.fillRect(0, 0, 800, 600);
    menuContainer.add(bg);

    let title = scene.add.text(400, 80, '🎮 DUDE GAME 🎮', { fontSize: '64px', fill: '#00ff00', fontWeight: 'bold' }).setOrigin(0.5);
    let subtitle = scene.add.text(400, 150, 'Recoge todas las ⭐. Evita las 💣.', { fontSize: '28px', fill: '#ffffff' }).setOrigin(0.5);
    menuContainer.add([title, subtitle]);

    function makeButton(x, y, w, h, label, callback) {
        let g = scene.add.graphics();
        g.fillStyle(0x222222, 1);
        g.fillRoundedRect(x - w/2, y - h/2, w, h, 8);
        g.lineStyle(2, 0xffffff, 1);
        g.strokeRoundedRect(x - w/2, y - h/2, w, h, 8);

        let z = scene.add.zone(x, y, w, h).setOrigin(0.5).setInteractive();
        z.on('pointerdown', () => {
            callback();
        });
        z.on('pointerover', () => {
            g.clear();
            g.fillStyle(0x333333,1).fillRoundedRect(x - w/2, y - h/2, w, h, 8);
            g.lineStyle(2,0xffffff,1).strokeRoundedRect(x - w/2, y - h/2, w, h, 8);
        });
        z.on('pointerout', () => {
            g.clear();
            g.fillStyle(0x222222,1).fillRoundedRect(x - w/2, y - h/2, w, h, 8);
            g.lineStyle(2,0xffffff,1).strokeRoundedRect(x - w/2, y - h/2, w, h, 8);
        });

        let t = scene.add.text(x, y, label, { fontSize: '24px', fill: '#fff' }).setOrigin(0.5);
        menuContainer.add([g, z, t]);
    }

    makeButton(210, 260, 200, 60, '😊 FÁCIL', () => startGame(scene, 'easy'));
    makeButton(400, 260, 200, 60, '🎮 NORMAL', () => startGame(scene, 'normal'));
    makeButton(590, 260, 200, 60, '😈 DIFÍCIL', () => startGame(scene, 'hard'));

    let info1 = scene.add.text(400, 400, 'Controles: ← → / SPACE para saltar', { fontSize: '18px', fill: '#ffffff' }).setOrigin(0.5);
    let info2 = scene.add.text(400, 440, 'Presiona ESC para salir del menú', { fontSize: '14px', fill: '#bbbbbb' }).setOrigin(0.5);
    menuContainer.add([info1, info2]);

    scene.input.keyboard.on('keydown-ESC', () => {
        location.reload();
    });
}

function startGame (scene, diff)
{
    // Resetear 'player' antes de reiniciar para evitar que el update intente acceder al objeto anterior.
    player = undefined; 
    score = 0;
    level = 1;
    gameOver = false;
    gameStarted = true;
    difficulty = diff;
    
    if (menuContainer) {
        menuContainer.destroy();
        menuContainer = null;
        scene.input.keyboard.off('keydown-ESC'); 
    }

    scene.scene.restart();
}

// ---------------------------------------------------------------------
// FUNCIONES DE PERSISTENCIA Y UTILIDAD
// ---------------------------------------------------------------------

function loadScores() {
    try {
        let savedScores = localStorage.getItem('dudeGameScores');
        scores = savedScores ? JSON.parse(savedScores) : [];
    } catch (e) {
        scores = [];
    }
}

function saveScore() {
    scores.push(score);
    scores.sort((a, b) => b - a); 
    scores = scores.slice(0, 10); 

    try {
        localStorage.setItem('dudeGameScores', JSON.stringify(scores));
    } catch (e) {
        // Ignorar si no se puede guardar
    }
}

function getTopScores() {
    if (scores.length === 0) return '— No hay puntuaciones aún —';
    return scores.slice(0, 3).map((s, i) => `#${i + 1}: ${s}`).join('\n');
}

function showAchievement (scene, text)
{
    let badge = scene.add.text(400, 120, text, { fontSize: '26px', fill: '#ffff00', backgroundColor: '#000', padding: { x: 12, y: 8 } })
        .setOrigin(0.5).setDepth(10);
    
    scene.tweens.add({
        targets: badge,
        alpha: 0,
        duration: 2200,
        delay: 800,
        onComplete: () => badge.destroy()
    });
}

function showPowerMessage (scene, text)
{
    powerMessage.setText(text);
    powerMessage.setAlpha(1);
    scene.tweens.killTweensOf(powerMessage);
    scene.tweens.add({
        targets: powerMessage,
        alpha: 0,
        duration: 1800,
        delay: 900,
        onComplete: () => powerMessage.setText('')
    });
}