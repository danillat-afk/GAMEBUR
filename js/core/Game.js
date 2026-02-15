/*
 * КОСМИЧЕСКИЙ БУР - Главный класс игры
 * Версия: 1.1 (Оптимизированная)
 * Ориентация: Портрет (9:16)
 */

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Фиксированное разрешение для Canvas
        this.width = 1080;
        this.height = 1920;
        this.canvas.width = this.width;
        this.canvas.height = this.height;

        // Инициализация систем
        this.renderer = new Renderer(this);
        this.input = new Input(this);
        this.economy = new Economy();
        this.upgrades = new Upgrades(this);
        this.driftSystem = new DriftSystem(this);

        this.saveManager = new SaveManager(this);

        // Сущности
        this.drill = new Drill(this);
        this.layers = [];
        this.particles = [];

        // Состояние игры
        this.isRunning = false;
        this.lastTime = 0;
        this.camera = { y: 0 };

        // Счётчик пройденных слоёв
        this.currentLayer = 0;
        
        // Оптимизация: флаг для отслеживания первого запуска
        this.firstFrame = true;
        // Оптимизация: кэш для быстрого доступа к видимым слоям
        this.visibleLayers = [];

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.createStarfield();
        this.generateInitialLayers();
        this.saveManager.load();
        // ПОСЛЕ загрузки пересоздаём слои, так как позиция бура могла измениться
        this.regenerateLayersAfterLoad();
        this.start();
    }
    
    createStarfield() {
        const container = document.getElementById('game-container');
        
        // Создаём туманности (для красоты по бокам на ПК)
        for (let i = 1; i <= 3; i++) {
            const nebula = document.createElement('div');
            nebula.className = `nebula-${i}`;
            container.insertBefore(nebula, container.firstChild);
        }
    }
    
    regenerateLayersAfterLoad() {
        // Если позиция бура сильно изменилась (загрузка сохранения),
        // пересоздаём слои относительно новой позиции
        if (this.drill.y > 400) {
            this.layers = [];
            
            // Вычисляем сколько слоёв нужно создать
            const layerHeight = 80;
            const startY = 200 + 100 + 40 + 20; // Позиция первого слоя
            const layersNeeded = Math.max(10, Math.floor((this.drill.y - startY) / layerHeight) + 5);
            
            for (let i = 0; i < layersNeeded; i++) {
                this.addLayer(this.currentLayer + i);
            }
            this.currentLayer += layersNeeded;
            this.updateVisibleLayers();
            // Сбрасываем камеру на новую позицию
            this.camera.y = this.drill.y - 300;
        }
    }

    setupEventListeners() {
        // Кнопки меню
        document.getElementById('btn-upgrades').addEventListener('click', () => {
            this.openModal('modal-upgrades');
            this.upgrades.renderUI();
        });

        document.getElementById('btn-achievements').addEventListener('click', () => {
            this.openModal('modal-achievements');
        });

        document.getElementById('btn-settings').addEventListener('click', () => {
            // TODO: Модалка настроек
        });

        // Закрытие модалок
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.target.closest('.modal').classList.add('hidden');
            });
        });

        // Усилители
        document.querySelectorAll('.boost-slot').forEach(slot => {
            slot.addEventListener('click', () => {
                const boostType = slot.dataset.boost;
                this.activateBoost(boostType);
            });
        });

        // Ресайз
        window.addEventListener('resize', () => this.handleResize());
        this.handleResize();
    }

    handleResize() {
        // CSS адаптация, Canvas остаётся фиксированным
        const container = document.getElementById('game-container');
        const aspect = this.width / this.height;
        const windowAspect = window.innerWidth / window.innerHeight;

        if (windowAspect > aspect) {
            // Широкий экран (ПК) — полосы по бокам
            this.canvas.style.height = '100vh';
            this.canvas.style.width = `${window.innerHeight * aspect}px`;
        } else {
            // Узкий экран (телефон) — полный экран
            this.canvas.style.width = '100vw';
            this.canvas.style.height = `${window.innerWidth / aspect}px`;
        }
        
        // Адаптация для очень коротких экранов
        this.adaptToShortScreen();
    }
    
    adaptToShortScreen() {
        const screenHeight = window.innerHeight;
        const screenWidth = window.innerWidth;
        
        // Логирование для отладки
        console.log('Размер экрана:', screenWidth, 'x', screenHeight, 'px');
        
        // Если экран очень короткий (менее 500px)
        if (screenHeight < 500) {
            console.log('Короткий экран обнаружен, применяем адаптацию');
            document.body.classList.add('short-screen');
        } else {
            document.body.classList.remove('short-screen');
        }
        
        // Если экран очень узкий (менее 400px)
        if (screenWidth < 400) {
            console.log('Узкий экран обнаружен');
            document.body.classList.add('narrow-screen');
        } else {
            document.body.classList.remove('narrow-screen');
        }
    }

    generateInitialLayers() {
        // Оптимизация: создаем только 10 слоев вместо 20 для быстрой загрузки
        console.log('Создание начальных слоев...');
        for (let i = 0; i < 10; i++) {
            this.addLayer(i);
        }
        console.log('Начальные слои созданы:', this.layers.length);
        
        // ВАЖНО: сразу обновляем видимые слои для первого рендера
        this.updateVisibleLayers();
        
        // Позиционируем камеру так, чтобы бур был в центре первого слоя
        this.adjustInitialCamera();
    }
    
    adjustInitialCamera() {
        // Устанавливаем камеру так, чтобы бур был виден правильно
        // Бур начинается на позиции y (150 для коротких экранов, 200 для больших)
        // Мы хотим, чтобы первый слой был немного ниже бура для начала бурения
        this.camera.y = this.drill.y - 300;
        
        // Также устанавливаем targetY для бура, чтобы он начал с правильной позиции
        this.drill.targetY = this.drill.y;
        console.log('Начальная позиция бура:', this.drill.y, 'Позиция камеры:', this.camera.y);
    }

    addLayer(index) {
        // Получаем позицию Y последнего слоя (если он есть)
        let previousLayerY = null;
        if (this.layers.length > 0) {
            const lastLayer = this.layers[this.layers.length - 1];
            previousLayerY = lastLayer.y;
        }
        
        const layer = new Layer(this, index, previousLayerY);
        this.layers.push(layer);
        return layer;
    }

    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        
        // Оптимизация: даем кадр на полную отрисовку перед началом игры
        setTimeout(() => {
            requestAnimationFrame((t) => this.loop(t));
        }, 50);
    }

    loop(timestamp) {
        if (!this.isRunning) return;

        const deltaTime = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        
        // Оптимизация: пропускаем кадры если deltaTime слишком большая
        if (deltaTime > 0.1) {
            console.warn('Пропущен кадр, deltaTime:', deltaTime);
            requestAnimationFrame((t) => this.loop(t));
            return;
        }

        this.update(deltaTime);
        this.render();

        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        // Оптимизация: обновляем только видимые слои и те, что близко к буру
        this.updateVisibleLayers();
        
        // Обновляем дрифт
        this.driftSystem.update(dt);

        // Обновляем бур
        this.drill.update(dt);

        // Обновляем только видимые слои
        for (let layer of this.visibleLayers) {
            layer.update(dt);
        }

        // Обновляем частицы
        this.particles = this.particles.filter(p => {
            p.update(dt);
            return p.life > 0;
        });

        // Генерация новых слоёв (только если нужно)
        this.generateNewLayersIfNeeded();

        // Очистка старых слоёв (оптимизированная)
        this.cleanupOldLayers();

        // Автосохранение
        this.saveManager.update(dt);

        // Обновление UI
        this.updateUI();
    }
    
    updateVisibleLayers() {
        // Оптимизация: кэшируем видимые слои для быстрого доступа
        this.visibleLayers = this.layers.filter(layer => {
            // Если слой разрушен, не обновляем его
            if (layer.isDestroyed) return false;
            
            // Проверяем, виден ли слой на экране
            const screenY = layer.y - this.camera.y;
            return screenY > -300 && screenY < this.height + 300;
        });
    }
    
    generateNewLayersIfNeeded() {
        // Бесконечная генерация слоёв
        if (this.layers.length > 0) {
            const bottomLayer = this.layers[this.layers.length - 1];
            // Генерируем заранее, пока слой не слишком близко к нижней границе экрана
            if (bottomLayer.y - this.camera.y < this.height + 500) {
                // Создаем не более 3 слоев за кадр для плавности
                for (let i = 0; i < 3; i++) {
                    this.addLayer(this.currentLayer + this.layers.length);
                }
            }
        } else {
            // Если почему-то нет слоев, создаем начальные
            for (let i = 0; i < 15; i++) {
                this.addLayer(this.currentLayer + i);
            }
        }
    }
    
    cleanupOldLayers() {
        // Удаляем только слои, которые далеко за пределами экрана СВЕРХУ
        // (которые бур уже прошел) и они разрушены
        for (let i = this.layers.length - 1; i >= 0; i--) {
            const layer = this.layers[i];
            // Если слой далеко над камерой (пройден)
            if (layer.y + layer.height < this.camera.y - 1000) {
                // Удаляем только если слой разрушен и частицы исчезли
                if (layer.isDestroyed && layer.destroyParticles.length === 0) {
                    this.layers.splice(i, 1);
                }
            }
        }
    }

    render() {
        // Оптимизация: очищаем только видимую область
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Фон (космос) - рисуется в CSS, тут можно добавить эффекты если нужно

        // Оптимизация: рисуем только видимые слои
        // Если visibleLayers пустой на первом кадре, используем все слои
        const layersToRender = this.visibleLayers.length > 0 ? this.visibleLayers : this.layers;
        
        for (let layer of layersToRender) {
            if (!layer.isDestroyed) {
                layer.render(this.ctx, this.camera);
            }
        }

        // Бур
        this.drill.render(this.ctx, this.camera);

        // Частицы
        this.particles.forEach(p => p.render(this.ctx, this.camera));

        // Эффекты дрифта
        this.driftSystem.renderEffects(this.ctx);
        
        // Дебаг информация (только для разработки)
        if (this.firstFrame) {
            this.renderDebugInfo();
        }
        
        // Сбрасываем флаг первого кадра ПОСЛЕ рендера
        this.firstFrame = false;
    }
    
    renderDebugInfo() {
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '16px Arial';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`Слои: ${this.layers.length}`, 20, 30);
        this.ctx.fillText(`Бур Y: ${Math.floor(this.drill.y)}`, 20, 50);
        this.ctx.fillText(`Камера Y: ${Math.floor(this.camera.y)}`, 20, 70);
        this.ctx.fillText(`Экран: ${window.innerWidth}x${window.innerHeight}`, 20, 90);
        
        // Показываем позицию первого слоя
        if (this.layers.length > 0) {
            const firstLayer = this.layers[0];
            this.ctx.fillText(`Первый слой Y: ${Math.floor(firstLayer.y)}`, 20, 110);
        }
        
        this.ctx.restore();
    }

    updateUI() {
        // Ресурсы
        document.getElementById('coins').textContent = Math.floor(this.economy.coins);
        document.getElementById('ore').textContent = this.economy.ore;
        document.getElementById('depth-meter').textContent = 
            Math.floor(this.drill.depth) + 'м';

        // Дрифт
        const driftFill = document.getElementById('drift-fill');
        const driftMult = document.getElementById('drift-multiplier');
        driftFill.style.width = (this.driftSystem.charge / this.driftSystem.maxCharge * 100) + '%';
        driftMult.textContent = '×' + this.driftSystem.multiplier.toFixed(1);
        
        // Визуальная обратная связь для высокого дрифта
        const driftPanel = document.getElementById('drift-panel');
        if (this.driftSystem.multiplier > 2.0) {
            driftPanel.classList.add('high-value');
        } else {
            driftPanel.classList.remove('high-value');
        }
    }

    openModal(id) {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        document.getElementById(id).classList.remove('hidden');
    }

    activateBoost(type) {
        // TODO: Реклама Яндекс + активация усилителя
        console.log('Активация усилителя:', type);
    }

    createParticle(x, y, type, color, size = null) {
        this.particles.push(new Particle(x, y, type, color, size));
    }

}

// Запуск при загрузке
window.addEventListener('load', () => {
    console.log('Загрузка игры Космический Бур...');
    window.game = new Game();
    console.log('Игра загружена!');
});