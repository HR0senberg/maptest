/**
 * School Navigation App - Навигация 1430
 * Полнофункциональное приложение для внутришкольной навигации
 */

class SchoolNavigationApp {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.currentRole = 'student';
        this.isLoggedIn = false;
        this.userRole = 'student'; // Добавляем для совместимости
        this.isAuthenticated = false; // Добавляем флаг аутентификации
        this.currentFloor = 1;
        this.currentMode = 'view';
        this.currentNodeType = 'room';
        
        // Canvas state
        this.scale = 1;
        this.panX = 0; // Use panX instead of offsetX for consistency
        this.panY = 0; // Use panY instead of offsetY for consistency
        this.offsetX = 0; // Keep for backwards compatibility
        this.offsetY = 0; // Keep for backwards compatibility
        this.isDragging = false;
        this.dragStart = { x: 0, y: 0 };
        this.lastPanPoint = { x: 0, y: 0 };
        
        // Mouse interaction tracking
        this.wasDragging = false;
        this.dragThreshold = 5;
        this.mouseDownX = 0;
        this.mouseDownY = 0;
        
        // Data
        this.floors = [1, 2, 3];
        this.nodes = new Map();
        this.connections = new Set();
        this.route = [];
        this.routeDistance = 0;
        this.currentRoute = []; // Add currentRoute for compatibility
        
        // Grid settings
        this.showGrid = false; // по умолчанию выключена
        this.gridSize = 50; // размер ячейки сетки в пикселях
        this.gridColor = 'rgba(200, 200, 200, 0.3)'; // полупрозрачный серый
        this.snapToGrid = false; // привязка к сетке
        
        // Settings
        this.settings = {
            adminPassword: '1430',
            scaleRatio: 5, // pixels per meter
            stepInterval: 10, // meters
            voiceSettings: {
                rate: 0.9,
                pitch: 1.0,
                volume: 1.0,
                selectedVoice: null
            },
            showSubtitles: true
        };
        
        // Navigation settings
        this.walkingSpeed = 1.2; // м/с - средняя скорость ходьбы человека
        this.scaleRatio = 5; // пикселей на метр
        
        // Voice navigation
        this.speechSynthesis = window.speechSynthesis;
        this.currentUtterance = null;
        this.voiceInstructions = [];
        this.currentInstructionIndex = 0;
        this.isVoiceNavigationActive = false;
        
        // QR Scanner
        this.qrScanner = null;
        
        // Node types configuration
        this.nodeTypes = {
            room: { color: '#0066B3', size: 60, label: 'Кабинет' },
            stair: { color: '#2ecc71', size: 50, label: 'Лестница' },
            corridor: { color: '#9b59b6', size: 80, label: 'Коридор' },
            exit: { color: '#e74c3c', size: 50, label: 'Выход' }
        };
        
        // Route segment colors
        this.routeSegmentColors = {
            short: '#2ecc71',
            medium: '#f39c12',
            long: '#e67e22'
        };
        
        // Touch support
        this.lastTouchDistance = 0;
        this.touchStartTime = 0;
        
        // Connection state
        this.connectingFrom = null;
        this.connectingFromNode = null;
        
        // Selected node for editing
        this.selectedNode = null;
        
        // Moving node
        this.movingNode = null;
        
        // Authentication state
        this.isAuthenticated = false;
        
