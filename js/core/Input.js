class Input {
    constructor(game) {
        this.game = game;
        this.isPressed = false;
        this.touchId = null;

        this.setupListeners();
    }

    setupListeners() {
        const canvas = this.game.canvas;

        // Мышь
        canvas.addEventListener('mousedown', (e) => {
            this.isPressed = true;
        });

        canvas.addEventListener('mouseup', () => {
            this.isPressed = false;
        });

        canvas.addEventListener('mouseleave', () => {
            this.isPressed = false;
        });

        // Тач
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (!this.touchId) {
                this.touchId = e.changedTouches[0].identifier;
                this.isPressed = true;
            }
        }, { passive: false });

        canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            for (let touch of e.changedTouches) {
                if (touch.identifier === this.touchId) {
                    this.isPressed = false;
                    this.touchId = null;
                    break;
                }
            }
        }, { passive: false });

        canvas.addEventListener('touchcancel', (e) => {
            this.isPressed = false;
            this.touchId = null;
        });

        // Клавиатура (для ПК)
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space' || e.code === 'ArrowDown') {
                this.isPressed = true;
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'Space' || e.code === 'ArrowDown') {
                this.isPressed = false;
            }
        });
    }
}