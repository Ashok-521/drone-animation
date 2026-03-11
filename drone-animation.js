class DroneAnimation {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.drone = null;
        this.propellers = [];
        this.thermalCamera = null;
        this.loraModule = null;
        this.esp32Module = null;
        this.connectionLines = [];
        this.searchBeam = null;
        this.detectedPersons = [];
        this.terrain = null;
        this.propellerParticles = [];
        this.esp32LEDs = [];
        this.esp32DataFlow = [];
        this.esp32ProcessingPulse = 0;
        this.foundPersonEffects = [];
        this.detectionAlerts = [];
        
        this.dronePosition = { x: 0, y: 0, z: 0 };
        this.droneRotation = { x: 0, y: 0, z: 0 };
        this.isFlying = false;
        this.isSearching = false;
        this.animationSpeed = 1.0;
        this.targetAltitude = 0;
        this.currentAltitude = 0;
        this.searchPattern = null;
        this.searchProgress = 0;
        this.cameraShake = 0;
        this.lastDetectionTime = 0;
        
        this.init();
        this.setupEventListeners();
        this.animate();
    }
    
    init() {
        // Scene setup with enhanced renderer
        this.scene = new THREE.Scene();
        
        // Create realistic sky with gradient
        this.createSky();
        
        // Enhanced fog for atmospheric depth
        this.scene.fog = new THREE.FogExp2(0x87CEEB, 0.002);
        
        // Camera setup
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(15, 15, 15);
        this.camera.lookAt(0, 0, 0);
        
        // Enhanced renderer setup
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: document.getElementById('drone-canvas'),
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.physicallyCorrectLights = true;
        
        // Lighting
        this.setupLighting();
        
        // Create environment
        this.createRemoteAreaEnvironment();
        
        // Create realistic drone
        this.createRealisticDrone();
        
        // Create lost persons
        this.createLostPersons();
        
        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    createSky() {
        // Create realistic sky with gradient
        const skyGeometry = new THREE.SphereGeometry(500, 32, 32);
        const skyMaterial = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x0077ff) },
                bottomColor: { value: new THREE.Color(0xffffff) },
                offset: { value: 33 },
                exponent: { value: 0.6 }
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform float offset;
                uniform float exponent;
                varying vec3 vWorldPosition;
                void main() {
                    float h = normalize( vWorldPosition + offset ).y;
                    gl_FragColor = vec4( mix( bottomColor, topColor, max( pow( max( h, 0.0 ), exponent ), 0.0 ) ), 1.0 );
                }
            `,
            side: THREE.BackSide
        });
        
        const sky = new THREE.Mesh(skyGeometry, skyMaterial);
        this.scene.add(sky);
        
        // Add clouds
        this.createClouds();
    }
    
    createClouds() {
        // Create simple cloud particles
        const cloudGeometry = new THREE.BufferGeometry();
        const cloudCount = 100;
        const positions = new Float32Array(cloudCount * 3);
        const sizes = new Float32Array(cloudCount);
        
        for (let i = 0; i < cloudCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 200;
            positions[i * 3 + 1] = Math.random() * 30 + 20;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 200;
            sizes[i] = Math.random() * 5 + 2;
        }
        
        cloudGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        cloudGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        
        const cloudMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 1,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        
        const clouds = new THREE.Points(cloudGeometry, cloudMaterial);
        this.scene.add(clouds);
    }
    
    setupLighting() {
        // Enhanced lighting system for realism
        
        // Main directional light (sun) with realistic shadows
        const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
        sunLight.position.set(50, 100, 30);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 4096;
        sunLight.shadow.mapSize.height = 4096;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 500;
        sunLight.shadow.camera.left = -50;
        sunLight.shadow.camera.right = 50;
        sunLight.shadow.camera.top = 50;
        sunLight.shadow.camera.bottom = -50;
        sunLight.shadow.bias = -0.0001;
        sunLight.shadow.normalBias = 0.02;
        this.scene.add(sunLight);
        
        // Ambient light for base illumination
        const ambientLight = new THREE.AmbientLight(0x87ceeb, 0.4);
        this.scene.add(ambientLight);
        
        // Hemisphere light for sky-ground reflection
        const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x3a5f3a, 0.6);
        this.scene.add(hemisphereLight);
        
        // Rim light for edge definition
        const rimLight = new THREE.DirectionalLight(0x4169e1, 0.5);
        rimLight.position.set(-30, 50, -30);
        this.scene.add(rimLight);
        
        // Add shadow helper for debugging (optional)
        // this.scene.add(new THREE.CameraHelper(sunLight.shadow.camera));
    }
    
    createRemoteAreaEnvironment() {
        // Create hilly terrain
        const terrainGeometry = new THREE.PlaneGeometry(200, 200, 50, 50);
        const vertices = terrainGeometry.attributes.position.array;
        
        // Add random height variations for hills
        for (let i = 0; i < vertices.length; i += 3) {
            const x = vertices[i];
            const y = vertices[i + 1];
            const distance = Math.sqrt(x * x + y * y);
            
            // Create hills using sine waves
            vertices[i + 2] = Math.sin(x * 0.05) * 3 + Math.cos(y * 0.05) * 2 + 
                              Math.sin(distance * 0.02) * 4;
        }
        
        terrainGeometry.computeVertexNormals();
        
        const terrainMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x3a5f3a,
            wireframe: false 
        });
        this.terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
        this.terrain.rotation.x = -Math.PI / 2;
        this.terrain.receiveShadow = true;
        this.scene.add(this.terrain);
        
        // Add some trees/bushes for realism
        this.createVegetation();
        
        // Add grid overlay for better depth perception
        const gridHelper = new THREE.GridHelper(200, 50, 0x000000, 0x000000);
        gridHelper.material.opacity = 0.1;
        gridHelper.material.transparent = true;
        gridHelper.position.y = 0.5;
        this.scene.add(gridHelper);
    }
    
    createVegetation() {
        const treePositions = [
            { x: 10, z: 10 }, { x: -15, z: 8 }, { x: 20, z: -12 },
            { x: -8, z: -18 }, { x: 5, z: 25 }, { x: -20, z: -5 }
        ];
        
        treePositions.forEach(pos => {
            // Simple tree representation
            const trunkGeometry = new THREE.CylinderGeometry(0.3, 0.5, 3);
            const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
            const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
            trunk.position.set(pos.x, 1.5, pos.z);
            trunk.castShadow = true;
            this.scene.add(trunk);
            
            const foliageGeometry = new THREE.SphereGeometry(2, 8, 6);
            const foliageMaterial = new THREE.MeshLambertMaterial({ color: 0x228B22 });
            const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
            foliage.position.set(pos.x, 4, pos.z);
            foliage.castShadow = true;
            this.scene.add(foliage);
        });
    }
    
    createRealisticDrone() {
        this.drone = new THREE.Group();
        
        // Create main frame structure (X-shaped frame like professional drones)
        this.createDroneFrame();
        
        // Create central body/pod
        this.createCentralBody();
        
        // Create landing gear
        this.createLandingGear();
        
        // Create four arms with motors
        this.createRealisticArms();
        
        // Create propellers
        this.createPropellers();
        
        // Create thermal camera with gimbal
        this.createThermalCamera();
        
        // Create LoRa module
        this.createLoRaModule();
        
        // Create ESP32 processor
        this.createESP32Module();
        
        // Create search beam
        this.createSearchBeam();
        
        // Create connection indicators
        this.createConnectionIndicators();
        
        this.drone.position.y = 2;
        this.scene.add(this.drone);
    }
    
    createDroneFrame() {
        // Main X-frame using enhanced PBR materials
        const frameMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1a1a1a,
            metalness: 0.95,
            roughness: 0.1,
            envMapIntensity: 1.0
        });
        
        // Create X-shaped frame arms
        const armGeometry = new THREE.CylinderGeometry(0.03, 0.03, 3);
        
        // Diagonal arms for X-frame
        const arm1 = new THREE.Mesh(armGeometry, frameMaterial);
        arm1.position.set(0, 0, 0);
        arm1.rotation.z = Math.PI / 4;
        arm1.rotation.x = Math.PI / 2;
        arm1.castShadow = true;
        arm1.receiveShadow = true;
        this.drone.add(arm1);
        
        const arm2 = new THREE.Mesh(armGeometry, frameMaterial);
        arm2.position.set(0, 0, 0);
        arm2.rotation.z = -Math.PI / 4;
        arm2.rotation.x = Math.PI / 2;
        arm2.castShadow = true;
        arm2.receiveShadow = true;
        this.drone.add(arm2);
        
        // Cross braces for stability with enhanced material
        const braceMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x2c3e50,
            metalness: 0.8,
            roughness: 0.2,
            envMapIntensity: 0.8
        });
        const braceGeometry = new THREE.CylinderGeometry(0.02, 0.02, 1.5);
        
        const brace1 = new THREE.Mesh(braceGeometry, braceMaterial);
        brace1.position.set(0.5, 0, 0.5);
        brace1.rotation.z = Math.PI / 4;
        brace1.rotation.x = Math.PI / 2;
        brace1.castShadow = true;
        brace1.receiveShadow = true;
        this.drone.add(brace1);
        
        const brace2 = new THREE.Mesh(braceGeometry, braceMaterial);
        brace2.position.set(-0.5, 0, 0.5);
        brace2.rotation.z = -Math.PI / 4;
        brace2.rotation.x = Math.PI / 2;
        brace2.castShadow = true;
        brace2.receiveShadow = true;
        this.drone.add(brace2);
        
        const brace3 = new THREE.Mesh(braceGeometry, braceMaterial);
        brace3.position.set(0.5, 0, -0.5);
        brace3.rotation.z = -Math.PI / 4;
        brace3.rotation.x = Math.PI / 2;
        brace3.castShadow = true;
        brace3.receiveShadow = true;
        this.drone.add(brace3);
        
        const brace4 = new THREE.Mesh(braceGeometry, braceMaterial);
        brace4.position.set(-0.5, 0, -0.5);
        brace4.rotation.z = Math.PI / 4;
        brace4.rotation.x = Math.PI / 2;
        brace4.castShadow = true;
        brace4.receiveShadow = true;
        this.drone.add(brace4);
    }
    
    createCentralBody() {
        // Main central body/pod
        const bodyGeometry = new THREE.BoxGeometry(0.8, 0.3, 0.8);
        const bodyMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x2c3e50,
            metalness: 0.6,
            roughness: 0.3 
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.position.y = 0.1;
        body.castShadow = true;
        this.drone.add(body);
        
        // Top cover
        const topGeometry = new THREE.CylinderGeometry(0.4, 0.4, 0.1, 8);
        const topMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x34495e,
            metalness: 0.7 
        });
        const topCover = new THREE.Mesh(topGeometry, topMaterial);
        topCover.position.y = 0.25;
        topCover.rotation.x = Math.PI / 2;
        this.drone.add(topCover);
        
        // Battery compartment
        const batteryGeometry = new THREE.BoxGeometry(0.6, 0.15, 0.6);
        const batteryMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x1a1a1a,
            metalness: 0.8 
        });
        const battery = new THREE.Mesh(batteryGeometry, batteryMaterial);
        battery.position.y = -0.05;
        this.drone.add(battery);
    }
    
    createLandingGear() {
        const gearMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x1a1a1a,
            metalness: 0.9 
        });
        
        // Landing struts
        const strutGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.8);
        
        // Four landing legs
        const legPositions = [
            { x: 0.6, z: 0.6 },
            { x: -0.6, z: 0.6 },
            { x: -0.6, z: -0.6 },
            { x: 0.6, z: -0.6 }
        ];
        
        legPositions.forEach(pos => {
            const strut = new THREE.Mesh(strutGeometry, gearMaterial);
            strut.position.set(pos.x, -0.4, pos.z);
            strut.rotation.z = Math.PI / 6;
            this.drone.add(strut);
            
            // Landing feet
            const footGeometry = new THREE.SphereGeometry(0.05);
            const foot = new THREE.Mesh(footGeometry, gearMaterial);
            foot.position.set(pos.x, -0.8, pos.z);
            this.drone.add(foot);
        });
        
        // Central landing pad
        const padGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.05);
        const pad = new THREE.Mesh(padGeometry, gearMaterial);
        pad.position.y = -0.4;
        this.drone.add(pad);
    }
    
    createRealisticArms() {
        // Motor arms extending from center to motors with PBR materials
        const armMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x2c3e50,
            metalness: 0.85,
            roughness: 0.15,
            envMapIntensity: 0.9
        });
        const armGeometry = new THREE.CylinderGeometry(0.025, 0.025, 1.8);
        
        // More realistic motor assembly with enhanced materials
        const motorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1a1a1a,
            metalness: 0.95,
            roughness: 0.05,
            envMapIntensity: 1.0
        });
        const motorGeometry = new THREE.CylinderGeometry(0.12, 0.12, 0.15);
        
        // Motor mount with metallic finish
        const mountMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x34495e,
            metalness: 0.9,
            roughness: 0.1,
            envMapIntensity: 0.8
        });
        const mountGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.05);
        
        const positions = [
            { x: 1.2, z: 1.2, rotation: Math.PI / 4 },
            { x: -1.2, z: 1.2, rotation: -Math.PI / 4 },
            { x: -1.2, z: -1.2, rotation: Math.PI / 4 },
            { x: 1.2, z: -1.2, rotation: -Math.PI / 4 }
        ];
        
        positions.forEach((pos, index) => {
            // Main arm
            const arm = new THREE.Mesh(armGeometry, armMaterial);
            arm.position.set(pos.x * 0.6, 0, pos.z * 0.6);
            arm.rotation.z = pos.rotation;
            arm.rotation.x = Math.PI / 2;
            arm.castShadow = true;
            arm.receiveShadow = true;
            this.drone.add(arm);
            
            // Motor mount
            const mount = new THREE.Mesh(mountGeometry, mountMaterial);
            mount.position.set(pos.x, 0.05, pos.z);
            mount.castShadow = true;
            mount.receiveShadow = true;
            this.drone.add(mount);
            
            // Main motor body
            const motor = new THREE.Mesh(motorGeometry, motorMaterial);
            motor.position.set(pos.x, 0.15, pos.z);
            motor.castShadow = true;
            motor.receiveShadow = true;
            this.drone.add(motor);
            
            // Motor bell (top part) with enhanced metallic finish
            const bellMaterial = new THREE.MeshStandardMaterial({ 
                color: 0xc0c0c0,
                metalness: 0.98,
                roughness: 0.02,
                envMapIntensity: 1.2
            });
            const bellGeometry = new THREE.CylinderGeometry(0.1, 0.12, 0.05);
            const bell = new THREE.Mesh(bellGeometry, bellMaterial);
            bell.position.set(pos.x, 0.22, pos.z);
            bell.castShadow = true;
            bell.receiveShadow = true;
            this.drone.add(bell);
            
            // Add LED status lights on motors with glow effect
            const ledGeometry = new THREE.SphereGeometry(0.01);
            const ledColors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00];
            const ledMaterial = new THREE.MeshStandardMaterial({ 
                color: ledColors[index],
                emissive: ledColors[index],
                emissiveIntensity: 0.8,
                metalness: 0.2,
                roughness: 0.1
            });
            const led = new THREE.Mesh(ledGeometry, ledMaterial);
            led.position.set(pos.x, 0.25, pos.z);
            this.drone.add(led);
        });
    }
    
    createPropellers() {
        const propellerGeometry = new THREE.ConeGeometry(0.7, 0.02, 8, 1, true);
        const propellerMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1a1a1a,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide,
            metalness: 0.1,
            roughness: 0.8
        });
        
        const positions = [
            { x: 1.2, z: 1.2 },
            { x: -1.2, z: 1.2 },
            { x: -1.2, z: -1.2 },
            { x: 1.2, z: -1.2 }
        ];
        
        positions.forEach((pos, index) => {
            // Create 2-blade propeller
            const propellerGroup = new THREE.Group();
            
            // Blade 1
            const blade1 = new THREE.Mesh(propellerGeometry, propellerMaterial);
            blade1.position.set(0, 0, 0);
            blade1.rotation.x = Math.PI / 2;
            blade1.castShadow = true;
            propellerGroup.add(blade1);
            
            // Blade 2 (perpendicular to blade 1)
            const blade2 = new THREE.Mesh(propellerGeometry, propellerMaterial);
            blade2.position.set(0, 0, 0);
            blade2.rotation.x = Math.PI / 2;
            blade2.rotation.z = Math.PI / 2;
            blade2.castShadow = true;
            propellerGroup.add(blade2);
            
            // Center hub with metallic finish
            const hubGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.02);
            const hubMaterial = new THREE.MeshStandardMaterial({ 
                color: 0x2c3e50,
                metalness: 0.8,
                roughness: 0.2,
                envMapIntensity: 0.7
            });
            const hub = new THREE.Mesh(hubGeometry, hubMaterial);
            hub.position.set(0, 0, 0);
            hub.castShadow = true;
            hub.receiveShadow = true;
            propellerGroup.add(hub);
            
            propellerGroup.position.set(pos.x, 0.3, pos.z);
            
            // Create particle system for each propeller
            this.createPropellerParticles(pos);
            
            // Store reference for animation
            this.propellers.push({
                group: propellerGroup,
                rotationSpeed: index % 2 === 0 ? 1 : -1
            });
            
            this.drone.add(propellerGroup);
        });
    }
    
    createPropellerParticles(position) {
        // Create particle system for propeller wash effect
        const particleCount = 50;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const velocities = new Float32Array(particleCount * 3);
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = position.x + (Math.random() - 0.5) * 0.2;
            positions[i * 3 + 1] = position.y + 0.3;
            positions[i * 3 + 2] = position.z + (Math.random() - 0.5) * 0.2;
            
            velocities[i * 3] = (Math.random() - 0.5) * 0.1;
            velocities[i * 3 + 1] = Math.random() * 0.2 + 0.1;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        
        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.05,
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending
        });
        
        const particles = new THREE.Points(geometry, material);
        particles.userData = { velocities: velocities, originalPositions: positions.slice() };
        this.propellerParticles.push(particles);
        this.scene.add(particles);
    }
    
    updatePropellerParticles() {
        if (!this.isFlying) return;
        
        this.propellerParticles.forEach(particles => {
            const positions = particles.geometry.attributes.position.array;
            const velocities = particles.geometry.attributes.velocity.array;
            const originalPositions = particles.userData.originalPositions;
            
            for (let i = 0; i < positions.length; i += 3) {
                // Update particle positions
                positions[i] += velocities[i] * this.animationSpeed;
                positions[i + 1] += velocities[i + 1] * this.animationSpeed;
                positions[i + 2] += velocities[i + 2] * this.animationSpeed;
                
                // Reset particles that fall too far
                if (positions[i + 1] < -2) {
                    positions[i] = originalPositions[i] + (Math.random() - 0.5) * 0.2;
                    positions[i + 1] = originalPositions[i + 1];
                    positions[i + 2] = originalPositions[i + 2] + (Math.random() - 0.5) * 0.2;
                }
                
                // Add some randomness
                velocities[i] += (Math.random() - 0.5) * 0.01;
                velocities[i + 2] += (Math.random() - 0.5) * 0.01;
            }
            
            particles.geometry.attributes.position.needsUpdate = true;
        });
    }
    
    createThermalCamera() {
        // Create gimbal system for camera movement
        const gimbalGroup = new THREE.Group();
        
        // Gimbal mount
        const gimbalMountGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.1);
        const gimbalMountMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x34495e,
            metalness: 0.8 
        });
        const gimbalMount = new THREE.Mesh(gimbalMountGeometry, gimbalMountMaterial);
        gimbalMount.position.set(0, -0.1, 0.3);
        gimbalMount.rotation.x = Math.PI / 2;
        gimbalGroup.add(gimbalMount);
        
        // Camera housing
        const cameraGeometry = new THREE.BoxGeometry(0.25, 0.12, 0.35);
        const cameraMaterial = new THREE.MeshPhongMaterial({ 
            color: 0xff6b6b,
            emissive: 0xff6b6b,
            emissiveIntensity: 0.2 
        });
        this.thermalCamera = new THREE.Mesh(cameraGeometry, cameraMaterial);
        this.thermalCamera.position.set(0, -0.25, 0.3);
        this.thermalCamera.rotation.x = Math.PI / 6;
        gimbalGroup.add(this.thermalCamera);
        
        // Camera lens
        const lensGeometry = new THREE.SphereGeometry(0.06, 8, 8);
        const lensMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x4169e1,
            transparent: true,
            opacity: 0.8,
            metalness: 0.9 
        });
        const lens = new THREE.Mesh(lensGeometry, lensMaterial);
        lens.position.set(0, -0.25, 0.45);
        gimbalGroup.add(lens);
        
        // Thermal sensor array
        const sensorGeometry = new THREE.BoxGeometry(0.15, 0.05, 0.2);
        const sensorMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x00ff00,
            emissive: 0x00ff00,
            emissiveIntensity: 0.3 
        });
        const sensor = new THREE.Mesh(sensorGeometry, sensorMaterial);
        sensor.position.set(0, -0.28, 0.35);
        gimbalGroup.add(sensor);
        
        this.drone.add(gimbalGroup);
    }
    
    createLoRaModule() {
        // LoRa module (small rectangular box on top of drone)
        const loraGeometry = new THREE.BoxGeometry(0.5, 0.12, 0.35);
        const loraMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x27ae60,
            emissive: 0x27ae60,
            emissiveIntensity: 0.3 
        });
        this.loraModule = new THREE.Mesh(loraGeometry, loraMaterial);
        this.loraModule.position.set(0, 0.25, 0.4);
        this.loraModule.castShadow = true;
        this.drone.add(this.loraModule);
        
        // Add antenna
        const antennaGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.4);
        const antennaMaterial = new THREE.MeshPhongMaterial({ color: 0x2c3e50 });
        const antenna = new THREE.Mesh(antennaGeometry, antennaMaterial);
        antenna.position.set(0, 0.35, 0.55);
        this.drone.add(antenna);
    }
    
    createESP32Module() {
        // ESP32 processor (larger rectangular box) with enhanced details
        const esp32Geometry = new THREE.BoxGeometry(0.7, 0.18, 0.5);
        const esp32Material = new THREE.MeshStandardMaterial({ 
            color: 0x3498db,
            emissive: 0x3498db,
            emissiveIntensity: 0.15,
            metalness: 0.6,
            roughness: 0.3,
            envMapIntensity: 0.8
        });
        this.esp32Module = new THREE.Mesh(esp32Geometry, esp32Material);
        this.esp32Module.position.set(0, 0.2, -0.25);
        this.esp32Module.castShadow = true;
        this.esp32Module.receiveShadow = true;
        this.drone.add(this.esp32Module);
        
        // Add circuit board details on ESP32
        this.createESP32CircuitDetails();
        
        // Create animated LED status indicators
        this.createESP32LEDs();
        
        // Create data flow visualization
        this.createESP32DataFlow();
        
        // Create processing pulse effect
        this.createESP32ProcessingPulse();
    }
    
    createESP32CircuitDetails() {
        // Add small circuit traces on the ESP32 surface
        const circuitMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1a1a1a,
            metalness: 0.9,
            roughness: 0.1
        });
        
        // Horizontal circuit lines
        for (let i = 0; i < 3; i++) {
            const circuitGeometry = new THREE.BoxGeometry(0.6, 0.01, 0.02);
            const circuit = new THREE.Mesh(circuitGeometry, circuitMaterial);
            circuit.position.set(0, 0.2 + 0.01, -0.25 + (i - 1) * 0.15);
            this.drone.add(circuit);
        }
        
        // Vertical circuit lines
        for (let i = 0; i < 2; i++) {
            const circuitGeometry = new THREE.BoxGeometry(0.02, 0.01, 0.4);
            const circuit = new THREE.Mesh(circuitGeometry, circuitMaterial);
            circuit.position.set((i - 0.5) * 0.3, 0.2 + 0.01, -0.25);
            this.drone.add(circuit);
        }
        
        // Small processor chips on ESP32
        const chipGeometry = new THREE.BoxGeometry(0.1, 0.02, 0.08);
        const chipMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x2c3e50,
            metalness: 0.8,
            roughness: 0.2
        });
        
        for (let i = 0; i < 2; i++) {
            const chip = new THREE.Mesh(chipGeometry, chipMaterial);
            chip.position.set((i - 0.5) * 0.2, 0.21, -0.25);
            this.drone.add(chip);
        }
    }
    
    createESP32LEDs() {
        // Create multiple LED indicators on ESP32
        const ledPositions = [
            { x: -0.25, y: 0.3, z: -0.25, color: 0x00ff00, name: 'power' },
            { x: -0.15, y: 0.3, z: -0.25, color: 0xff0000, name: 'status' },
            { x: -0.05, y: 0.3, z: -0.25, color: 0x0000ff, name: 'data' },
            { x: 0.05, y: 0.3, z: -0.25, color: 0xffff00, name: 'wifi' },
            { x: 0.15, y: 0.3, z: -0.25, color: 0xff00ff, name: 'sensor' },
            { x: 0.25, y: 0.3, z: -0.25, color: 0x00ffff, name: 'process' }
        ];
        
        ledPositions.forEach((pos, index) => {
            const ledGeometry = new THREE.SphereGeometry(0.015);
            const ledMaterial = new THREE.MeshStandardMaterial({ 
                color: pos.color,
                emissive: pos.color,
                emissiveIntensity: 0.8,
                metalness: 0.2,
                roughness: 0.1
            });
            const led = new THREE.Mesh(ledGeometry, ledMaterial);
            led.position.set(pos.x, pos.y, pos.z);
            led.userData = { 
                color: pos.color, 
                name: pos.name,
                blinkOffset: index * 0.2,
                intensity: 0.8
            };
            this.esp32LEDs.push(led);
            this.drone.add(led);
        });
    }
    
    createESP32DataFlow() {
        // Create data flow particles from ESP32
        const particleCount = 30;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const velocities = new Float32Array(particleCount * 3);
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = 0.2;
            positions[i * 3 + 2] = -0.25;
            
            // Random colors for different data types
            const colorType = Math.floor(Math.random() * 3);
            colors[i * 3] = colorType === 0 ? 1 : 0;     // R
            colors[i * 3 + 1] = colorType === 1 ? 1 : 0; // G
            colors[i * 3 + 2] = colorType === 2 ? 1 : 0; // B
            
            velocities[i * 3] = (Math.random() - 0.5) * 0.05;
            velocities[i * 3 + 1] = Math.random() * 0.02;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        
        const material = new THREE.PointsMaterial({
            size: 0.02,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            vertexColors: true
        });
        
        const dataFlow = new THREE.Points(geometry, material);
        this.esp32DataFlow.push(dataFlow);
        this.drone.add(dataFlow);
    }
    
    createESP32ProcessingPulse() {
        // Create a pulsing sphere to show processing activity
        const pulseGeometry = new THREE.SphereGeometry(0.4, 16, 8);
        const pulseMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x3498db,
            transparent: true,
            opacity: 0,
            side: THREE.BackSide
        });
        
        const processingPulse = new THREE.Mesh(pulseGeometry, pulseMaterial);
        processingPulse.position.set(0, 0.2, -0.25);
        this.esp32ProcessingPulse = processingPulse;
        this.drone.add(processingPulse);
    }
    
    updateESP32Animations() {
        // Update LED animations
        this.esp32LEDs.forEach((led, index) => {
            const time = Date.now() * 0.001;
            const blinkPattern = Math.sin(time * 2 + led.userData.blinkOffset) * 0.5 + 0.5;
            
            // Different blink patterns for different LEDs
            let intensity = 0.8;
            switch(led.userData.name) {
                case 'power':
                    intensity = 0.8; // Always on
                    break;
                case 'status':
                    intensity = this.isFlying ? 0.8 : 0.2; // On when flying
                    break;
                case 'data':
                    intensity = this.isSearching ? blinkPattern : 0.1; // Blink when searching
                    break;
                case 'wifi':
                    intensity = Math.sin(time * 3) * 0.4 + 0.4; // Fast blink
                    break;
                case 'sensor':
                    intensity = this.isSearching ? blinkPattern * 0.8 : 0.1; // Blink when searching
                    break;
                case 'process':
                    intensity = Math.sin(time * 4 + index) * 0.3 + 0.5; // Variable blink
                    break;
            }
            
            led.material.emissiveIntensity = intensity;
        });
        
        // Update data flow particles
        if (this.isSearching || this.isFlying) {
            this.esp32DataFlow.forEach(dataFlow => {
                const positions = dataFlow.geometry.attributes.position.array;
                const velocities = dataFlow.geometry.attributes.velocity.array;
                
                for (let i = 0; i < positions.length; i += 3) {
                    // Update particle positions
                    positions[i] += velocities[i] * this.animationSpeed;
                    positions[i + 1] += velocities[i + 1] * this.animationSpeed;
                    positions[i + 2] += velocities[i + 2] * this.animationSpeed;
                    
                    // Reset particles that go too far
                    const distance = Math.sqrt(
                        positions[i] * positions[i] + 
                        positions[i + 1] * positions[i + 1] + 
                        positions[i + 2] * positions[i + 2]
                    );
                    
                    if (distance > 0.5) {
                        positions[i] = 0;
                        positions[i + 1] = 0.2;
                        positions[i + 2] = -0.25;
                        
                        // Random new velocities
                        velocities[i] = (Math.random() - 0.5) * 0.05;
                        velocities[i + 1] = Math.random() * 0.02;
                        velocities[i + 2] = (Math.random() - 0.5) * 0.05;
                    }
                }
                
                dataFlow.geometry.attributes.position.needsUpdate = true;
            });
        }
        
        // Update processing pulse
        if (this.isSearching) {
            const time = Date.now() * 0.001;
            const pulseIntensity = Math.sin(time * 3) * 0.3 + 0.3;
            this.esp32ProcessingPulse.material.opacity = pulseIntensity;
            this.esp32ProcessingPulse.scale.setScalar(1 + Math.sin(time * 2) * 0.1);
        } else {
            this.esp32ProcessingPulse.material.opacity = 0;
        }
    }
    
    createSearchBeam() {
        // Create search beam/cone for thermal camera
        const beamGeometry = new THREE.ConeGeometry(3, 8, 8, 1, true);
        const beamMaterial = new THREE.MeshBasicMaterial({ 
            color: 0xff0000,
            transparent: true,
            opacity: 0.1,
            side: THREE.DoubleSide 
        });
        this.searchBeam = new THREE.Mesh(beamGeometry, beamMaterial);
        this.searchBeam.position.set(0, -4, 0.3);
        this.searchBeam.rotation.x = Math.PI;
        this.searchBeam.visible = false;
        this.drone.add(this.searchBeam);
    }
    
    createConnectionIndicators() {
        // Create connection lines between components
        const connections = [
            { from: new THREE.Vector3(0, 0.25, 0.4), to: new THREE.Vector3(0, 0.2, -0.25) },
            { from: new THREE.Vector3(0, 0.2, -0.25), to: new THREE.Vector3(0, -0.3, 0.3) }
        ];
        
        connections.forEach(conn => {
            const points = [conn.from, conn.to];
            const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
            const lineMaterial = new THREE.LineBasicMaterial({ 
                color: 0xffff00,
                transparent: true,
                opacity: 0.5 
            });
            const connectionLine = new THREE.Line(lineGeometry, lineMaterial);
            this.connectionLines.push(connectionLine);
            this.drone.add(connectionLine);
        });
        
        this.connectionPulse = 0;
    }
    
    createLostPersons() {
        const personPositions = [
            { x: 8, z: 6, found: false },
            { x: -12, z: 8, found: false },
            { x: 15, z: -10, found: false },
            { x: -6, z: -15, found: false }
        ];
        
        personPositions.forEach((pos, index) => {
            const personGroup = new THREE.Group();
            
            // Body
            const bodyGeometry = new THREE.CylinderGeometry(0.3, 0.4, 1.2);
            const bodyMaterial = new THREE.MeshLambertMaterial({ color: 0xff6b6b });
            const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
            body.position.y = 0.6;
            body.castShadow = true;
            personGroup.add(body);
            
            // Head
            const headGeometry = new THREE.SphereGeometry(0.25);
            const headMaterial = new THREE.MeshLambertMaterial({ color: 0xfdbcb4 });
            const head = new THREE.Mesh(headGeometry, headMaterial);
            head.position.y = 1.5;
            head.castShadow = true;
            personGroup.add(head);
            
            // Heat signature (invisible until detected)
            const heatGeometry = new THREE.SphereGeometry(1.5, 8, 6);
            const heatMaterial = new THREE.MeshBasicMaterial({ 
                color: 0xff0000,
                transparent: true,
                opacity: 0,
                side: THREE.BackSide 
            });
            const heatSignature = new THREE.Mesh(heatGeometry, heatMaterial);
            heatSignature.position.y = 0.75;
            personGroup.add(heatSignature);
            
            personGroup.position.set(pos.x, 0, pos.z);
            personGroup.userData = { 
                found: false, 
                heatSignature: heatSignature,
                index: index 
            };
            
            this.detectedPersons.push(personGroup);
            this.scene.add(personGroup);
        });
    }
    
    setupEventListeners() {
        // Flight controls
        document.getElementById('takeoff').addEventListener('click', () => this.takeoff());
        document.getElementById('land').addEventListener('click', () => this.land());
        document.getElementById('hover').addEventListener('click', () => this.hover());
        document.getElementById('start-search').addEventListener('click', () => this.startSearch());
        
        // Movement controls
        document.getElementById('move-forward').addEventListener('click', () => this.moveDrone('forward'));
        document.getElementById('move-backward').addEventListener('click', () => this.moveDrone('backward'));
        document.getElementById('move-left').addEventListener('click', () => this.moveDrone('left'));
        document.getElementById('move-right').addEventListener('click', () => this.moveDrone('right'));
        
        // Rotation controls
        document.getElementById('rotate-left').addEventListener('click', () => this.rotateDrone('left'));
        document.getElementById('rotate-right').addEventListener('click', () => this.rotateDrone('right'));
        
        // Search patterns
        document.getElementById('spiral-search').addEventListener('click', () => this.startSpiralSearch());
        document.getElementById('grid-search').addEventListener('click', () => this.startGridSearch());
        
        // Speed control
        const speedSlider = document.getElementById('speed-slider');
        speedSlider.addEventListener('input', (e) => {
            this.animationSpeed = parseFloat(e.target.value);
            document.getElementById('speed-value').textContent = this.animationSpeed.toFixed(1) + 'x';
        });
    }
    
    takeoff() {
        this.isFlying = true;
        this.targetAltitude = 8;
        this.animateAltitude();
    }
    
    land() {
        this.isFlying = false;
        this.isSearching = false;
        this.targetAltitude = 2;
        this.searchBeam.visible = false;
        document.getElementById('search-status').textContent = 'Ready';
        this.animateAltitude();
    }
    
    hover() {
        this.targetAltitude = this.currentAltitude;
        this.isFlying = true;
    }
    
    startSearch() {
        if (!this.isFlying) {
            this.takeoff();
            setTimeout(() => {
                this.isSearching = true;
                this.searchBeam.visible = true;
                document.getElementById('search-status').textContent = 'Searching...';
            }, 2000);
        } else {
            this.isSearching = true;
            this.searchBeam.visible = true;
            document.getElementById('search-status').textContent = 'Searching...';
        }
    }
    
    startSpiralSearch() {
        this.searchPattern = 'spiral';
        this.searchProgress = 0;
        this.startSearch();
    }
    
    startGridSearch() {
        this.searchPattern = 'grid';
        this.searchProgress = 0;
        this.startSearch();
    }
    
    moveDrone(direction) {
        const moveDistance = 2;
        switch(direction) {
            case 'forward':
                this.dronePosition.z -= moveDistance;
                break;
            case 'backward':
                this.dronePosition.z += moveDistance;
                break;
            case 'left':
                this.dronePosition.x -= moveDistance;
                break;
            case 'right':
                this.dronePosition.x += moveDistance;
                break;
        }
        this.animateMovement();
    }
    
    rotateDrone(direction) {
        const rotationAngle = Math.PI / 8;
        switch(direction) {
            case 'left':
                this.droneRotation.y += rotationAngle;
                break;
            case 'right':
                this.droneRotation.y -= rotationAngle;
                break;
        }
        this.animateRotation();
    }
    
    animateAltitude() {
        const altitudeStep = 0.15;
        const animate = () => {
            if (Math.abs(this.currentAltitude - this.targetAltitude) > 0.1) {
                if (this.currentAltitude < this.targetAltitude) {
                    this.currentAltitude += altitudeStep * this.animationSpeed;
                } else {
                    this.currentAltitude -= altitudeStep * this.animationSpeed;
                }
                this.drone.position.y = this.currentAltitude;
                document.getElementById('altitude').textContent = this.currentAltitude.toFixed(1);
                requestAnimationFrame(animate);
            }
        };
        animate();
    }
    
    animateMovement() {
        const duration = 1000 / this.animationSpeed;
        const startPos = { ...this.drone.position };
        const startTime = Date.now();
        
        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            this.drone.position.x = startPos.x + (this.dronePosition.x - startPos.x) * progress;
            this.drone.position.z = startPos.z + (this.dronePosition.z - startPos.z) * progress;
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };
        animate();
    }
    
    animateRotation() {
        const duration = 500 / this.animationSpeed;
        const startRotation = { ...this.drone.rotation };
        const startTime = Date.now();
        
        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            this.drone.rotation.y = startRotation.y + (this.droneRotation.y - startRotation.y) * progress;
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };
        animate();
    }
    
    performSearchPattern() {
        if (!this.isSearching || !this.searchPattern) return;
        
        this.searchProgress += 0.01 * this.animationSpeed;
        
        switch(this.searchPattern) {
            case 'spiral':
                const radius = this.searchProgress * 2;
                const angle = this.searchProgress * 2;
                this.dronePosition.x = Math.cos(angle) * radius;
                this.dronePosition.z = Math.sin(angle) * radius;
                break;
                
            case 'grid':
                const gridSize = 20;
                const step = this.searchProgress * 4;
                const row = Math.floor(step / gridSize);
                const col = step % gridSize;
                this.dronePosition.x = -gridSize/2 + col;
                this.dronePosition.z = -gridSize/2 + row;
                break;
        }
        
        this.drone.position.x = this.dronePosition.x;
        this.drone.position.z = this.dronePosition.z;
        
        if (this.searchProgress > 10) {
            this.searchProgress = 0;
        }
    }
    
    detectPersons() {
        if (!this.isSearching) return;
        
        this.detectedPersons.forEach(person => {
            if (!person.userData.found) {
                const distance = this.drone.position.distanceTo(person.position);
                
                if (distance < 5) {
                    // Person detected - create dramatic finding effect!
                    this.foundPerson(person);
                }
            }
        });
    }
    
    foundPerson(person) {
        if (person.userData.found) return; // Already found
        
        // Mark person as found
        person.userData.found = true;
        person.userData.foundTime = Date.now();
        
        // Create dramatic detection effects
        this.createDetectionEffects(person);
        
        // Create celebration animation
        this.createCelebrationAnimation(person);
        
        // Create detection alert
        this.createDetectionAlert(person);
        
        // Update counter
        const foundCount = this.detectedPersons.filter(p => p.userData.found).length;
        document.getElementById('persons-found').textContent = foundCount;
        document.getElementById('search-status').textContent = `🎉 PERSON ${person.userData.index + 1} FOUND! 🎉`;
        
        // Enhanced ESP32 activity when person found
        this.triggerESP32Celebration();
        
        // Add camera shake for excitement
        this.cameraShake = 0.3;
        
        // Flash search beam
        if (this.searchBeam) {
            this.searchBeam.material.opacity = 0.8;
            setTimeout(() => {
                if (this.searchBeam) {
                    this.searchBeam.material.opacity = 0.1;
                }
            }, 500);
        }
    }
    
    createDetectionEffects(person) {
        // Create multiple detection rings
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                const ringGeometry = new THREE.RingGeometry(1, 1.5, 32);
                const ringMaterial = new THREE.MeshBasicMaterial({ 
                    color: 0x00ff00,
                    transparent: true,
                    opacity: 0.8,
                    side: THREE.DoubleSide
                });
                const ring = new THREE.Mesh(ringGeometry, ringMaterial);
                ring.position.copy(person.position);
                ring.position.y = 1;
                ring.rotation.x = -Math.PI / 2;
                
                // Animate ring expansion
                const startTime = Date.now();
                const animateRing = () => {
                    const elapsed = (Date.now() - startTime) / 1000;
                    if (elapsed < 2) {
                        const scale = 1 + elapsed * 2;
                        ring.scale.set(scale, scale, scale);
                        ring.material.opacity = 0.8 * (1 - elapsed / 2);
                        requestAnimationFrame(animateRing);
                    } else {
                        this.scene.remove(ring);
                    }
                };
                animateRing();
                this.scene.add(ring);
            }, i * 200);
        }
        
        // Create particle explosion
        this.createDetectionParticles(person);
        
        // Enhance heat signature
        if (person.userData.heatSignature) {
            person.userData.heatSignature.material.opacity = 0.8;
            person.userData.heatSignature.material.color.setHex(0xff0000);
            
            // Pulse the heat signature
            const pulseInterval = setInterval(() => {
                if (person.userData.heatSignature) {
                    const scale = 1 + Math.sin(Date.now() * 0.01) * 0.2;
                    person.userData.heatSignature.scale.set(scale, scale, scale);
                } else {
                    clearInterval(pulseInterval);
                }
            }, 50);
            
            // Clear interval after 5 seconds
            setTimeout(() => clearInterval(pulseInterval), 5000);
        }
    }
    
    createDetectionParticles(person) {
        const particleCount = 50;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const velocities = new Float32Array(particleCount * 3);
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = person.position.x;
            positions[i * 3 + 1] = person.position.y + 1;
            positions[i * 3 + 2] = person.position.z;
            
            // Green and yellow particles for celebration
            colors[i * 3] = Math.random() > 0.5 ? 1 : 1;     // R
            colors[i * 3 + 1] = Math.random() > 0.5 ? 1 : 0.5; // G
            colors[i * 3 + 2] = 0; // B
            
            // Explosion velocities
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const speed = Math.random() * 0.2 + 0.1;
            
            velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
            velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.1;
            velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        
        const material = new THREE.PointsMaterial({
            size: 0.05,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            vertexColors: true
        });
        
        const particles = new THREE.Points(geometry, material);
        this.foundPersonEffects.push(particles);
        this.scene.add(particles);
        
        // Animate particles
        const startTime = Date.now();
        const animateParticles = () => {
            const elapsed = (Date.now() - startTime) / 1000;
            if (elapsed < 3) {
                const positions = particles.geometry.attributes.position.array;
                const velocities = particles.geometry.attributes.velocity.array;
                
                for (let i = 0; i < positions.length; i += 3) {
                    positions[i] += velocities[i] * this.animationSpeed;
                    positions[i + 1] += velocities[i + 1] * this.animationSpeed;
                    positions[i + 2] += velocities[i + 2] * this.animationSpeed;
                    
                    // Add gravity
                    velocities[i + 1] -= 0.01;
                }
                
                particles.geometry.attributes.position.needsUpdate = true;
                particles.material.opacity = 1 - (elapsed / 3);
                
                requestAnimationFrame(animateParticles);
            } else {
                this.scene.remove(particles);
                const index = this.foundPersonEffects.indexOf(particles);
                if (index > -1) {
                    this.foundPersonEffects.splice(index, 1);
                }
            }
        };
        animateParticles();
    }
    
    createCelebrationAnimation(person) {
        // Make the person jump for joy
        const originalY = person.position.y;
        const jumpHeight = 0.5;
        const jumpDuration = 1000;
        const startTime = Date.now();
        
        const animateJump = () => {
            const elapsed = Date.now() - startTime;
            if (elapsed < jumpDuration) {
                const progress = elapsed / jumpDuration;
                const jump = Math.sin(progress * Math.PI) * jumpHeight;
                person.position.y = originalY + jump;
                person.rotation.y += 0.1;
                requestAnimationFrame(animateJump);
            } else {
                person.position.y = originalY;
            }
        };
        animateJump();
        
        // Create floating text effect (simulated with geometry)
        this.createFloatingText(person.position, "FOUND!");
    }
    
    createFloatingText(position, text) {
        // Create a simple floating indicator using geometry
        const textGeometry = new THREE.BoxGeometry(0.5, 0.1, 0.1);
        const textMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x00ff00,
            emissive: 0x00ff00,
            emissiveIntensity: 1
        });
        const textMesh = new THREE.Mesh(textGeometry, textMaterial);
        textMesh.position.copy(position);
        textMesh.position.y += 2;
        
        this.scene.add(textMesh);
        
        // Float up and fade
        const startTime = Date.now();
        const animateText = () => {
            const elapsed = (Date.now() - startTime) / 1000;
            if (elapsed < 2) {
                textMesh.position.y += 0.02;
                textMesh.material.opacity = 1 - (elapsed / 2);
                requestAnimationFrame(animateText);
            } else {
                this.scene.remove(textMesh);
            }
        };
        animateText();
    }
    
    createDetectionAlert(person) {
        // Create visual alert in the scene
        const alertGeometry = new THREE.SphereGeometry(0.2, 16, 8);
        const alertMaterial = new THREE.MeshBasicMaterial({ 
            color: 0xff0000,
            transparent: true,
            opacity: 0.8
        });
        const alert = new THREE.Mesh(alertGeometry, alertMaterial);
        alert.position.copy(person.position);
        alert.position.y += 3;
        
        this.scene.add(alert);
        
        // Pulsing alert
        const startTime = Date.now();
        const animateAlert = () => {
            const elapsed = (Date.now() - startTime) / 1000;
            if (elapsed < 3) {
                const scale = 1 + Math.sin(elapsed * 10) * 0.3;
                alert.scale.set(scale, scale, scale);
                alert.material.opacity = 0.8 * (1 - elapsed / 3);
                requestAnimationFrame(animateAlert);
            } else {
                this.scene.remove(alert);
            }
        };
        animateAlert();
    }
    
    triggerESP32Celebration() {
        // Make all ESP32 LEDs flash rapidly when person found
        const originalIntensities = this.esp32LEDs.map(led => led.material.emissiveIntensity);
        
        let flashCount = 0;
        const flashInterval = setInterval(() => {
            this.esp32LEDs.forEach((led, index) => {
                led.material.emissiveIntensity = flashCount % 2 === 0 ? 1 : 0.2;
            });
            
            flashCount++;
            if (flashCount > 6) {
                clearInterval(flashInterval);
                // Restore original intensities
                this.esp32LEDs.forEach((led, index) => {
                    led.material.emissiveIntensity = originalIntensities[index];
                });
            }
        }, 100);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        // Rotate propellers
        if (this.isFlying) {
            this.propellers.forEach(propeller => {
                propeller.group.rotation.z += 0.8 * propeller.rotationSpeed * this.animationSpeed;
            });
            
            // Update propeller particles
            this.updatePropellerParticles();
            
            // Add camera shake when flying
            this.cameraShake = Math.min(this.cameraShake + 0.01, 0.1);
        } else {
            // Reduce camera shake when landed
            this.cameraShake = Math.max(this.cameraShake - 0.02, 0);
        }
        
        // Apply camera shake
        if (this.cameraShake > 0) {
            this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
            this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
            this.camera.position.z += (Math.random() - 0.5) * this.cameraShake;
        }
        
        // Update ESP32 animations
        this.updateESP32Animations();
        
        // Pulse connection lines
        this.connectionPulse += 0.05 * this.animationSpeed;
        this.connectionLines.forEach(line => {
            line.material.opacity = 0.3 + Math.sin(this.connectionPulse) * 0.3;
        });
        
        // Perform search pattern
        this.performSearchPattern();
        
        // Detect persons
        this.detectPersons();
        
        // Update camera to follow drone with smooth movement
        const targetCameraX = this.drone.position.x + 15;
        const targetCameraZ = this.drone.position.z + 15;
        const targetCameraY = this.drone.position.y + 10;
        
        this.camera.position.x += (targetCameraX - this.camera.position.x) * 0.1;
        this.camera.position.z += (targetCameraZ - this.camera.position.z) * 0.1;
        this.camera.position.y += (targetCameraY - this.camera.position.y) * 0.1;
        
        this.camera.lookAt(this.drone.position);
        
        // Simulate battery drain
        if (this.isFlying) {
            const batteryElement = document.getElementById('battery');
            let battery = parseInt(batteryElement.textContent);
            if (battery > 0 && Math.random() < 0.005) {
                battery = Math.max(0, battery - 1);
                batteryElement.textContent = battery;
            }
        }
        
        this.renderer.render(this.scene, this.camera);
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}

// Initialize the drone animation when the page loads
window.addEventListener('DOMContentLoaded', () => {
    new DroneAnimation();
});