        // Initialize
        this.init();
    }
    
    async init() {
        console.log('Initializing School Navigation App...');
        
        // Show loading screen
        await this.showLoadingScreen();
        
        // Setup canvas
        this.setupCanvas();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Load default data
        this.loadDefaultData();
        
        // Initialize voice options
        this.initializeVoiceOptions();
        
        // Sync pan variables
        this.syncPanOffset();
        
        // Center map on first load
        this.centerMap();
        
        // Hide loading screen and show role selection
        this.hideLoadingScreen();
        this.showRoleSelection();
        
        console.log('App initialized successfully');
    }
    
    async showLoadingScreen() {
        return new Promise(resolve => {
            setTimeout(() => {
                resolve();
            }, 2000);
        });
    }
    
    hideLoadingScreen() {
        const loadingScreen = document.getElementById('loadingScreen');
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.style.display = 'none';
            }, 300);
        }
    }
    
    setupCanvas() {
        this.canvas = document.getElementById('mapCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Initialize canvas with proper sizing
        this.resizeCanvas();
        
        // Start render loop
        this.startRenderLoop();
        
        // Handle canvas resize
        window.addEventListener('resize', () => {
            this.resizeCanvas();
        });
    }
    
    resizeCanvas() {
        const container = document.querySelector('.canvas-container');
        if (!container || !this.canvas) return;
        
        const dpr = window.devicePixelRatio || 1;
        
        // Получаем реальные размеры контейнера
        const rect = container.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;
        
        // Устанавливаем внутренние размеры canvas с учетом DPI
        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        
        // Устанавливаем видимые CSS размеры
        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';
        
        // Применяем DPI scaling к контексту
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        
        // Auto-center after resize
        this.centerMap();
        
        console.log(`Canvas resized to: ${width}x${height} (${this.canvas.width}x${this.canvas.height} internal)`);
    }
    
    setupEventListeners() {
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.quickSave();
            } else if (e.ctrlKey && e.key === 'o') {
                e.preventDefault();
                this.quickLoad();
            } else if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
        
        // Header buttons
        document.getElementById('quickSaveBtn').addEventListener('click', () => this.quickSave());
        document.getElementById('quickLoadBtn').addEventListener('click', () => this.quickLoad());
        document.getElementById('roleToggleBtn').addEventListener('click', () => this.showRoleSelection());
        document.getElementById('mobileMenuToggle').addEventListener('click', () => this.toggleMobileMenu());
        
        // Floor buttons
        document.getElementById('floorList').addEventListener('click', (e) => {
            if (e.target.dataset.floor) {
                this.switchToFloor(parseInt(e.target.dataset.floor));
            }
        });
        
        document.getElementById('addFloorBtn').addEventListener('click', () => {
            if (this.userRole === 'admin' && this.isAuthenticated) {
                this.addFloor();
            } else {
                this.showNotification('error', 'Доступ запрещен', 'Требуются права администратора');
            }
        });
        
        document.getElementById('deleteFloorBtn').addEventListener('click', () => {
            if (this.userRole === 'admin' && this.isAuthenticated) {
                this.deleteCurrentFloor();
            } else {
                this.showNotification('error', 'Доступ запрещен', 'Требуются права администратора');
            }
        });
        
        // Mode buttons
        document.getElementById('modeButtons').addEventListener('click', (e) => {
            if (e.target.dataset.mode) {
                this.setMode(e.target.dataset.mode);
            }
        });
        
        // Node type buttons
        document.getElementById('nodeTypeButtons').addEventListener('click', (e) => {
            if (e.target.dataset.type) {
                this.setNodeType(e.target.dataset.type);
            }
        });
        
        // Zoom controls
        document.getElementById('zoomInBtn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOutBtn').addEventListener('click', () => this.zoomOut());
        document.getElementById('zoomResetBtn').addEventListener('click', () => this.resetZoom());
        document.getElementById('centerMapBtn').addEventListener('click', () => {
            this.centerMap(true);
            this.showNotification('info', '🎯 Карта центрирована', '');
        });
        
        // QR Scanner
        document.getElementById('qrScanBtn').addEventListener('click', () => this.openQRScanner());
        
        // Route planning
        document.getElementById('buildRouteBtn').addEventListener('click', () => this.buildRoute());
        document.getElementById('clearRouteBtn').addEventListener('click', () => this.clearRoute());
        
        // Voice navigation
        document.getElementById('voiceStartBtn').addEventListener('click', () => this.startVoiceNavigation());
        document.getElementById('voiceStopBtn').addEventListener('click', () => this.stopVoiceNavigation());
        document.getElementById('prevInstructionBtn').addEventListener('click', () => this.previousInstruction());
        document.getElementById('repeatInstructionBtn').addEventListener('click', () => this.repeatInstruction());
        document.getElementById('nextInstructionBtn').addEventListener('click', () => this.nextInstruction());
        
        // Voice settings
        document.getElementById('voiceSelect').addEventListener('change', (e) => {
            this.settings.voiceSettings.selectedVoice = e.target.value;
        });
        
        document.getElementById('rateSlider').addEventListener('input', (e) => {
            this.settings.voiceSettings.rate = parseFloat(e.target.value);
            document.getElementById('rateValue').textContent = e.target.value;
        });
        
        document.getElementById('pitchSlider').addEventListener('input', (e) => {
            this.settings.voiceSettings.pitch = parseFloat(e.target.value);
            document.getElementById('pitchValue').textContent = e.target.value;
        });
        
        document.getElementById('volumeSlider').addEventListener('input', (e) => {
            this.settings.voiceSettings.volume = parseFloat(e.target.value);
            document.getElementById('volumeValue').textContent = e.target.value;
        });
        
        // Grid controls
        document.getElementById('showGridCheckbox').addEventListener('change', (e) => {
            this.showGrid = e.target.checked;
            this.showNotification(
                'info',
                this.showGrid ? '📐 Сетка включена' : 'Сетка выключена', 
                ''
            );
        });
        
        document.getElementById('gridSizeSlider').addEventListener('input', (e) => {
            this.gridSize = parseInt(e.target.value);
            document.getElementById('gridSizeValue').textContent = this.gridSize;
        });
        
        document.getElementById('gridOpacitySlider').addEventListener('input', (e) => {
            const opacity = parseInt(e.target.value) / 100;
            this.gridColor = `rgba(200, 200, 200, ${opacity})`;
            document.getElementById('gridOpacityValue').textContent = `${e.target.value}%`;
        });
        
        document.getElementById('snapToGridCheckbox').addEventListener('change', (e) => {
            this.snapToGrid = e.target.checked;
            this.showNotification(
                'info',
                this.snapToGrid ? '🧢 Привязка к сетке включена' : 'Привязка к сетке выключена',
                ''
            );
        });
        
        // Distance settings
        document.getElementById('scaleRatioSlider').addEventListener('input', (e) => {
            this.scaleRatio = parseFloat(e.target.value);
            document.getElementById('scaleRatioValue').textContent = this.scaleRatio.toFixed(1);
            if (this.currentRoute.length > 0) {
                this.buildRoute(); // Пересчитать маршрут
            }
        });
        
        document.getElementById('walkSpeedSlider').addEventListener('input', (e) => {
            this.walkingSpeed = parseFloat(e.target.value);
            document.getElementById('walkSpeedValue').textContent = this.walkingSpeed.toFixed(1);
            if (this.currentRoute.length > 0) {
                this.buildRoute(); // Пересчитать время
            }
        });
        
        document.getElementById('stepIntervalInput')?.addEventListener('change', (e) => {
            this.settings.stepInterval = parseInt(e.target.value);
        });
        

        
        // Map management
        document.getElementById('saveMapBtn')?.addEventListener('click', () => this.saveMap());
        document.getElementById('loadMapBtn')?.addEventListener('click', () => this.loadMap());
        document.getElementById('clearAllBtn')?.addEventListener('click', () => this.confirmClearAll());
        document.getElementById('downloadReadmeBtn')?.addEventListener('click', () => this.downloadReadme());
        
        // Canvas interactions
        this.setupCanvasEventListeners();
        
        // Modal event listeners
        this.setupModalEventListeners();
    }
    
    setupCanvasEventListeners() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('click', (e) => {
            // Only handle click if not dragging
            if (!this.wasDragging) {
                this.handleCanvasClick(e);
            }
            this.wasDragging = false;
        });
        this.canvas.addEventListener('wheel', (e) => this.handleWheel(e));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));
        
        // Prevent context menu
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    setupModalEventListeners() {
        // Role selection
        document.getElementById('studentRoleBtn').addEventListener('click', () => this.selectRole('student'));
        document.getElementById('adminRoleBtn').addEventListener('click', () => this.selectRole('admin'));
        
        // Admin login
        document.getElementById('adminLoginBtn').addEventListener('click', () => this.adminLogin());
        document.getElementById('adminCancelBtn').addEventListener('click', () => this.selectRole('student'));
        document.getElementById('adminPasswordInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.adminLogin();
        });
        
        // QR Scanner
        document.getElementById('qrCloseBtn').addEventListener('click', () => this.closeQRScanner());
        
        // Node edit modal
        document.getElementById('nodeEditForm').addEventListener('submit', (e) => this.saveNodeEdit(e));
        document.getElementById('nodeEditCancelBtn').addEventListener('click', () => this.closeModal('nodeEditModal'));
        document.getElementById('nodeEditCloseBtn').addEventListener('click', () => this.closeModal('nodeEditModal'));
        
        // Confirmation modal
        document.getElementById('confirmYesBtn').addEventListener('click', () => this.confirmYes());
        document.getElementById('confirmNoBtn').addEventListener('click', () => this.confirmNo());
        
        // File input for map loading
        document.getElementById('mapFileInput').addEventListener('change', (e) => this.loadMapFromFile(e));
        
        // Close modals on backdrop click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal(modal.id);
                }
            });
        });
    }
    
    loadDefaultData() {
        // Clear existing data
        this.nodes.clear();
        this.connections.clear();
        
        // Floor 1 nodes
        const floor1Nodes = [
            { id: 'exit1', type: 'exit', name: 'Главный выход', info: 'Выход на ул. Угличская', floor: 1, x: 100, y: 200, qrCode: 'exit1' },
            { id: 'corridor1_1', type: 'corridor', name: 'Коридор главный', info: '1 этаж', floor: 1, x: 250, y: 200, qrCode: 'corridor1_1' },
            { id: 'room101', type: 'room', name: 'Кабинет 101', info: 'Математика', floor: 1, x: 400, y: 150, qrCode: 'room101' },
            { id: 'room102', type: 'room', name: 'Кабинет 102', info: 'Физика', floor: 1, x: 400, y: 250, qrCode: 'room102' },
            { id: 'stairs1_f1', type: 'stair', name: 'Лестница 1', info: 'На 2 этаж', floor: 1, connectsToFloor: 2, x: 550, y: 200, qrCode: 'stairs1_f1' }
        ];
        
        // Floor 2 nodes
        const floor2Nodes = [
            { id: 'corridor2_1', type: 'corridor', name: 'Коридор центральный', info: '2 этаж', floor: 2, x: 250, y: 200, qrCode: 'corridor2_1' },
            { id: 'room201', type: 'room', name: 'Кабинет 201', info: 'Русский язык', floor: 2, x: 400, y: 150, qrCode: 'room201' },
            { id: 'room202', type: 'room', name: 'Кабинет 202', info: 'Литература', floor: 2, x: 400, y: 250, qrCode: 'room202' },
            { id: 'stairs1_f2', type: 'stair', name: 'Лестница 1', info: 'На 1 и 3 этаж', floor: 2, x: 550, y: 200, qrCode: 'stairs1_f2' },
            { id: 'stairs2_f2', type: 'stair', name: 'Лестница 2', info: 'На 3 этаж', floor: 2, connectsToFloor: 3, x: 100, y: 200, qrCode: 'stairs2_f2' }
        ];
        
        // Floor 3 nodes
        const floor3Nodes = [
            { id: 'corridor3_1', type: 'corridor', name: 'Коридор верхний', info: '3 этаж', floor: 3, x: 250, y: 200, qrCode: 'corridor3_1' },
            { id: 'room301', type: 'room', name: 'Кабинет 301', info: 'Информатика', floor: 3, x: 400, y: 150, qrCode: 'room301' },
            { id: 'room302', type: 'room', name: 'Кабинет 302', info: 'Английский язык', floor: 3, x: 400, y: 250, qrCode: 'room302' },
            { id: 'stairs2_f3', type: 'stair', name: 'Лестница 2', info: 'На 2 этаж', floor: 3, connectsToFloor: 2, x: 100, y: 200, qrCode: 'stairs2_f3' }
        ];
        
        // Add all nodes
        [...floor1Nodes, ...floor2Nodes, ...floor3Nodes].forEach(node => {
            this.nodes.set(node.id, node);
        });
        
        // Connections
        const connections = [
            { from: 'exit1', to: 'corridor1_1' },
            { from: 'corridor1_1', to: 'room101' },
            { from: 'corridor1_1', to: 'room102' },
            { from: 'corridor1_1', to: 'stairs1_f1' },
            { from: 'stairs1_f2', to: 'corridor2_1' },
            { from: 'stairs2_f2', to: 'corridor2_1' },
            { from: 'corridor2_1', to: 'room201' },
            { from: 'corridor2_1', to: 'room202' },
            { from: 'stairs2_f3', to: 'corridor3_1' },
            { from: 'corridor3_1', to: 'room301' },
            { from: 'corridor3_1', to: 'room302' },
            { from: 'stairs1_f1', to: 'stairs1_f2' },
            { from: 'stairs2_f2', to: 'stairs2_f3' }
        ];
        
        connections.forEach(conn => {
            this.connections.add(`${conn.from}-${conn.to}`);
            this.connections.add(`${conn.to}-${conn.from}`);
        });
        
        // Update route selectors
        this.updateRouteSelectors();
        
        // Update floor buttons
        this.updateFloorButtons();
        
        console.log('Default data loaded');
    }
    
    initializeVoiceOptions() {
        const voiceSelect = document.getElementById('voiceSelect');
        const voices = this.speechSynthesis.getVoices();
        
        voiceSelect.innerHTML = '';
        
        voices.forEach((voice, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = `${voice.name} (${voice.lang})`;
            voiceSelect.appendChild(option);
        });
        
        // Set default Russian voice if available
        const russianVoice = voices.findIndex(voice => voice.lang.includes('ru'));
        if (russianVoice !== -1) {
            voiceSelect.value = russianVoice;
            this.settings.voiceSettings.selectedVoice = russianVoice;
        }
        
        // Listen for voice changes
        this.speechSynthesis.addEventListener('voiceschanged', () => {
            this.initializeVoiceOptions();
        });
    }
    
    showRoleSelection() {
        this.showModal('roleModal');
    }
    
    selectRole(role) {
        if (role === 'admin') {
            this.closeModal('roleModal');
            this.showModal('adminLoginModal');
            document.getElementById('adminPasswordInput').focus();
        } else {
            this.setRole('student');
            this.closeModal('roleModal');
            this.closeModal('adminLoginModal');
        }
    }
    
    adminLogin() {
        const password = document.getElementById('adminPasswordInput').value;
        if (password === this.settings.adminPassword) {
            this.setRole('admin');
            this.closeModal('adminLoginModal');
            this.showNotification('success', 'Вход выполнен', 'Добро пожаловать, администратор!');
        } else {
            this.showNotification('error', 'Ошибка входа', 'Неверный пароль');
            document.getElementById('adminPasswordInput').value = '';
            document.getElementById('adminPasswordInput').focus();
        }
    }
    
    setRole(role) {
        this.currentRole = role;
        this.userRole = role; // Для совместимости
        this.isLoggedIn = true;
        this.isAuthenticated = true;
        
        // Update UI
        document.getElementById('currentRoleText').textContent = 
            role === 'admin' ? 'Администратор' : 'Ученик';
        
        // Show/hide admin controls
        const adminElements = document.querySelectorAll('.admin-only');
        adminElements.forEach(el => {
            el.style.display = role === 'admin' ? 'block' : 'none';
        });
        
        // Update floor buttons to show/hide delete buttons
        this.updateFloorButtons();
        
        console.log(`Role set to: ${role}`);
    }
    
    toggleMobileMenu() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('open');
    }
    
    switchToFloor(floor) {
        if (!this.floors.includes(floor)) return;
        
        this.currentFloor = floor;
        
        // Update floor buttons
        this.updateFloorButtons();
        
        // Update floor indicator
        document.getElementById('currentFloorIndicator').textContent = floor;
        
        // Clear route if it exists
        this.clearRoute();
        
        // Center map on new floor with animation
        this.centerMap(true);
        
        this.showNotification('info', `Этаж ${floor}`, '');
        
        console.log(`Switched to floor ${floor}`);
    }
    
    setMode(mode) {
        console.log(`Setting mode to: ${mode}`);
        
        const protectedModes = ['add', 'edit', 'connect', 'delete', 'move'];
        
        if (protectedModes.includes(mode)) {
            if (this.userRole !== 'admin' || !this.isAuthenticated) {
                this.showNotification('error', '❗ Требуются права администратора', '');
                return;
            }
        }
        
        this.currentMode = mode;
        
        // Update buttons
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
        
        // Show/hide node type selector
        const nodeTypeGroup = document.querySelector('.node-type-group');
        if (nodeTypeGroup) {
            nodeTypeGroup.style.display = mode === 'add' ? 'block' : 'none';
        }
        
        // Reset states
        this.selectedNode = null;
        this.connectingFromNode = null;
        this.isDragging = false;
        
        // Change cursor
        const cursors = {
            'view': 'grab',
            'add': 'crosshair',
            'edit': 'pointer',
            'connect': 'pointer',
            'delete': 'pointer',
            'move': 'move'
        };
        this.canvas.style.cursor = cursors[mode] || 'default';
        
        // Notification
        const modeNames = {
            'view': 'Просмотр',
            'add': 'Добавление',
            'edit': 'Редактирование',
            'connect': 'Соединение',
            'delete': 'Удаление',
            'move': 'Перемещение'
        };
        this.showNotification('info', `Режим: ${modeNames[mode]}`, '');
    }
    
    setNodeType(type) {
        this.currentNodeType = type;
        
        // Update node type buttons
        document.querySelectorAll('.node-type-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.type === type) {
                btn.classList.add('active');
            }
        });
        
        console.log(`Node type set to: ${type}`);
    }
    
    updateCanvasCursor() {
        const container = document.getElementById('canvasContainer');
        
        switch (this.currentMode) {
            case 'view':
                container.style.cursor = 'grab';
                break;
            case 'add':
                container.style.cursor = 'crosshair';
                break;
            case 'edit':
            case 'delete':
                container.style.cursor = 'pointer';
                break;
            case 'connect':
                container.style.cursor = 'copy';
                break;
            case 'move':
                container.style.cursor = 'move';
                break;
            default:
                container.style.cursor = 'default';
        }
    }
    
    // Grid drawing method
    drawGrid() {
        if (!this.showGrid) return;
        
        this.ctx.save();
        
        // Рассчитываем видимую область
        const dpr = window.devicePixelRatio || 1;
        const canvasWidth = this.canvas.width / dpr / this.scale;
        const canvasHeight = this.canvas.height / dpr / this.scale;
        
        // Начальные координаты сетки с учётом панорамирования
        const startX = Math.floor(-this.panX / this.scale / this.gridSize) * this.gridSize;
        const startY = Math.floor(-this.panY / this.scale / this.gridSize) * this.gridSize;
        
        // Конечные координаты
        const endX = startX + canvasWidth + this.gridSize;
        const endY = startY + canvasHeight + this.gridSize;
        
        // Настройки линий сетки
        this.ctx.strokeStyle = this.gridColor;
        this.ctx.lineWidth = 1 / this.scale; // тонкие линии независимо от масштаба
        
        // Вертикальные линии
        for (let x = startX; x <= endX; x += this.gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, startY);
            this.ctx.lineTo(x, endY);
            this.ctx.stroke();
        }
        
        // Горизонтальные линии
        for (let y = startY; y <= endY; y += this.gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(startX, y);
            this.ctx.lineTo(endX, y);
            this.ctx.stroke();
        }
        
        // Рисуем координаты на пересечениях (каждые 100 пикселей)
        if (this.scale > 0.5) { // только при достаточном масштабе
            this.ctx.fillStyle = 'rgba(100, 100, 100, 0.5)';
            this.ctx.font = `${12 / this.scale}px Arial`;
            this.ctx.textAlign = 'left';
            this.ctx.textBaseline = 'top';
            
            for (let x = startX; x <= endX; x += this.gridSize * 2) {
                for (let y = startY; y <= endY; y += this.gridSize * 2) {
                    if (x % 100 === 0 && y % 100 === 0) {
                        this.ctx.fillText(`(${x},${y})`, x + 2, y + 2);
                    }
                }
            }
        }
        
        this.ctx.restore();
    }
    
    // Привязка к сетке
    snapCoordinates(x, y) {
        if (!this.snapToGrid) {
            return { x, y };
        }
        
        return {
            x: Math.round(x / this.gridSize) * this.gridSize,
            y: Math.round(y / this.gridSize) * this.gridSize
        };
    }
    
    // Canvas interaction handlers
    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseDownX = e.clientX - rect.left;
        this.mouseDownY = e.clientY - rect.top;
        this.wasDragging = false;
        
        const coords = this.getCanvasCoordinates(e.clientX, e.clientY);
        const clickedNode = this.getNodeAtPosition(coords.x, coords.y);
        
        if (this.currentMode === 'move' && clickedNode && this.userRole === 'admin') {
            this.selectedNode = clickedNode;
            this.isDragging = false; // Not panning, moving node
        } else if (this.currentMode === 'view') {
            this.isDragging = true;
            this.dragStart = { x: e.clientX, y: e.clientY };
            this.lastPanPoint = { x: this.panX, y: this.panY };
            document.getElementById('canvasContainer').style.cursor = 'grabbing';
        }
    }
    
    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const moveX = e.clientX - rect.left;
        const moveY = e.clientY - rect.top;
        
        // Check if drag threshold exceeded
        const dragDistance = Math.sqrt(
            Math.pow(moveX - this.mouseDownX, 2) + 
            Math.pow(moveY - this.mouseDownY, 2)
        );
        
        if (dragDistance > this.dragThreshold) {
            this.wasDragging = true;
        }
        
        // Pan the map in view mode
        if (this.isDragging && this.currentMode === 'view') {
            const deltaX = e.clientX - this.dragStart.x;
            const deltaY = e.clientY - this.dragStart.y;
            
            this.panX = this.lastPanPoint.x + deltaX;
            this.panY = this.lastPanPoint.y + deltaY;
            this.offsetX = this.panX; // Keep for compatibility
            this.offsetY = this.panY; // Keep for compatibility
        }
        
        // Move node in move mode
        if (this.selectedNode && this.currentMode === 'move') {
            const coords = this.getCanvasCoordinates(e.clientX, e.clientY);
            const snapped = this.snapCoordinates(coords.x, coords.y);
            this.selectedNode.x = snapped.x;
            this.selectedNode.y = snapped.y;
            this.wasDragging = true;
        }
    }
    
    handleMouseUp(e) {
        if (this.isDragging) {
            this.isDragging = false;
        }
        
        if (this.selectedNode && this.currentMode === 'move' && this.wasDragging) {
            this.showNotification('success', 'Узел перемещен', `Узел "${this.selectedNode.name}" перемещён`);
            this.selectedNode = null;
        }
        
        document.getElementById('canvasContainer').style.cursor = this.currentMode === 'view' ? 'grab' : 'default';
        this.updateCanvasCursor();
    }
    
    handleWheel(e) {
        e.preventDefault();
        
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        // Zoom factor
        const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
        const newScale = Math.max(0.1, Math.min(3, this.scale * zoomFactor));
        
        if (newScale !== this.scale) {
            // Zoom towards mouse position
            const worldPos = this.screenToWorld(mouseX, mouseY);
            
            this.scale = newScale;
            
            const newWorldPos = this.screenToWorld(mouseX, mouseY);
            this.panX += (worldPos.x - newWorldPos.x) * this.scale;
            this.panY += (worldPos.y - newWorldPos.y) * this.scale;
            this.offsetX = this.panX; // Keep for compatibility
            this.offsetY = this.panY; // Keep for compatibility
            
            this.updateZoomIndicator();
            this.render();
        }
    }
    
    // Touch handlers for mobile support
    handleTouchStart(e) {
        e.preventDefault();
        
        if (e.touches.length === 1) {
            // Single touch - treat as mouse down
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;
            
            this.touchStartTime = Date.now();
            this.handleMouseDown({ clientX: touch.clientX, clientY: touch.clientY });
        } else if (e.touches.length === 2) {
            // Two touches - prepare for pinch zoom
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            
            const dx = touch1.clientX - touch2.clientX;
            const dy = touch1.clientY - touch2.clientY;
            this.lastTouchDistance = Math.sqrt(dx * dx + dy * dy);
        }
    }
    
    handleTouchMove(e) {
        e.preventDefault();
        
        if (e.touches.length === 1) {
            // Single touch - treat as mouse move
            const touch = e.touches[0];
            this.handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
        } else if (e.touches.length === 2) {
            // Two touches - pinch zoom
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            
            const dx = touch1.clientX - touch2.clientX;
            const dy = touch1.clientY - touch2.clientY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (this.lastTouchDistance > 0) {
                const zoomFactor = distance / this.lastTouchDistance;
                const newScale = Math.max(0.1, Math.min(3, this.scale * zoomFactor));
                
                if (newScale !== this.scale) {
                    this.scale = newScale;
                    this.updateZoomIndicator();
                    this.render();
                }
            }
            
            this.lastTouchDistance = distance;
        }
    }
    
    handleTouchEnd(e) {
        e.preventDefault();
        
        if (e.touches.length === 0) {
            this.handleMouseUp(e);
            this.lastTouchDistance = 0;
        }
    }
    
    // Coordinate transformation
    screenToWorld(screenX, screenY) {
        return {
            x: (screenX - (this.panX || this.offsetX)) / this.scale,
            y: (screenY - (this.panY || this.offsetY)) / this.scale
        };
    }
    
    worldToScreen(worldX, worldY) {
        return {
            x: worldX * this.scale + (this.panX || this.offsetX),
            y: worldY * this.scale + (this.panY || this.offsetY)
        };
    }
    
    // Node operations
    addNode(x, y) {
        const coords = this.snapCoordinates(x, y);
        x = coords.x;
        y = coords.y;
        
        console.log(`Adding node at (${x}, ${y}), type: ${this.currentNodeType}, floor: ${this.currentFloor}`);
        
        // Generate unique ID
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 9);
        const id = `node_${timestamp}_${random}`;
        
        // Generate name based on type
        let name = '';
        switch(this.currentNodeType) {
            case 'room':
                const roomNumber = this.currentFloor * 100 + (this.getFloorNodeCount() + 1);
                name = `Кабинет ${roomNumber}`;
                break;
            case 'corridor':
                name = `Коридор ${this.currentFloor}-${this.getFloorNodeCount() + 1}`;
                break;
            case 'stair':
                name = `Лестница ${this.getFloorNodeCount() + 1}`;
                break;
            case 'exit':
                name = `Выход ${this.getFloorNodeCount() + 1}`;
                break;
            default:
                name = `Узел ${this.getFloorNodeCount() + 1}`;
        }
        
        // Create node object
        const node = {
            id: id,
            type: this.currentNodeType,
            name: name,
            info: '',
            floor: this.currentFloor,
            x: x,
            y: y,
            qrCode: id
        };
        
        // For stairs add connection to other floor
        if (this.currentNodeType === 'stair') {
            const targetFloor = this.currentFloor < this.floors.length 
                ? this.currentFloor + 1 
                : this.currentFloor - 1;
            node.connectsToFloor = targetFloor;
        }
        
        // Add to Map
        this.nodes.set(id, node);
        
        // Update selectors
        this.updateRouteSelectors();
        
        // Notification
        this.showNotification('success', `✅ Добавлен: ${name}`, '');
        
        console.log('Node added:', node);
    }
    
    getFloorNodeCount() {
        let count = 0;
        for (const [id, node] of this.nodes) {
            if (node.floor === this.currentFloor && node.type === this.currentNodeType) {
                count++;
            }
        }
        return count;
    }
    
    getDefaultNodeName(nodeType) {
        const typeNames = {
            room: 'Кабинет',
            stair: 'Лестница',
            corridor: 'Коридор',
            exit: 'Выход'
        };
        
        const sameTypeNodes = Array.from(this.nodes.values())
            .filter(node => node.type === nodeType && node.floor === this.currentFloor);
        const number = sameTypeNodes.length + 1;
        
        return `${typeNames[nodeType]} ${number}`;
    }
    
    getNextNodeNumber() {
        const sameTypeNodes = Array.from(this.nodes.values())
            .filter(node => node.type === this.currentNodeType && node.floor === this.currentFloor);
        return sameTypeNodes.length;
    }
    
    // Open edit modal for node
    openEditModal(node) {
        console.log('Opening edit modal for node:', node);
        
        // Fill form fields
        document.getElementById('nodeId').value = node.id;
        document.getElementById('nodeName').value = node.name;
        document.getElementById('nodeInfo').value = node.info || '';
        document.getElementById('nodeQR').value = node.qrCode || '';
        
        // Store current node for editing
        this.editingNode = node;
        
        // For stairs show floor selector
        const floorSelect = document.getElementById('nodeFloor');
        if (node.type === 'stair' && floorSelect) {
            const connectsToFloorGroup = document.getElementById('connectsToFloorGroup');
            if (connectsToFloorGroup) {
                connectsToFloorGroup.style.display = 'block';
            }
            floorSelect.value = node.connectsToFloor || '';
        } else {
            const connectsToFloorGroup = document.getElementById('connectsToFloorGroup');
            if (connectsToFloorGroup) {
                connectsToFloorGroup.style.display = 'none';
            }
        }
        
        // Show modal
        this.showModal('nodeEditModal');
    }
    
    editNode(node) {
        this.openEditModal(node);
    }
    
    saveNodeEdit(e) {
        e.preventDefault();
        
        const id = document.getElementById('nodeId').value;
        const node = this.nodes.get(id) || this.editingNode;
        
        if (!node) {
            this.showNotification('error', 'Ошибка: узел не найден', '');
            return;
        }
        
        const name = document.getElementById('nodeName').value.trim();
        const info = document.getElementById('nodeInfo').value.trim();
        const qrCode = document.getElementById('nodeQR').value.trim();
        
        if (!name) {
            this.showNotification('error', 'Название обязательно', '');
            return;
        }
        
        // Update node data
        node.name = name;
        node.info = info;
        node.qrCode = qrCode;
        
        const floorSelect = document.getElementById('nodeFloor');
        if (node.type === 'stair' && floorSelect && floorSelect.value) {
            node.connectsToFloor = parseInt(floorSelect.value);
        }
        
        // Update selectors
        this.updateRouteSelectors();
        
        // Close modal
        this.closeEditModal();
        
        this.showNotification('success', `✅ Изменения сохранены: ${node.name}`, '');
        
        console.log('Node updated:', node);
        
        this.editingNode = null;
    }
    
    closeEditModal() {
        this.closeModal('nodeEditModal');
    }
    
    // Create connection between nodes
    createConnection(node1, node2) {
        // Check if connection already exists
        const existingConnection = Array.from(this.connections).find(conn => 
            (conn === `${node1.id}-${node2.id}`) ||
            (conn === `${node2.id}-${node1.id}`)
        );
        
        if (existingConnection) {
            this.showNotification('warning', 'Связь уже существует', '');
            return;
        }
        
        // Create connection
        this.connections.add(`${node1.id}-${node2.id}`);
        this.connections.add(`${node2.id}-${node1.id}`);
        
        this.showNotification('success', `✅ Связь создана: ${node1.name} ↔ ${node2.name}`, '');
        
        console.log('Connection created:', { from: node1.id, to: node2.id });
    }
    
    connectNodes(fromNode, toNode) {
        this.createConnection(fromNode, toNode);
    }
    
    confirmDelete(node) {
        this.showConfirmation(
            'Подтверждение удаления',
            `Удалить узел "${node.name}"? Все связи с ним также будут удалены.`,
            () => this.deleteNode(node)
        );
    }
    
    deleteNode(node) {
        // Remove node
        this.nodes.delete(node.id);
        
        // Remove all connections with this node
        const newConnections = new Set();
        for (const conn of this.connections) {
            if (!conn.includes(node.id)) {
                newConnections.add(conn);
            }
        }
        this.connections = newConnections;
        
        // Update selectors
        this.updateRouteSelectors();
        
        // Reset selection
        if (this.selectedNode && this.selectedNode.id === node.id) {
            this.selectedNode = null;
        }
        
        this.showNotification('success', `🗑️ Удалено: ${node.name}`, '');
        
        console.log('Node deleted:', node.id);
    }
    
    // Canvas coordinates helper
    getCanvasCoordinates(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        return this.screenToWorld(x, y);
    }
    
    // Canvas click handler with proper mode handling
    handleCanvasClick(e) {
        const coords = this.getCanvasCoordinates(e.clientX, e.clientY);
        const clickedNode = this.getNodeAtPosition(coords.x, coords.y);
        
        console.log(`Canvas click at (${coords.x}, ${coords.y}), mode: ${this.currentMode}, node:`, clickedNode);
        
        // Check permissions for editing modes
        const editModes = ['add', 'edit', 'connect', 'delete', 'move'];
        if (editModes.includes(this.currentMode)) {
            if (this.userRole !== 'admin' || !this.isAuthenticated) {
                this.showNotification('error', 'Требуются права администратора', '');
                return;
            }
        }
        
        switch(this.currentMode) {
            case 'add':
                if (!clickedNode) {
                    this.addNode(coords.x, coords.y);
                } else {
                    this.showNotification('warning', 'Нельзя создать узел поверх существующего', '');
                }
                break;
                
            case 'edit':
                if (clickedNode) {
                    this.openEditModal(clickedNode);
                } else {
                    this.showNotification('info', 'Кликните на узел для редактирования', '');
                }
                break;
                
            case 'connect':
                if (clickedNode) {
                    if (!this.connectingFromNode) {
                        this.connectingFromNode = clickedNode;
                        this.showNotification('info', `Выбран узел: ${clickedNode.name}. Теперь выберите второй узел.`, '');
                    } else if (this.connectingFromNode.id === clickedNode.id) {
                        this.showNotification('warning', 'Нельзя соединить узел с самим собой', '');
                        this.connectingFromNode = null;
                    } else {
                        this.createConnection(this.connectingFromNode, clickedNode);
                        this.connectingFromNode = null;
                    }
                } else {
                    this.showNotification('info', 'Кликните на узел', '');
                }
                break;
                
            case 'delete':
                if (clickedNode) {
                    this.confirmDelete(clickedNode);
                } else {
                    this.showNotification('info', 'Кликните на узел для удаления', '');
                }
                break;
                
            case 'move':
                // Handled in mousedown/mousemove/mouseup
                break;
                
            case 'view':
            default:
                if (clickedNode) {
                    this.selectedNode = clickedNode;
                    this.showNotification('info', `Выбран: ${clickedNode.name}`, '');
                } else {
                    this.selectedNode = null;
                }
                break;
        }
    }
    

    
    // Вспомогательная функция для подтверждения действий
    confirmAction(message, callback) {
        this.showConfirmation('Подтверждение', message, callback);
    }

    getNodeAtPosition(x, y) {
        for (const node of this.nodes.values()) {
            if (node.floor !== this.currentFloor) continue;
            
            const nodeConfig = this.nodeTypes[node.type];
            const distance = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
            
            if (distance <= nodeConfig.size / 2) {
                return node;
            }
        }
        return null;
    }
    
    // Zoom controls
    zoomIn() {
        const newScale = Math.min(3, this.scale * 1.2);
        if (newScale !== this.scale) {
            this.scale = newScale;
            this.updateZoomIndicator();
            this.render();
        }
    }
    
    zoomOut() {
        const newScale = Math.max(0.1, this.scale / 1.2);
        if (newScale !== this.scale) {
            this.scale = newScale;
            this.updateZoomIndicator();
            this.render();
        }
    }
    
    resetZoom() {
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.panX = 0;
        this.panY = 0;
        this.updateZoomIndicator();
        this.centerMap();
    }
    
    centerMap(animated = false) {
        // Get all nodes for current floor
        const currentFloorNodes = [];
        for (const [id, node] of this.nodes) {
            if (node.floor === this.currentFloor) {
                currentFloorNodes.push(node);
            }
        }
        
        const container = document.querySelector('.canvas-container');
        const containerWidth = container.offsetWidth;
        const containerHeight = container.offsetHeight;
        
        if (currentFloorNodes.length === 0) {
            // If no nodes, center on 0,0
            this.panX = containerWidth / 2;
            this.panY = containerHeight / 2;
            this.offsetX = this.panX;
            this.offsetY = this.panY;
            return;
        }
        
        // Calculate bounding box
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        
        currentFloorNodes.forEach(node => {
            minX = Math.min(minX, node.x);
            maxX = Math.max(maxX, node.x);
            minY = Math.min(minY, node.y);
            maxY = Math.max(maxY, node.y);
        });
        
        // Center of all nodes
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        
        // Target coordinates for pan
        const targetPanX = containerWidth / 2 - centerX * this.scale;
        const targetPanY = containerHeight / 2 - centerY * this.scale;
        
        if (animated) {
            // Smooth animation
            const startPanX = this.panX;
            const startPanY = this.panY;
            const duration = 300; // ms
            const startTime = Date.now();
            
            const animate = () => {
                const elapsed = Date.now() - startTime;
                const progress = Math.min(elapsed / duration, 1);
                
                // Ease-out function
                const easeOut = 1 - Math.pow(1 - progress, 3);
                
                this.panX = startPanX + (targetPanX - startPanX) * easeOut;
                this.panY = startPanY + (targetPanY - startPanY) * easeOut;
                this.offsetX = this.panX;
                this.offsetY = this.panY;
                
                if (progress < 1) {
                    requestAnimationFrame(animate);
                }
            };
            
            animate();
        } else {
            // Instant centering
            this.panX = targetPanX;
            this.panY = targetPanY;
            this.offsetX = this.panX;
            this.offsetY = this.panY;
        }
        
        console.log(`Map centered on floor ${this.currentFloor}: center=(${centerX.toFixed(1)}, ${centerY.toFixed(1)})`);
    }
    
    calculateTravelTime(distanceMeters) {
        const timeSeconds = distanceMeters / this.walkingSpeed;
        const minutes = Math.floor(timeSeconds / 60);
        const seconds = Math.round(timeSeconds % 60);
        
        if (minutes > 0) {
            return `${minutes} мин ${seconds} сек`;
        }
        return `${seconds} сек`;
    }
    
    updateZoomIndicator() {
        const percentage = Math.round(this.scale * 100);
        document.getElementById('zoomIndicator').textContent = `${percentage}%`;
    }
    
    // Route planning
    updateRouteSelectors() {
        const fromSelect = document.getElementById('routeFromSelect');
        const toSelect = document.getElementById('routeToSelect');
        
        // Clear existing options
        fromSelect.innerHTML = '<option value="">Выберите точку</option>';
        toSelect.innerHTML = '<option value="">Выберите точку</option>';
        
        // Add nodes
        for (const node of this.nodes.values()) {
            const option1 = document.createElement('option');
            option1.value = node.id;
            option1.textContent = `${node.name} (${node.floor} этаж)`;
            fromSelect.appendChild(option1);
            
            const option2 = document.createElement('option');
            option2.value = node.id;
            option2.textContent = `${node.name} (${node.floor} этаж)`;
            toSelect.appendChild(option2);
        }
    }
    
    buildRoute() {
        const fromId = document.getElementById('routeFromSelect').value;
        const toId = document.getElementById('routeToSelect').value;
        
        if (!fromId || !toId) {
            this.showNotification('warning', 'Выберите точки', 'Необходимо выбрать начальную и конечную точки');
            return;
        }
        
        if (fromId === toId) {
            this.showNotification('warning', 'Одинаковые точки', 'Начальная и конечная точки должны отличаться');
            return;
        }
        
        const route = this.findRoute(fromId, toId);
        
        if (route.length === 0) {
            this.showNotification('error', 'Маршрут не найден', 'Не удалось построить маршрут между выбранными точками');
            return;
        }
        
        this.route = route;
        this.currentRoute = route;
        
        // Center map with animation after building route
        if (this.currentRoute.length > 0) {
            this.centerMap(true);
        }
        
        // Рассчитываем общее расстояние
        let totalDistance = 0;
        for (let i = 0; i < this.currentRoute.length - 1; i++) {
            const node1 = this.nodes.get(this.currentRoute[i]);
            const node2 = this.nodes.get(this.currentRoute[i + 1]);
            if (node1 && node2) {
                const dx = node2.x - node1.x;
                const dy = node2.y - node1.y;
                const pixelDist = Math.sqrt(dx * dx + dy * dy);
                totalDistance += pixelDist / this.scaleRatio;
            }
        }
        
        this.routeDistance = totalDistance;
        this.generateVoiceInstructions();
        
        // Отображаем информацию
        const routeInfo = document.getElementById('routeInfo');
        if (routeInfo) {
            const travelTime = this.calculateTravelTime(totalDistance);
            routeInfo.innerHTML = `
                <div style="padding: 12px; background: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                    <div style="font-size: 14px; color: #666; margin-bottom: 4px;">📍 Маршрут построен</div>
                    <div style="font-size: 18px; font-weight: bold; color: #21808d; margin-bottom: 4px;">
                        ${totalDistance.toFixed(1)} м
                    </div>
                    <div style="font-size: 16px; color: #e67e22;">
                        ⏱️ ${travelTime}
                    </div>
                </div>
            `;
            routeInfo.style.display = 'block';
        }
        
        // Show route distance in status bar
        document.getElementById('routeDistance').style.display = 'block';
        document.getElementById('routeDistanceValue').textContent = `${Math.round(totalDistance)}м`;
        
        // Switch to the floor of the first node
        const firstNode = this.nodes.get(route[0]);
        if (firstNode && firstNode.floor !== this.currentFloor) {
            this.switchToFloor(firstNode.floor);
        }
        
        // Центрируем карту
        this.centerMap();
        
        this.render();
        
        this.showNotification(
            'success',
            'Маршрут построен',
            `Маршрут построен: ${totalDistance.toFixed(1)} м (${this.calculateTravelTime(totalDistance)})`
        );
    }
    
    findRoute(fromId, toId) {
        // Dijkstra's algorithm
        const distances = new Map();
        const previous = new Map();
        const unvisited = new Set();
        
        // Initialize
        for (const node of this.nodes.values()) {
            distances.set(node.id, Infinity);
            previous.set(node.id, null);
            unvisited.add(node.id);
        }
        
        distances.set(fromId, 0);
        
        while (unvisited.size > 0) {
            // Find unvisited node with minimum distance
            let current = null;
            let minDistance = Infinity;
            
            for (const nodeId of unvisited) {
                if (distances.get(nodeId) < minDistance) {
                    minDistance = distances.get(nodeId);
                    current = nodeId;
                }
            }
            
            if (current === null || distances.get(current) === Infinity) break;
            
            unvisited.delete(current);
            
            if (current === toId) break;
            
            // Check neighbors
            for (const connection of this.connections) {
                const [from, to] = connection.split('-');
                
                if (from === current && unvisited.has(to)) {
                    const currentNode = this.nodes.get(current);
                    const neighborNode = this.nodes.get(to);
                    
                    if (currentNode && neighborNode) {
                        const distance = this.calculateDistance(currentNode, neighborNode);
                        const totalDistance = distances.get(current) + distance;
                        
                        if (totalDistance < distances.get(to)) {
                            distances.set(to, totalDistance);
                            previous.set(to, current);
                        }
                    }
                }
            }
        }
        
        // Reconstruct path
        const path = [];
        let current = toId;
        
        while (current !== null) {
            path.unshift(current);
            current = previous.get(current);
        }
        
        return path.length > 1 && path[0] === fromId ? path : [];
    }
    
    calculateDistance(node1, node2) {
        // If nodes are on different floors, add stair penalty
        let distance = Math.sqrt((node1.x - node2.x) ** 2 + (node1.y - node2.y) ** 2);
        
        if (node1.floor !== node2.floor) {
            distance += 50; // Stair penalty
        }
        
        return distance;
    }
    
    calculateRouteDistance() {
        this.routeDistance = 0;
        
        for (let i = 0; i < this.currentRoute.length - 1; i++) {
            const node1 = this.nodes.get(this.currentRoute[i]);
            const node2 = this.nodes.get(this.currentRoute[i + 1]);
            
            if (node1 && node2) {
                const dx = node2.x - node1.x;
                const dy = node2.y - node1.y;
                const pixelDist = Math.sqrt(dx * dx + dy * dy);
                this.routeDistance += pixelDist / this.scaleRatio;
            }
        }
    }
    
    clearRoute() {
        this.route = [];
        this.currentRoute = [];
        this.routeDistance = 0;
        this.voiceInstructions = [];
        this.currentInstructionIndex = 0;
        
        // Hide route distance
        document.getElementById('routeDistance').style.display = 'none';
        
        // Hide route info
        const routeInfo = document.getElementById('routeInfo');
        if (routeInfo) {
            routeInfo.style.display = 'none';
        }
        
        // Reset selectors
        document.getElementById('routeFromSelect').value = '';
        document.getElementById('routeToSelect').value = '';
        
        // Stop voice navigation
        this.stopVoiceNavigation();
        
        this.render();
    }
    
    // Voice navigation
    generateVoiceInstructions() {
        this.voiceInstructions = [];
        
        if (this.route.length < 2) return;
        
        for (let i = 0; i < this.route.length - 1; i++) {
            const fromNode = this.nodes.get(this.route[i]);
            const toNode = this.nodes.get(this.route[i + 1]);
            
            if (fromNode && toNode) {
                const distance = Math.round(this.calculateDistance(fromNode, toNode) / this.settings.scaleRatio);
                let instruction = '';
                
                if (i === 0) {
                    instruction = `Начните движение от ${fromNode.name}`;
                }
                
                if (fromNode.floor !== toNode.floor) {
                    if (fromNode.type === 'stair' || toNode.type === 'stair') {
                        const direction = toNode.floor > fromNode.floor ? 'вверх' : 'вниз';
                        instruction += ` Поднимитесь ${direction} по лестнице на ${toNode.floor} этаж`;
                    }
                } else {
                    instruction += ` Пройдите ${distance} метров до ${toNode.name}`;
                }
                
                if (i === this.route.length - 2) {
                    instruction += ' Вы достигли цели';
                }
                
                this.voiceInstructions.push(instruction);
            }
        }
        
        console.log('Voice instructions generated:', this.voiceInstructions);
    }
    
    startVoiceNavigation() {
        if (this.voiceInstructions.length === 0) {
            this.showNotification('warning', 'Нет маршрута', 'Сначала постройте маршрут');
            return;
        }
        
        this.isVoiceNavigationActive = true;
        this.currentInstructionIndex = 0;
        
        // Update button states
        document.getElementById('voiceStartBtn').disabled = true;
        document.getElementById('voiceStopBtn').disabled = false;
        document.getElementById('prevInstructionBtn').disabled = false;
        document.getElementById('repeatInstructionBtn').disabled = false;
        document.getElementById('nextInstructionBtn').disabled = false;
        
        this.speakCurrentInstruction();
        
        this.showNotification('info', 'Голосовая навигация', 'Навигация запущена');
    }
    
    stopVoiceNavigation() {
        this.isVoiceNavigationActive = false;
        
        // Stop current speech
        this.speechSynthesis.cancel();
        
        // Update button states
        document.getElementById('voiceStartBtn').disabled = false;
        document.getElementById('voiceStopBtn').disabled = true;
        document.getElementById('prevInstructionBtn').disabled = true;
        document.getElementById('repeatInstructionBtn').disabled = true;
        document.getElementById('nextInstructionBtn').disabled = true;
        
        // Hide subtitles
        document.getElementById('subtitles').style.display = 'none';
    }
    
    previousInstruction() {
        if (this.currentInstructionIndex > 0) {
            this.currentInstructionIndex--;
            this.speakCurrentInstruction();
        }
    }
    
    nextInstruction() {
        if (this.currentInstructionIndex < this.voiceInstructions.length - 1) {
            this.currentInstructionIndex++;
            this.speakCurrentInstruction();
        }
    }
    
    repeatInstruction() {
        this.speakCurrentInstruction();
    }
    
    speakCurrentInstruction() {
        if (!this.isVoiceNavigationActive || this.voiceInstructions.length === 0) return;
        
        const instruction = this.voiceInstructions[this.currentInstructionIndex];
        
        // Stop current speech
        this.speechSynthesis.cancel();
        
        // Create utterance
        this.currentUtterance = new SpeechSynthesisUtterance(instruction);
        
        // Set voice settings
        const voices = this.speechSynthesis.getVoices();
        if (this.settings.voiceSettings.selectedVoice !== null && voices[this.settings.voiceSettings.selectedVoice]) {
            this.currentUtterance.voice = voices[this.settings.voiceSettings.selectedVoice];
        }
        
        this.currentUtterance.rate = this.settings.voiceSettings.rate;
        this.currentUtterance.pitch = this.settings.voiceSettings.pitch;
        this.currentUtterance.volume = this.settings.voiceSettings.volume;
        
        // Show subtitles
        const subtitles = document.getElementById('subtitles');
        subtitles.textContent = instruction;
        subtitles.style.display = 'block';
        
        // Speak
        this.speechSynthesis.speak(this.currentUtterance);
        
        console.log('Speaking:', instruction);
    }
    
    // QR Scanner
    openQRScanner() {
        this.showModal('qrModal');
        
        if (!this.qrScanner) {
            this.qrScanner = new Html5Qrcode('qrReader');
        }
        
        // Start scanning
        this.qrScanner.start(
            { facingMode: 'environment' },
            {
                fps: 10,
                qrbox: { width: 250, height: 250 }
            },
            (decodedText, decodedResult) => {
                this.handleQRScan(decodedText);
            },
            (errorMessage) => {
                // Handle scan errors silently
            }
        ).catch(err => {
            console.error('Error starting QR scanner:', err);
            this.showNotification('error', 'Ошибка камеры', 'Не удалось запустить камеру');
        });
    }
    
    closeQRScanner() {
        if (this.qrScanner) {
            this.qrScanner.stop().then(() => {
                console.log('QR Scanner stopped');
            }).catch(err => {
                console.error('Error stopping QR scanner:', err);
            });
        }
        
        this.closeModal('qrModal');
    }
    
    handleQRScan(qrCode) {
        // Find node with matching QR code
        let foundNode = null;
        for (const node of this.nodes.values()) {
            if (node.qrCode === qrCode) {
                foundNode = node;
                break;
            }
        }
        
        if (foundNode) {
            // Switch to node's floor
            this.switchToFloor(foundNode.floor);
            
            // Center view on node
            // Center view on found node
            this.selectedNode = foundNode;
            this.centerMap(true);
            
            this.render();
            
            this.closeQRScanner();
            
            this.showNotification('success', 'QR найден', `Переход к ${foundNode.name}`);
        } else {
            this.showNotification('error', 'QR не найден', 'Узел с таким QR-кодом не найден');
        }
    }
    

    
    // Map management
    quickSave() {
        const data = this.exportMapData();
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `school_map_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
        
        this.showNotification('success', 'Карта сохранена', 'Файл загружен на устройство');
    }
    
    quickLoad() {
        document.getElementById('mapFileInput').click();
    }
    
    saveMap() {
        this.quickSave();
    }
    
    loadMap() {
        this.quickLoad();
    }
    
    loadMapFromFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                this.importMapData(data);
                this.showNotification('success', 'Карта загружена', 'Данные успешно импортированы');
            } catch (error) {
                console.error('Error loading map:', error);
                this.showNotification('error', 'Ошибка загрузки', 'Неверный формат файла');
            }
        };
        
        reader.readAsText(file);
    }
    
    exportMapData() {
        return {
            version: '1.0',
            floors: Array.from(this.floors),
            nodes: Array.from(this.nodes.entries()),
            connections: Array.from(this.connections),
            settings: {
                scaleRatio: this.scaleRatio,
                walkingSpeed: this.walkingSpeed,
                gridSize: this.gridSize,
                showGrid: this.showGrid,
                snapToGrid: this.snapToGrid,
                ...this.settings
            },
            exportDate: new Date().toISOString()
        };
    }
    
    importMapData(data) {
        if (!data.version || !data.nodes || !data.connections) {
            throw new Error('Invalid map data format');
        }
        
        // Clear current data
        this.nodes.clear();
        this.connections.clear();
        
        // Import floors
        if (data.floors) {
            this.floors = data.floors;
        }
        
        // Import nodes
        data.nodes.forEach(([id, node]) => {
            this.nodes.set(id, node);
        });
        
        // Import connections
        data.connections.forEach(conn => {
            this.connections.add(conn);
        });
        
        // Import settings
        if (data.settings) {
            this.settings = { ...this.settings, ...data.settings };
            this.scaleRatio = data.settings.scaleRatio || 5;
            this.walkingSpeed = data.settings.walkingSpeed || 1.2;
            this.gridSize = data.settings.gridSize || 50;
            this.showGrid = data.settings.showGrid || false;
            this.snapToGrid = data.settings.snapToGrid || false;
            
            // Обновить UI
            document.getElementById('gridSizeSlider').value = this.gridSize;
            document.getElementById('gridSizeValue').textContent = this.gridSize;
            document.getElementById('showGridCheckbox').checked = this.showGrid;
            document.getElementById('snapToGridCheckbox').checked = this.snapToGrid;
            document.getElementById('scaleRatioSlider').value = this.scaleRatio;
            document.getElementById('scaleRatioValue').textContent = this.scaleRatio.toFixed(1);
            document.getElementById('walkSpeedSlider').value = this.walkingSpeed;
            document.getElementById('walkSpeedValue').textContent = this.walkingSpeed.toFixed(1);
        }
        
        // Update UI
        this.updateRouteSelectors();
        this.updateFloorButtons();
        this.switchToFloor(1);
    }
    
    confirmClearAll() {
        this.showConfirmation(
            'Очистить всё',
            'Вы уверены, что хотите удалить все узлы, связи и настройки? Это действие нельзя отменить.',
            () => {
                this.nodes.clear();
                this.connections.clear();
                this.route = [];
                this.routeDistance = 0;
                this.voiceInstructions = [];
                
                this.updateRouteSelectors();
                this.render();
                
                this.showNotification('success', 'Данные очищены', 'Все данные удалены');
            }
        );
    }
    
    downloadReadme() {
        const readme = `# Навигация 1430 - Руководство пользователя

## Описание
Приложение для внутришкольной навигации ГБОУ Школа №1430

## Возможности

### Для учеников:
- Просмотр карты школы
- Планирование маршрутов
- Голосовая навигация
- QR-сканирование

### Для администраторов:
- Редактирование карты
- Управление узлами и связями
- Загрузка фоновых изображений
- Экспорт/импорт данных

## Управление

### Навигация по карте:
- Перетаскивание мышью - панорамирование
- Колесо мыши - масштабирование
- Кнопки этажей - переключение между этажами

### Планирование маршрута:
1. Выберите начальную точку
2. Выберите конечную точку
3. Нажмите "Построить"

### Голосовая навигация:
1. Постройте маршрут
2. Нажмите "Старт" в разделе голосовой навигации
3. Используйте кнопки для навигации по инструкциям

### QR-сканирование:
1. Нажмите кнопку "Сканировать QR"
2. Наведите камеру на QR-код узла
3. Приложение автоматически перейдет к найденному узлу

## Горячие клавиши
- Ctrl+S - Быстрое сохранение
- Ctrl+O - Быстрая загрузка
- Esc - Закрыть модальные окна

## Техническая поддержка
Обращайтесь к администратору школы

---
Версия: 1.0
Дата создания: ${new Date().toLocaleDateString('ru-RU')}
`;
        
        const blob = new Blob([readme], { type: 'text/markdown; charset=utf-8' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Navigation_1430_README.md';
        a.click();
        
        URL.revokeObjectURL(url);
        
        this.showNotification('success', 'README загружен', 'Руководство пользователя сохранено');
    }
    
    // Основная функция отрисовки
    render() {
        if (!this.ctx || !this.canvas) return;
        
        const dpr = window.devicePixelRatio || 1;
        
        // Clear entire canvas
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Apply DPI and transformations
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.ctx.save();
        this.ctx.translate(this.panX, this.panY);
        this.ctx.scale(this.scale, this.scale);
        
        // ПОРЯДОК ОТРИСОВКИ:
        
        // 1. СЕТКА (самый нижний слой, вместо фона)
        this.drawGrid();
        
        // 2. Связи
        this.connections.forEach(conn => this.drawConnection(conn));
        
        // 3. Маршрут
        this.drawRoute();
        
        // 4. УЗЛЫ (самый верхний)
        for (const [id, node] of this.nodes) {
            if (node.floor === this.currentFloor) {
                this.drawNode(node);
            }
        }
        
        // 5. Highlights for selected/connecting nodes (on top of everything)
        if (this.connectingFromNode && this.connectingFromNode.floor === this.currentFloor) {
            this.ctx.strokeStyle = '#f39c12';
            this.ctx.lineWidth = 4;
            this.ctx.setLineDash([5, 5]);
            const size = this.getNodeSize(this.connectingFromNode) + 10;
            this.ctx.strokeRect(
                this.connectingFromNode.x - size/2,
                this.connectingFromNode.y - size/2,
                size, size
            );
            this.ctx.setLineDash([]);
        }
        
        this.ctx.restore();
    }
    
    startRenderLoop() {
        const renderFrame = () => {
            this.render();
            requestAnimationFrame(renderFrame);
        };
        renderFrame();
    }
    
    // Sync panX/panY with offsetX/offsetY for compatibility
    syncPanOffset() {
        this.panX = this.panX || this.offsetX || 0;
        this.panY = this.panY || this.offsetY || 0;
        this.offsetX = this.panX;
        this.offsetY = this.panY;
    }
    

    
    // Синхронная функция отрисовки (сохраняем для совместимости)
    draw() {
    }
    
    // Вспомогательная функция для получения размера узла
    getNodeSize(node) {
        const sizes = {
            'room': 60,
            'corridor': 80,
            'stair': 50,
            'exit': 50
        };
        return sizes[node.type] || 60;
    }
    
    // Метод getNodeColor() - цвета узлов
    getNodeColor(node) {
        const colors = {
            'room': '#0066B3',      // синий
            'corridor': '#9b59b6',  // фиолетовый
            'stair': '#2ecc71',     // зелёный
            'exit': '#e74c3c'       // красный
        };
        return colors[node.type] || '#0066B3';
    }
    
    // Метод getNodeIcon() - иконки для типов
    getNodeIcon(type) {
        const icons = {
            'room': '🚪',
            'corridor': '🚶',
            'stair': '🪜',
            'exit': '🚪'
        };
        return icons[type] || '📍';
    }
    
    // Отдельные функции для отрисовки отдельных элементов
    drawConnection(connectionString) {
        const [fromId, toId] = connectionString.split('-');
        const fromNode = this.nodes.get(fromId);
        const toNode = this.nodes.get(toId);
        
        if (fromNode && toNode && fromNode.floor === this.currentFloor && toNode.floor === this.currentFloor) {
            this.ctx.strokeStyle = '#666';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(fromNode.x, fromNode.y);
            this.ctx.lineTo(toNode.x, toNode.y);
            this.ctx.stroke();
        }
    }
    
    drawBackground() {
        const floor = this.currentFloor;
        const img = this.backgroundImages.get(floor);
        
        if (!img || !img.complete) {
            // No background or image not loaded
            return;
        }
        
        this.ctx.save();
        
        // Set transparency
        this.ctx.globalAlpha = this.settings.backgroundOpacity;
        
        // Draw image, scaling it for the map
        // Option 1: stretch to entire visible canvas
        const canvasWidth = this.canvas.width / (window.devicePixelRatio || 1) / this.scale;
        const canvasHeight = this.canvas.height / (window.devicePixelRatio || 1) / this.scale;
        
        // Draw from (0,0) considering map scale
        // Or center the image:
        const scale = Math.min(canvasWidth / img.width, canvasHeight / img.height);
        const width = img.width * scale;
        const height = img.height * scale;
        const x = (canvasWidth - width) / 2;
        const y = (canvasHeight - height) / 2;
        
        this.ctx.drawImage(img, x, y, width, height);
        
        // Restore transparency
        this.ctx.globalAlpha = 1.0;
        
        this.ctx.restore();
        
        console.log(`Background drawn for floor ${floor}`);
    }
    
    drawRoute() {
        if (!this.currentRoute || this.currentRoute.length < 2) return;
        
        this.ctx.save();
        
        // Рисуем каждый сегмент с градиентом
        for (let i = 0; i < this.currentRoute.length - 1; i++) {
            const node1 = this.nodes.get(this.currentRoute[i]);
            const node2 = this.nodes.get(this.currentRoute[i + 1]);
            
            if (!node1 || !node2) continue;
            if (node1.floor !== node2.floor) continue;
            if (node1.floor !== this.currentFloor) continue;
            
            // Размеры узлов
            const size1 = this.getNodeSize(node1) / 2;
            const size2 = this.getNodeSize(node2) / 2;
            
            // Вектор направления
            const dx = node2.x - node1.x;
            const dy = node2.y - node1.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance === 0) continue;
            
            // Нормализованный вектор
            const nx = dx / distance;
            const ny = dy / distance;
            
            // УКОРАЧИВАЕМ ЛИНИЮ, чтобы она не заходила внутрь узлов
            const inset = 5; // дополнительный отступ
            const x1 = node1.x + nx * (size1 + inset);
            const y1 = node1.y + ny * (size1 + inset);
            const x2 = node2.x - nx * (size2 + inset);
            const y2 = node2.y - ny * (size2 + inset);
            
            // Расстояние в метрах
            const distanceMeters = (distance / (this.scaleRatio || 5));
            
            // Создаём градиент
            const gradient = this.ctx.createLinearGradient(x1, y1, x2, y2);
            
            if (distanceMeters < 5) {
                gradient.addColorStop(0, '#2ecc71');
                gradient.addColorStop(1, '#27ae60');
            } else if (distanceMeters < 15) {
                gradient.addColorStop(0, '#f9d423');
                gradient.addColorStop(1, '#ff4e50');
            } else if (distanceMeters < 30) {
                gradient.addColorStop(0, '#ffa751');
                gradient.addColorStop(1, '#ff5858');
            } else {
                gradient.addColorStop(0, '#e74c3c');
                gradient.addColorStop(1, '#8e44ad');
            }
            
            // Рисуем сегмент
            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 6; // Немного уже, чтобы не закрывать узлы
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
            
            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(x2, y2);
            this.ctx.stroke();
        }
        
        // Маркеры начала и конца (поверх линий, но ПОД узлами)
        const startNode = this.nodes.get(this.currentRoute[0]);
        const endNode = this.nodes.get(this.currentRoute[this.currentRoute.length - 1]);
        
        // Эти маркеры будут видны только если узлы на другом этаже
        // Основные узлы перерисуются поверх в следующем цикле render()
        
        this.ctx.restore();
    }
    
    drawStepMarkers(fromNode, toNode, stepNumber) {
        if (fromNode.floor !== this.currentFloor) return;
        
        const distance = this.calculateDistance(fromNode, toNode) / this.settings.scaleRatio;
        
        if (distance >= this.settings.stepInterval) {
            const steps = Math.floor(distance / this.settings.stepInterval);
            
            for (let i = 1; i <= steps; i++) {
                const t = (i * this.settings.stepInterval) / distance;
                const x = fromNode.x + (toNode.x - fromNode.x) * t;
                const y = fromNode.y + (toNode.y - fromNode.y) * t;
                
                // Draw step marker
                this.ctx.save();
                this.ctx.fillStyle = '#fff';
                this.ctx.strokeStyle = '#333';
                this.ctx.lineWidth = 2;
                
                this.ctx.beginPath();
                this.ctx.arc(x, y, 12, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.stroke();
                
                // Draw step number
                this.ctx.fillStyle = '#333';
                this.ctx.font = 'bold 10px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText((stepNumber + i - 1).toString(), x, y);
                
                this.ctx.restore();
            }
        }
    }
    
    drawNode(node) {
        const size = this.getNodeSize(node);
        const color = this.getNodeColor(node);
        const isSelected = this.selectedNode && this.selectedNode.id === node.id;
        const isConnecting = this.connectingFromNode && this.connectingFromNode.id === node.id;
        const isInRoute = this.route.includes(node.id);
        
        this.ctx.save();
        
        // Основной круг узла
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(node.x, node.y, size / 2, 0, Math.PI * 2);
        this.ctx.fill();
        
        // БЕЛАЯ ОБВОДКА для контраста с маршрутом
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
        
        // Дополнительная обводка для выделенных узлов
        if (isSelected || isConnecting) {
            this.ctx.strokeStyle = '#f39c12';
            this.ctx.lineWidth = 5;
            this.ctx.stroke();
        } else if (isInRoute) {
            this.ctx.strokeStyle = '#ffff00';
            this.ctx.lineWidth = 4;
            this.ctx.stroke();
        }
        
        // Тень для объёма
        this.ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        this.ctx.shadowBlur = 4;
        this.ctx.shadowOffsetX = 2;
        this.ctx.shadowOffsetY = 2;
        
        // Повторная заливка для применения тени
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(node.x, node.y, size / 2, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        
        // Сброс тени
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        this.ctx.shadowOffsetX = 0;
        this.ctx.shadowOffsetY = 0;
        
        // Иконка внутри узла
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = `${size * 0.5}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        const icon = this.getNodeIcon(node.type);
        this.ctx.fillText(icon, node.x, node.y);
        
        // Название узла под кругом
        this.ctx.fillStyle = '#1f2121';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'top';
        this.ctx.fillText(node.name, node.x, node.y + size / 2 + 5);
        
        this.ctx.restore();
    }
    
    drawBackground(ctx) {
        const background = this.backgroundImages.get(this.currentFloor);
        if (!background || !background.image) return;
        
        ctx.save();
        ctx.globalAlpha = this.settings.backgroundOpacity;
        
        // Draw background image scaled to fit
        const img = background.image;
        const canvasWidth = this.canvas.width / this.scale;
        const canvasHeight = this.canvas.height / this.scale;
        
        ctx.drawImage(img, -this.offsetX / this.scale, -this.offsetY / this.scale, canvasWidth, canvasHeight);
        
        ctx.restore();
    }
    
    drawConnections(ctx) {
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 2;
        
        for (const connection of this.connections) {
            const [fromId, toId] = connection.split('-');
            const fromNode = this.nodes.get(fromId);
            const toNode = this.nodes.get(toId);
            
            if (fromNode && toNode && fromNode.floor === this.currentFloor && toNode.floor === this.currentFloor) {
                ctx.beginPath();
                ctx.moveTo(fromNode.x, fromNode.y);
                ctx.lineTo(toNode.x, toNode.y);
                ctx.stroke();
            }
        }
    }
    
    drawRoute(ctx) {
        if (this.route.length < 2) return;
        
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        for (let i = 0; i < this.route.length - 1; i++) {
            const fromNode = this.nodes.get(this.route[i]);
            const toNode = this.nodes.get(this.route[i + 1]);
            
            if (fromNode && toNode && fromNode.floor === this.currentFloor) {
                const distance = this.calculateDistance(fromNode, toNode) / this.settings.scaleRatio;
                
                // Color based on distance
                let color = this.routeSegmentColors.short;
                if (distance > 25) {
                    color = this.routeSegmentColors.long;
                } else if (distance > 10) {
                    color = this.routeSegmentColors.medium;
                }
                
                ctx.strokeStyle = color;
                
                ctx.beginPath();
                ctx.moveTo(fromNode.x, fromNode.y);
                
                if (toNode.floor === this.currentFloor) {
                    ctx.lineTo(toNode.x, toNode.y);
                } else {
                    // Draw to edge if going to different floor
                    const midX = (fromNode.x + toNode.x) / 2;
                    const midY = (fromNode.y + toNode.y) / 2;
                    ctx.lineTo(midX, midY);
                }
                
                ctx.stroke();
                
                // Draw step markers
                this.drawStepMarkers(ctx, fromNode, toNode, i + 1);
            }
        }
    }
    
    drawStepMarkers(ctx, fromNode, toNode, stepNumber) {
        if (fromNode.floor !== this.currentFloor) return;
        
        const distance = this.calculateDistance(fromNode, toNode) / this.settings.scaleRatio;
        
        if (distance >= this.settings.stepInterval) {
            const steps = Math.floor(distance / this.settings.stepInterval);
            
            for (let i = 1; i <= steps; i++) {
                const t = (i * this.settings.stepInterval) / distance;
                const x = fromNode.x + (toNode.x - fromNode.x) * t;
                const y = fromNode.y + (toNode.y - fromNode.y) * t;
                
                // Draw step marker
                ctx.save();
                ctx.fillStyle = '#fff';
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 2;
                
                ctx.beginPath();
                ctx.arc(x, y, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                
                // Draw step number
                ctx.fillStyle = '#333';
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText((stepNumber + i - 1).toString(), x, y);
                
                ctx.restore();
            }
        }
    }
    
    drawNodes(ctx) {
        for (const node of this.nodes.values()) {
            if (node.floor !== this.currentFloor) continue;
            
            const nodeConfig = this.nodeTypes[node.type];
            const isSelected = this.selectedNode && this.selectedNode.id === node.id;
            const isConnecting = this.connectingFrom && this.connectingFrom.id === node.id;
            const isInRoute = this.route.includes(node.id);
            
            ctx.save();
            
            // Draw node circle
            ctx.fillStyle = nodeConfig.color;
            if (isSelected || isConnecting) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 4;
            } else if (isInRoute) {
                ctx.strokeStyle = '#ff0';
                ctx.lineWidth = 3;
            } else {
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 2;
            }
            
            ctx.beginPath();
            ctx.arc(node.x, node.y, nodeConfig.size / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            
            // Draw node label
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // Node type icon
            let icon = '';
            switch (node.type) {
                case 'room': icon = '🏫'; break;
                case 'stair': icon = '🪜'; break;
                case 'corridor': icon = '🚪'; break;
                case 'exit': icon = '🚪'; break;
            }
            
            if (icon) {
                ctx.font = '16px sans-serif';
                ctx.fillText(icon, node.x, node.y - 5);
            } else {
                ctx.fillText(node.type.charAt(0).toUpperCase(), node.x, node.y);
            }
            
            // Draw node name
            ctx.fillStyle = '#333';
            ctx.font = '11px sans-serif';
            ctx.fillText(node.name, node.x, node.y + nodeConfig.size / 2 + 15);
            
            ctx.restore();
        }
    }
    
    drawUIElements(ctx) {
        // Draw any additional UI elements that need to be rendered on canvas
    }
    
    // Utility functions
    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'flex';
            
            // Focus first input if exists
            const firstInput = modal.querySelector('input, select, textarea');
            if (firstInput) {
                setTimeout(() => firstInput.focus(), 100);
            }
        }
    }
    
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
        }
        
        // Special handling for QR scanner
        if (modalId === 'qrModal') {
            this.closeQRScanner();
        }
    }
    
    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            if (modal.style.display !== 'none') {
                this.closeModal(modal.id);
            }
        });
    }
    
    showConfirmation(title, message, onConfirm, onCancel = null) {
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;
        
        this.confirmCallback = onConfirm;
        this.cancelCallback = onCancel;
        
        this.showModal('confirmModal');
    }
    
    confirmYes() {
        this.closeModal('confirmModal');
        if (this.confirmCallback) {
            this.confirmCallback();
        }
    }
    
    confirmNo() {
        this.closeModal('confirmModal');
        if (this.cancelCallback) {
            this.cancelCallback();
        }
    }
    
    showNotification(type, title, message, duration = 5000) {
        const container = document.getElementById('notificationContainer');
        
        // Check for existing notification with same message
        const existingNotifications = container.querySelectorAll('.notification');
        for (const notification of existingNotifications) {
            if (notification.querySelector('.notification-message').textContent === message) {
                // Update count if exists
                const countElement = notification.querySelector('.notification-count');
                if (countElement) {
                    const count = parseInt(countElement.textContent) + 1;
                    countElement.textContent = count.toString();
                } else {
                    const count = document.createElement('span');
                    count.className = 'notification-count';
                    count.textContent = '2';
                    notification.querySelector('.notification-content').appendChild(count);
                }
                return;
            }
        }
        
        // Create new notification
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icon = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        }[type] || 'ℹ️';
        
        notification.innerHTML = `
            <div class="notification-icon">${icon}</div>
            <div class="notification-content">
                <div class="notification-title">${title}</div>
                <div class="notification-message">${message}</div>
            </div>
            <button class="notification-close">&times;</button>
        `;
        
        // Add close functionality
        notification.querySelector('.notification-close').addEventListener('click', () => {
            this.removeNotification(notification);
        });
        
        container.appendChild(notification);
        
        // Auto remove after duration
        setTimeout(() => {
            this.removeNotification(notification);
        }, duration);
        
        console.log(`Notification [${type}]: ${title} - ${message}`);
    }
    
    removeNotification(notification) {
        if (notification && notification.parentNode) {
            notification.style.animation = 'slideOut 300ms ease-out forwards';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }
    
    addFloor() {
        if (this.userRole !== 'admin' || !this.isAuthenticated) {
            this.showNotification('error', 'Требуются права администратора', '');
            return;
        }
        
        const newFloorNumber = Math.max(...this.floors) + 1;
        this.floors.push(newFloorNumber);
        this.updateFloorButtons();
        this.switchToFloor(newFloorNumber);
        this.showNotification('success', 'Добавлен этаж', `Добавлен этаж ${newFloorNumber}`);
    }
    
    deleteCurrentFloor() {
        this.deleteFloor(this.currentFloor);
    }
    
    deleteFloor(floorNumber) {
        // Проверка прав
        if (this.userRole !== 'admin' || !this.isAuthenticated) {
            this.showNotification('error', 'Требуются права администратора', '');
            return;
        }
        
        // Нельзя удалить последний этаж
        if (this.floors.length <= 1) {
            this.showNotification('error', 'Нельзя удалить последний этаж', '');
            return;
        }
        
        // Подтверждение
        this.showConfirmation(
            `Удалить этаж ${floorNumber}?`,
            `Все узлы и связи этого этажа будут удалены.`,
            () => {
                // Удаляем все узлы этого этажа
                const nodesToDelete = [];
                for (const [id, node] of this.nodes) {
                    if (node.floor === floorNumber) {
                        nodesToDelete.push(id);
                    }
                }
                
                nodesToDelete.forEach(id => {
                    this.nodes.delete(id);
                    // Удаляем связи с этим узлом
                    this.connections = new Set(
                        Array.from(this.connections).filter(conn => 
                            !conn.includes(id)
                        )
                    );
                });
                

                
                // Удаляем этаж из массива
                this.floors = this.floors.filter(f => f !== floorNumber);
                
                // Переключаемся на первый доступный этаж
                if (this.currentFloor === floorNumber) {
                    this.currentFloor = this.floors[0];
                }
                
                // Обновляем UI
                this.updateFloorButtons();
                this.updateRouteSelectors();
                
                this.showNotification('success', 'Этаж удален', `Этаж ${floorNumber} удален`);
            }
        );
    }
    
    updateFloorButtons() {
        const floorList = document.getElementById('floorList');
        if (!floorList) return;
        
        floorList.innerHTML = '';
        
        this.floors.sort((a, b) => a - b).forEach(floor => {
            const floorItem = document.createElement('div');
            floorItem.className = 'floor-item';
            
            const floorBtn = document.createElement('button');
            floorBtn.className = 'floor-btn';
            floorBtn.dataset.floor = floor;
            floorBtn.textContent = `Этаж ${floor}`;
            if (floor === this.currentFloor) {
                floorBtn.classList.add('active');
            }
            floorBtn.addEventListener('click', () => this.switchToFloor(floor));
            
            floorItem.appendChild(floorBtn);
            
            // Кнопка удаления (только для администраторов и если этажей больше 1)
            if (this.userRole === 'admin' && this.isAuthenticated && this.floors.length > 1) {
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'delete-floor-btn';
                deleteBtn.innerHTML = '🗑️';
                deleteBtn.title = `Удалить этаж ${floor}`;
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteFloor(floor);
                });
                floorItem.appendChild(deleteBtn);
            }
            
            floorList.appendChild(floorItem);
        });
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.schoolApp = new SchoolNavigationApp();
});

// Export for debugging
if (typeof window !== 'undefined') {
    window.SchoolNavigationApp = SchoolNavigationApp;
}