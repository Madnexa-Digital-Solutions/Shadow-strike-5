import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GraphicsSettings, ParticleDensity, ShadowQuality } from './settings';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

interface PetalParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  phase: number;
}

interface FireflyParticle {
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
  scale: number;
}

const MAX_PETALS = 300;
const MAX_FIREFLIES = 48;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class ArenaScene {
  public readonly scene: THREE.Scene;
  public readonly textures: ProceduralTextureSet;

  private envRT: THREE.WebGLRenderTarget | null = null;
  private moonLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private petalMesh: THREE.InstancedMesh;
  private petals: PetalParticle[] = [];
  private activePetalCount = 190;

  private fireflyMesh: THREE.InstancedMesh;
  private fireflies: FireflyParticle[] = [];
  private mistPlanes: THREE.Mesh[] = [];
  private lanternLights: {
    light: THREE.PointLight;
    halo: THREE.Sprite;
    baseIntensity: number;
    phase: number;
  }[] = [];

  private ambientEffectsEnabled = true;
  private currentShadowQuality: ShadowQuality = 'medium';
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080e1f);
    this.scene.fog = new THREE.FogExp2(0x0b1329, 0.0195);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.5;
    pmremGenerator.dispose();

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);

    this.setupLighting(isSoftwareGl);
    this.buildMoonlitSkyAndMountains();
    this.buildCourtyardAndWaterGarden();
    this.buildTempleHall();
    this.buildToriiGate();
    this.buildLanterns();
    this.buildSakuraTreesAndRocks();
    this.buildAtmosphericMist();
    this.petalMesh = this.buildFloatingPetals();
    this.fireflyMesh = this.buildFireflies();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private setupLighting(isSoftwareGl: boolean): void {
    // Cool indigo sky / deep slate ground bounce
    const hemi = new THREE.HemisphereLight(0x88b0ff, 0x1a1e2e, 0.7);
    this.scene.add(hemi);

    // Primary directional moonlight shadow caster
    this.moonLight = new THREE.DirectionalLight(0xcbe0ff, 1.95);
    this.moonLight.position.set(-10, 17, -12);
    this.moonLight.target.position.set(0, 0, 0);
    this.scene.add(this.moonLight.target);

    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 44;
    const d = 13.5;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.00045;
    this.moonLight.shadow.normalBias = 0.025;
    this.scene.add(this.moonLight);

    // Character separation rim light from behind-right moonlit mist
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
    this.rimLight.position.set(8, 6.5, -10);
    this.scene.add(this.rimLight);

    // Warm golden front-fill reflecting paper lanterns across armor bevels
    const warmFill = new THREE.DirectionalLight(0xffb566, 0.72);
    warmFill.position.set(6, 4.8, 9.5);
    this.scene.add(warmFill);

    this.setShadowQuality(isSoftwareGl ? 'off' : 'medium', isSoftwareGl);
  }

  public setShadowQuality(quality: ShadowQuality, isSoftwareGl: boolean): void {
    const effective: ShadowQuality = isSoftwareGl ? 'off' : quality;
    this.currentShadowQuality = effective;

    if (effective === 'off') {
      this.moonLight.castShadow = false;
      return;
    }

    this.moonLight.castShadow = true;
    const size = effective === 'high' ? 2048 : effective === 'medium' ? 1024 : 512;
    if (this.moonLight.shadow.mapSize.width !== size) {
      this.moonLight.shadow.mapSize.set(size, size);
      if (this.moonLight.shadow.map) {
        this.moonLight.shadow.map.dispose();
        this.moonLight.shadow.map = null;
      }
    }
    this.moonLight.shadow.radius = effective === 'high' ? 3.5 : effective === 'medium' ? 2.5 : 1.5;
  }

  public applyGraphicsSettings(settings: GraphicsSettings, isSoftwareGl: boolean): void {
    this.setShadowQuality(settings.shadowQuality, isSoftwareGl);
    this.ambientEffectsEnabled = settings.ambientEffects;

    const densityMap: Record<ParticleDensity, { petals: number; fireflies: number }> = {
      low: { petals: 95, fireflies: 16 },
      medium: { petals: 195, fireflies: 32 },
      high: { petals: MAX_PETALS, fireflies: MAX_FIREFLIES },
    };
    const counts = densityMap[settings.particleDensity];
    this.activePetalCount = counts.petals;
    this.petalMesh.count = settings.ambientEffects ? counts.petals : 0;
    this.petalMesh.visible = settings.ambientEffects;

    this.fireflyMesh.count = settings.ambientEffects ? counts.fireflies : 0;
    this.fireflyMesh.visible = settings.ambientEffects;

    for (let i = 0; i < this.mistPlanes.length; i++) {
      this.mistPlanes[i].visible = settings.ambientEffects;
    }
  }

  private buildMoonlitSkyAndMountains(): void {
    // Rich multi-stop indigo twilight sky dome with subtle moonlit cloud banding
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(105, 32, 20));
    const skyMat = this.trackMat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topColor: { value: new THREE.Color(0x050814) },
          midColor: { value: new THREE.Color(0x0f1a3c) },
          horizonColor: { value: new THREE.Color(0x1f2d54) },
          moonDir: { value: new THREE.Vector3(-15, 21, -50).normalize() },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          uniform vec3 moonDir;
          varying vec3 vWorldPos;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = dir.y;
            vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.28, h));
            col = mix(col, topColor, smoothstep(0.28, 0.84, h));

            // Atmospheric moon scattering glow
            float moonDot = max(0.0, dot(dir, moonDir));
            col += vec3(0.28, 0.42, 0.72) * pow(moonDot, 10.0) * 0.45;
            col += vec3(0.55, 0.7, 0.95) * pow(moonDot, 48.0) * 0.45;

            // Subtle cloud wisp bands across lower sky
            float band = sin(dir.x * 8.0 + dir.z * 4.0) * cos(dir.y * 22.0 - dir.x * 3.0);
            float cloudMask = smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.18, 0.45, h));
            col += vec3(0.07, 0.11, 0.2) * max(0.0, band) * cloudMask;

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Luminous Full Moon + layered atmospheric corona sprite
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-15, 20.5, -50);

    const moonMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(4.4, 28, 28)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf7faff, fog: false }))
    );
    moonGroup.add(moonMesh);

    const coronaMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const corona = new THREE.Sprite(coronaMat);
    corona.scale.set(28, 28, 1);
    moonGroup.add(corona);
    this.scene.add(moonGroup);

    // Crisp night starfield
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(0.16 + ((i * 29.3) % 82) / 100);
      const radius = 92;
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.cos(phi);
      starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = this.trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = this.trackMat(
      new THREE.PointsMaterial({
        color: 0xe0eeff,
        size: 0.42,
        transparent: true,
        opacity: 0.78,
        fog: false,
      })
    );
    this.scene.add(new THREE.Points(starGeo, starMat));

    // Layered distant mountain range silhouettes (2 depth tiers for atmospheric scale)
    const farMtnMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0d152b,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const nearMtnMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x131d36,
        roughness: 0.94,
        metalness: 0.04,
      })
    );

    const mountainSpecs: [number, number, number, number, boolean][] = [
      [-38, -48, 24, 19, true],
      [-14, -54, 28, 23, true],
      [14, -52, 26, 21, true],
      [40, -46, 24, 18, true],
      [-28, -32, 16, 11, false],
      [28, -31, 17, 12, false],
      [-40, -14, 16, 10, false],
      [40, -14, 16, 10, false],
    ];
    for (const [mx, mz, r, h, isFar] of mountainSpecs) {
      const mtn = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(r, h, 7)),
        isFar ? farMtnMat : nearMtnMat
      );
      mtn.position.set(mx, h * 0.42 - 0.6, mz);
      mtn.rotation.y = mx * 0.17;
      this.scene.add(mtn);
    }
  }

  private buildCourtyardAndWaterGarden(): void {
    // Expansive outer temple grounds extending seamlessly into horizon fog
    const outerGeo = this.trackGeo(new THREE.CircleGeometry(96, 56));
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111724,
        roughness: 0.94,
        metalness: 0.05,
      })
    );
    const outerGround = new THREE.Mesh(outerGeo, outerMat);
    outerGround.position.y = -0.38;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    // Reflective moonlit courtyard pond channels flanking the raised fighting platform
    const waterGeo = this.trackGeo(new THREE.PlaneGeometry(28, 18));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0c1b36,
        roughness: 0.14,
        metalness: 0.32,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      })
    );
    const pond = new THREE.Mesh(waterGeo, waterMat);
    pond.position.set(0, -0.32, -0.5);
    pond.receiveShadow = true;
    this.scene.add(pond);

    // Main stone fighting platform (y = 0 at fighting surface)
    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.stoneAlbedo,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.045,
        roughness: 0.72,
        metalness: 0.14,
      })
    );
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.2, 0.36, 9.4)), deckMat);
    deck.position.set(0, -0.18, 0);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Stepped carved stone foundation skirt + beveled border ledges
    const curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c3548,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.025,
        roughness: 0.82,
        metalness: 0.1,
      })
    );
    const skirt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16.1, 0.24, 10.3)), curbMat);
    skirt.position.set(0, -0.26, 0);
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    // Carved center dojo mandala crest inlaid flush on arena stone
    const crestGeo = this.trackGeo(new THREE.PlaneGeometry(6.8, 6.8));
    crestGeo.rotateX(-Math.PI / 2);
    const crestMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.dojoCrest,
        transparent: true,
        roughness: 0.48,
        metalness: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const crest = new THREE.Mesh(crestGeo, crestMat);
    crest.position.set(0, 0.014, 0);
    crest.receiveShadow = true;
    this.scene.add(crest);

    // Lacquered crimson-and-gold arena edge duel strips (left & right bounds)
    const borderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.44,
        metalness: 0.32,
      })
    );
    const goldInlayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6a64c,
        roughness: 0.3,
        metalness: 0.84,
      })
    );
    for (const sx of [-5.85, 5.85]) {
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.025, 6.8)), borderMat);
      strip.position.set(sx, 0.012, 0);
      strip.receiveShadow = true;
      this.scene.add(strip);

      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.03, 6.8)), goldInlayMat);
      trim.position.set(sx + (sx < 0 ? 0.1 : -0.1), 0.014, 0);
      this.scene.add(trim);
    }

    // Carved temple balustrade & corner finials along back of arena
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.8, 0.32));
    const capGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 10, 8));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(4.9, 0.14, 0.18));

    for (const px of [-7.35, -5.0, -2.55, 2.55, 5.0, 7.35]) {
      const post = new THREE.Mesh(postGeo, curbMat);
      post.position.set(px, 0.4, -4.55);
      post.castShadow = true;
      post.receiveShadow = true;
      this.scene.add(post);

      const giboshi = new THREE.Mesh(capGeo, goldInlayMat);
      giboshi.scale.set(1, 1.3, 1);
      giboshi.position.set(px, 0.88, -4.55);
      this.scene.add(giboshi);
    }

    for (const side of [-1, 1]) {
      const railTop = new THREE.Mesh(railGeo, curbMat);
      railTop.position.set(side * 4.95, 0.64, -4.55);
      this.scene.add(railTop);

      const railBot = new THREE.Mesh(railGeo, curbMat);
      railBot.position.set(side * 4.95, 0.28, -4.55);
      this.scene.add(railBot);
    }

    // Grand stone staircase ascending from arena to Torii & Temple
    for (let i = 0; i < 5; i++) {
      const step = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.8, 0.24, 0.58)), curbMat);
      step.position.set(0, i * 0.22 - 0.1, -5.1 - i * 0.56);
      step.receiveShadow = true;
      this.scene.add(step);
    }

    // Instanced tall bamboo perimeter grove framing left & right flanks
    const bambooCount = 88;
    const bambooGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.085, 6.8, 6));
    const bambooMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x223c31,
        roughness: 0.58,
        metalness: 0.08,
      })
    );
    const bambooMesh = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
    for (let i = 0; i < bambooCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side * (9.8 + ((i * 1.73) % 8.5));
      const bz = -13 + ((i * 2.41) % 19);
      const scaleY = 0.78 + ((i * 19) % 45) / 100;
      _dummy.position.set(bx, 3.4 * scaleY - 0.38, bz);
      _dummy.rotation.set(((i % 5) - 2) * 0.02, (i * 0.7) % Math.PI, ((i % 7) - 3) * 0.015);
      _dummy.scale.set(1, scaleY, 1);
      _dummy.updateMatrix();
      bambooMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.41, 0.26, 0.15 + (i % 5) * 0.022);
      bambooMesh.setColorAt(i, _color);
    }
    bambooMesh.instanceMatrix.needsUpdate = true;
    if (bambooMesh.instanceColor) bambooMesh.instanceColor.needsUpdate = true;
    bambooMesh.computeBoundingSphere();
    this.scene.add(bambooMesh);
  }

  private buildTempleHall(): void {
    const temple = new THREE.Group();
    temple.position.set(0, 0.85, -14.2);

    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        color: 0x623b2e,
        roughness: 0.76,
        metalness: 0.08,
      })
    );
    const vermilionMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa22520,
        roughness: 0.5,
        metalness: 0.16,
      })
    );
    const roofMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.roofTileAlbedo,
        bumpMap: this.textures.roofTileBump,
        bumpScale: 0.04,
        roughness: 0.48,
        metalness: 0.34,
      })
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdca94e,
        roughness: 0.24,
        metalness: 0.88,
      })
    );
    const shojiMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.shojiScreen,
        emissive: new THREE.Color(0xff9c38),
        emissiveMap: this.textures.shojiScreen,
        emissiveIntensity: 0.88,
        roughness: 0.65,
      })
    );
    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b3446,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.025,
        roughness: 0.84,
      })
    );

    // Tiered stone podium + wooden veranda deck
    const podium = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.2, 1.2, 7.0)), stoneMat);
    temple.add(podium);

    const veranda = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.8, 0.24, 5.8)), woodMat);
    veranda.position.y = 0.7;
    temple.add(veranda);

    // Main Hondo hall + glowing lattice shoji doors
    const hall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.4, 4.0, 4.6)), woodMat);
    hall.position.set(0, 2.75, 0);
    temple.add(hall);

    const shojiMain = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(8.2, 2.85)), shojiMat);
    shojiMain.position.set(0, 2.65, 2.33);
    temple.add(shojiMain);

    // Vermilion colonnade & decorative horizontal crossbeams
    const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 4.1, 12));
    for (const px of [-5.5, -2.75, 2.75, 5.5]) {
      const pillar = new THREE.Mesh(pillarGeo, vermilionMat);
      pillar.position.set(px, 2.8, 2.55);
      temple.add(pillar);
    }
    const fascia = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.9, 0.34, 0.34)), vermilionMat);
    fascia.position.set(0, 4.65, 2.55);
    temple.add(fascia);

    // Sweeping lower Irimoya roof + golden ridge beam & upturned eave accents
    const roof1 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(10.6, 2.55, 4)), roofMat);
    roof1.rotation.y = Math.PI / 4;
    roof1.scale.set(1.12, 1, 0.62);
    roof1.position.set(0, 5.85, 0);
    temple.add(roof1);

    const ridge1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.6, 0.32, 0.36)), goldMat);
    ridge1.position.set(0, 7.05, 0);
    temple.add(ridge1);

    // Second Pagoda Sanctuary Tier
    const upperHall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.6, 2.35, 3.3)), vermilionMat);
    upperHall.position.set(0, 7.55, 0);
    temple.add(upperHall);

    const upperShoji = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.4, 1.45)), shojiMat);
    upperShoji.position.set(0, 7.55, 1.68);
    temple.add(upperShoji);

    const roof2 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(6.9, 2.15, 4)), roofMat);
    roof2.rotation.y = Math.PI / 4;
    roof2.scale.set(1.08, 1, 0.62);
    roof2.position.set(0, 9.65, 0);
    temple.add(roof2);

    // Third Spire Tier + Ornate Golden Sorin Finial
    const topCupola = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 1.25, 2.0)), woodMat);
    topCupola.position.set(0, 10.6, 0);
    temple.add(topCupola);

    const roof3 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(4.1, 1.45, 4)), roofMat);
    roof3.rotation.y = Math.PI / 4;
    roof3.scale.set(1.05, 1, 0.65);
    roof3.position.set(0, 11.85, 0);
    temple.add(roof3);

    const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.14, 2.1, 10)), goldMat);
    spire.position.set(0, 13.4, 0);
    temple.add(spire);

    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.22 - r * 0.04, 0.035, 8, 14)), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 12.85 + r * 0.38, 0);
      temple.add(ring);
    }

    this.scene.add(temple);
  }

  private buildToriiGate(): void {
    const torii = new THREE.Group();
    torii.position.set(0, 0.45, -8.2);

    const vermilion = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb22820,
        roughness: 0.44,
        metalness: 0.16,
      })
    );
    const darkBronze = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b28,
        roughness: 0.36,
        metalness: 0.48,
      })
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdeb052,
        roughness: 0.26,
        metalness: 0.86,
      })
    );
    const ropeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2a878,
        roughness: 0.9,
        metalness: 0.02,
      })
    );
    const paperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f6fb,
        roughness: 0.8,
        side: THREE.DoubleSide,
      })
    );

    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.23, 0.29, 5.2, 14));
    for (const sx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(colGeo, vermilion);
      col.position.set(sx, 2.6, 0);
      col.rotation.z = sx < 0 ? -0.025 : 0.025;
      col.castShadow = true;
      torii.add(col);

      const pedestal = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.35, 0.42, 0.62, 12)), darkBronze);
      pedestal.position.set(sx, 0.31, 0);
      torii.add(pedestal);
    }

    // Lower tie beam (Nuki) + side wedge caps
    const nuki = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.2, 0.3, 0.26)), vermilion);
    nuki.position.set(0, 4.0, 0);
    torii.add(nuki);

    // Sweeping curved upper lintel (Kasagi) built from curved Tube/Extrude arch
    const kasagiShape = new THREE.Shape();
    kasagiShape.moveTo(-3.65, 0.22);
    kasagiShape.quadraticCurveTo(0, -0.14, 3.65, 0.22);
    kasagiShape.lineTo(3.85, 0.56);
    kasagiShape.quadraticCurveTo(0, 0.22, -3.85, 0.56);
    kasagiShape.closePath();

    const kasagiGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(kasagiShape, {
        depth: 0.5,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
        curveSegments: 14,
      })
    );
    kasagiGeo.translate(0, 0, -0.25);
    const kasagi = new THREE.Mesh(kasagiGeo, vermilion);
    kasagi.position.set(0, 4.82, 0);
    torii.add(kasagi);

    const capOverlay = new THREE.Mesh(kasagiGeo, darkBronze);
    capOverlay.scale.set(1.03, 0.52, 1.12);
    capOverlay.position.set(0, 5.15, 0);
    torii.add(capOverlay);

    // Ornate center tablet (Gakuzuka)
    const plaque = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.92, 0.18)), darkBronze);
    plaque.position.set(0, 4.5, 0.08);
    torii.add(plaque);
    const plaqueInner = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.54, 0.72, 0.2)), goldMat);
    plaqueInner.position.set(0, 4.5, 0.08);
    torii.add(plaqueInner);

    // Ceremonial Shimenawa braided rope & folded white paper Shide streamers
    const ropeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.35, 3.88, 0.14),
      new THREE.Vector3(-1.1, 3.62, 0.16),
      new THREE.Vector3(0, 3.54, 0.16),
      new THREE.Vector3(1.1, 3.62, 0.16),
      new THREE.Vector3(2.35, 3.88, 0.14),
    ]);
    const rope = new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(ropeCurve, 18, 0.065, 8, false)), ropeMat);
    torii.add(rope);

    const shideGeo = this.trackGeo(new THREE.PlaneGeometry(0.12, 0.34));
    for (const sx of [-1.45, -0.72, 0.72, 1.45]) {
      const shide = new THREE.Mesh(shideGeo, paperMat);
      shide.position.set(sx, 3.44, 0.17);
      shide.rotation.z = sx * 0.08;
      torii.add(shide);
    }

    this.scene.add(torii);
  }

  private buildLanterns(): void {
    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4559,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.03,
        roughness: 0.85,
        metalness: 0.08,
      })
    );
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        color: 0x30201a,
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    const paperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.lanternPaper,
        emissive: new THREE.Color(0xff9a2e),
        emissiveMap: this.textures.lanternPaper,
        emissiveIntensity: 1.75,
        roughness: 0.52,
      })
    );
    const haloMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0xffb347,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const lanternPositions: [number, number][] = [
      [-6.45, -3.55],
      [6.45, -3.55],
      [-6.65, 2.55],
      [6.65, 2.55],
    ];

    lanternPositions.forEach(([lx, lz], i) => {
      const stand = new THREE.Group();
      stand.position.set(lx, 0, lz);

      const plinth = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.26, 0.25, 8)), stoneMat);
      plinth.position.y = 0.12;
      stand.add(plinth);

      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.105, 3.2, 10)), woodMat);
      post.position.y = 1.6;
      post.castShadow = true;
      stand.add(post);

      const armDir = lx < 0 ? 1 : -1;
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 0.095, 0.095)), woodMat);
      arm.position.set(armDir * 0.38, 3.12, 0);
      stand.add(arm);

      const brace = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 0.06, 0.06)), woodMat);
      brace.position.set(armDir * 0.2, 2.88, 0);
      brace.rotation.z = armDir * 0.72;
      stand.add(brace);

      // Tapered Chōchin paper lantern body
      const lanternPts = [
        new THREE.Vector2(0.15, -0.34),
        new THREE.Vector2(0.24, -0.2),
        new THREE.Vector2(0.27, 0),
        new THREE.Vector2(0.24, 0.2),
        new THREE.Vector2(0.15, 0.34),
      ];
      const body = new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(lanternPts, 16)), paperMat);
      body.position.set(armDir * 0.7, 2.56, 0);
      stand.add(body);

      const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.065, 12));
      const topCap = new THREE.Mesh(capGeo, woodMat);
      topCap.position.set(armDir * 0.7, 2.91, 0);
      stand.add(topCap);
      const botCap = new THREE.Mesh(capGeo, woodMat);
      botCap.position.set(armDir * 0.7, 2.21, 0);
      stand.add(botCap);

      // Soft warm glow sprite halo + warm point light
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(armDir * 0.7, 2.56, 0);
      halo.scale.set(2.3, 2.3, 1);
      stand.add(halo);

      const pt = new THREE.PointLight(0xffa43c, 5.4, 11.5, 1.65);
      pt.position.set(armDir * 0.7, 2.52, 0);
      stand.add(pt);
      this.lanternLights.push({ light: pt, halo, baseIntensity: 5.4, phase: i * 1.9 });

      this.scene.add(stand);
    });

    // 2 Traditional carved stone Tōrō lanterns flanking the stairs
    for (const sx of [-3.35, 3.35]) {
      const toro = new THREE.Group();
      toro.position.set(sx, 0, -4.65);

      const plinth = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.34, 0.46, 0.36, 6)), stoneMat);
      plinth.position.y = 0.18;
      toro.add(plinth);

      const shaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.21, 1.2, 6)), stoneMat);
      shaft.position.y = 0.94;
      toro.add(shaft);

      const midShelf = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.36, 0.24, 0.18, 6)), stoneMat);
      midShelf.position.y = 1.56;
      toro.add(midShelf);

      const firebox = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 6)), paperMat);
      firebox.position.y = 1.84;
      toro.add(firebox);

      const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.62, 0.38, 6)), stoneMat);
      roof.position.y = 2.22;
      toro.add(roof);

      const finial = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), stoneMat);
      finial.position.y = 2.46;
      toro.add(finial);

      this.scene.add(toro);
    }
  }

  private buildSakuraTreesAndRocks(): void {
    const barkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        color: 0x2e211e,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x273040,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.06,
      })
    );

    const treeSpots: [number, number, number, number][] = [
      [-8.6, -5.6, 1.18, 0.32],
      [8.6, -5.6, 1.14, -0.38],
      [-10.2, -1.0, 1.04, 0.78],
      [10.2, -0.9, 1.08, -0.68],
      [-6.0, -10.2, 1.32, 0.12],
      [6.0, -10.2, 1.28, -0.18],
    ];

    const canopyClusters: { pos: THREE.Vector3; scale: number; tint: number }[] = [];

    treeSpots.forEach(([tx, tz, scale, rotY], treeIdx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, -0.28, tz);
      tree.rotation.y = rotY;
      tree.scale.setScalar(scale);

      const lean = tx < 0 ? 1 : -1;

      // Sculpted organic curved trunk via TubeGeometry
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(lean * 0.18, 1.35, 0.06),
        new THREE.Vector3(lean * 0.56, 2.85, 0.15),
        new THREE.Vector3(lean * 1.12, 3.95, 0.08),
      ]);
      const trunkMesh = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(trunkCurve, 12, 0.28, 8, false)),
        barkMat
      );
      trunkMesh.castShadow = true;
      tree.add(trunkMesh);

      // Root flare + mossy garden boulder at tree base
      const rootFlare = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.28, 0.52, 0.65, 8)), barkMat);
      rootFlare.position.y = 0.25;
      tree.add(rootFlare);

      const boulder = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.72, 1)), rockMat);
      boulder.scale.set(1.25, 0.65, 1.05);
      boulder.position.set(-lean * 0.6, 0.25, 0.45);
      tree.add(boulder);

      const branchOffsets: [number, number, number, number, number][] = [
        [lean * 1.55, 3.85, 0.32, -lean * 0.78, 0.16],
        [-lean * 0.45, 3.55, -0.45, lean * 0.62, -0.24],
        [lean * 0.55, 4.35, 0.62, -lean * 0.4, 0.55],
        [lean * 1.95, 4.45, -0.22, -lean * 0.95, -0.14],
      ];

      branchOffsets.forEach(([bx, by, bz, rz, rx], bIdx) => {
        const bough = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.135, 2.2, 7)), barkMat);
        bough.position.set(bx, by, bz);
        bough.rotation.set(rx, 0, rz);
        tree.add(bough);

        tree.updateMatrixWorld(true);
        for (let k = 0; k < 6; k++) {
          const angle = (k / 6) * Math.PI * 2 + treeIdx * 0.9 + bIdx;
          const local = new THREE.Vector3(
            bx + Math.cos(angle) * 1.05 + lean * 0.35,
            by + 0.52 + (k % 3) * 0.3,
            bz + Math.sin(angle) * 0.95
          );
          local.applyMatrix4(tree.matrixWorld);
          canopyClusters.push({
            pos: local,
            scale: (0.78 + ((treeIdx * 7 + bIdx * 3 + k * 5) % 10) * 0.065) * scale,
            tint: ((treeIdx + bIdx + k) % 5) * 0.2,
          });
        }
      });

      this.scene.add(tree);
    });

    const blossomGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.92, 1));
    const blossomMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.02,
        emissive: new THREE.Color(0x5c2341),
        emissiveIntensity: 0.34,
      })
    );
    const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, canopyClusters.length);
    canopyClusters.forEach((c, i) => {
      _dummy.position.copy(c.pos);
      _dummy.rotation.set(i * 0.4, i * 0.7, i * 0.2);
      _dummy.scale.set(c.scale * 1.2, c.scale * 0.68, c.scale * 1.12);
      _dummy.updateMatrix();
      blossomInst.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.935 + c.tint * 0.022, 0.56, 0.74 + c.tint * 0.11);
      blossomInst.setColorAt(i, _color);
    });
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    blossomInst.computeBoundingSphere();
    this.scene.add(blossomInst);
  }

  private buildAtmosphericMist(): void {
    const mistGeo = this.trackGeo(new THREE.PlaneGeometry(18, 4.5));
    const mistMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.glowSprite,
        color: 0x3b5998,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    const spots: [number, number, number][] = [
      [-6.5, 1.1, -6.8],
      [6.5, 1.1, -6.8],
      [0, 1.4, -10.5],
    ];
    for (const [mx, my, mz] of spots) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.position.set(mx, my, mz);
      this.mistPlanes.push(m);
      this.scene.add(m);
    }
  }

  private buildFloatingPetals(): THREE.InstancedMesh {
    const geo = this.trackGeo(new THREE.PlaneGeometry(0.145, 0.145));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.petalTexture,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const mesh = new THREE.InstancedMesh(geo, mat, MAX_PETALS);
    mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PETALS; i++) {
      this.petals.push({
        x: (Math.random() - 0.5) * 22,
        y: 0.2 + Math.random() * 8.0,
        z: -10 + Math.random() * 15,
        vx: 0.44 + Math.random() * 0.52,
        vy: -(0.28 + Math.random() * 0.34),
        vz: (Math.random() - 0.5) * 0.3,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 2.5,
        vry: (Math.random() - 0.5) * 2.9,
        vrz: (Math.random() - 0.5) * 1.9,
        scale: 0.72 + Math.random() * 0.78,
        phase: Math.random() * Math.PI * 2,
      });
    }

    mesh.count = this.activePetalCount;
    this.scene.add(mesh);
    return mesh;
  }

  private buildFireflies(): THREE.InstancedMesh {
    const geo = this.trackGeo(new THREE.OctahedronGeometry(0.042, 0));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd074,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const mesh = new THREE.InstancedMesh(geo, mat, MAX_FIREFLIES);
    mesh.frustumCulled = false;

    for (let i = 0; i < MAX_FIREFLIES; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.fireflies.push({
        baseX: side * (4.8 + Math.random() * 4.5),
        baseY: 0.6 + Math.random() * 3.4,
        baseZ: -6.5 + Math.random() * 10,
        radius: 0.4 + Math.random() * 0.7,
        speed: 0.6 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
        scale: 0.65 + Math.random() * 0.85,
      });
    }

    mesh.count = 32;
    this.scene.add(mesh);
    return mesh;
  }

  public getShadowQuality(): ShadowQuality {
    return this.currentShadowQuality;
  }

  public update(dt: number, elapsed: number): void {
    // Lantern flicker + subtle halo breathing
    for (let i = 0; i < this.lanternLights.length; i++) {
      const item = this.lanternLights[i];
      const flicker = this.ambientEffectsEnabled
        ? Math.sin(elapsed * 5.2 + item.phase) * 0.44 +
          Math.sin(elapsed * 11.7 + item.phase * 1.7) * 0.18
        : 0;
      item.light.intensity = item.baseIntensity + flicker;
      const haloScale = 2.25 + flicker * 0.22;
      item.halo.scale.set(haloScale, haloScale, 1);
    }

    if (!this.ambientEffectsEnabled) return;

    // Update active sakura petals
    const petalCount = this.activePetalCount;
    for (let i = 0; i < petalCount; i++) {
      const p = this.petals[i];
      const sway = Math.sin(elapsed * 1.85 + p.phase) * 0.48;
      p.x += (p.vx + sway * 0.36) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + Math.cos(elapsed * 1.45 + p.phase) * 0.24) * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      if (p.y < 0.04 || p.x > 12.0) {
        p.x = -12.0 + Math.random() * 15;
        p.y = 5.6 + Math.random() * 3.2;
        p.z = -9.5 + Math.random() * 14;
      }

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      this.petalMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;

    // Update drifting warm temple lantern fireflies
    const ffCount = this.fireflyMesh.count;
    for (let i = 0; i < ffCount; i++) {
      const f = this.fireflies[i];
      const t = elapsed * f.speed + f.phase;
      _dummy.position.set(
        f.baseX + Math.cos(t) * f.radius,
        f.baseY + Math.sin(t * 1.4) * 0.35,
        f.baseZ + Math.sin(t * 0.85) * f.radius
      );
      _dummy.rotation.set(0, t, 0);
      const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.8 + f.phase * 2);
      _dummy.scale.setScalar(f.scale * pulse);
      _dummy.updateMatrix();
      this.fireflyMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.fireflyMesh.instanceMatrix.needsUpdate = true;

    // Gentle moonlit mist drift
    for (let i = 0; i < this.mistPlanes.length; i++) {
      const m = this.mistPlanes[i];
      m.position.x += Math.sin(elapsed * 0.22 + i * 2.1) * dt * 0.14;
    }
  }

  public dispose(): void {
    this.envRT?.dispose();
    this.textures.dispose();
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
  }
}
