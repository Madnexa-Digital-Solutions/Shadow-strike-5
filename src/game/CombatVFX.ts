import * as THREE from 'three';
import { ParticleDensity } from './settings';

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const MAX_SPARKS = 140;
const _dummy = new THREE.Object3D();

export class CombatVFX {
  private mesh: THREE.InstancedMesh;
  private geo: THREE.BufferGeometry;
  private mat: THREE.MeshBasicMaterial;
  private pool: SparkParticle[] = [];
  private densityMultiplier = 1.0;

  private shockRing: THREE.Mesh;
  private shockGeo: THREE.BufferGeometry;
  private shockMat: THREE.MeshBasicMaterial;
  private shockLife = 0;
  private shockMaxLife = 0.26;

  private impactLight: THREE.PointLight;
  private impactLightLife = 0;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.OctahedronGeometry(0.068, 0);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_SPARKS);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.3,
        scale: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, this.pool[i].color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    this.shockGeo = new THREE.RingGeometry(0.18, 0.36, 28);
    this.shockMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockRing = new THREE.Mesh(this.shockGeo, this.shockMat);
    this.shockRing.visible = false;
    scene.add(this.shockRing);

    // Dynamic brief impact flash light (zero shadow cost)
    this.impactLight = new THREE.PointLight(0xffb84d, 0, 7.5, 1.8);
    this.impactLight.position.set(0, 1.4, 0.6);
    scene.add(this.impactLight);
  }

  public setParticleDensity(density: ParticleDensity): void {
    this.densityMultiplier = density === 'high' ? 1.4 : density === 'low' ? 0.55 : 1.0;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    ring = false
  ): void {
    const targetCount = Math.max(4, Math.round(count * this.densityMultiplier));
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < targetCount; i++) {
      const p = this.pool[i];
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.2;
        p.y = y + (Math.random() - 0.5) * 0.24;
        p.z = z + (Math.random() - 0.5) * 0.2;
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.35) * Math.PI;
        const v = speed * (0.55 + Math.random() * 0.8);
        p.vx = Math.cos(theta) * Math.cos(phi) * v;
        p.vy = Math.sin(phi) * v + 1.5;
        p.vz = Math.sin(theta) * Math.cos(phi) * v;
        p.maxLife = 0.22 + Math.random() * 0.26;
        p.life = p.maxLife;
        p.scale = 0.72 + Math.random() * 0.95;
        p.color.setHex(colorHex);
        this.mesh.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    if (ring) {
      this.shockRing.position.set(x, y, z + 0.28);
      this.shockRing.scale.setScalar(0.5);
      this.shockMat.color.setHex(colorHex);
      this.shockMat.opacity = 0.92;
      this.shockRing.visible = true;
      this.shockLife = this.shockMaxLife;

      this.impactLight.position.set(x, y, z + 0.65);
      this.impactLight.color.setHex(colorHex);
      this.impactLight.intensity = 7.5;
      this.impactLightLife = 0.14;
    }
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy *= -0.35;
      }

      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 10, p.life * 14, 0);
      _dummy.scale.set(p.scale * ratio * 0.62, p.scale * ratio * 2.15, p.scale * ratio * 0.62);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }

    if (this.shockLife > 0) {
      this.shockLife -= dt;
      if (this.shockLife <= 0) {
        this.shockRing.visible = false;
        this.shockMat.opacity = 0;
      } else {
        const progress = 1 - this.shockLife / this.shockMaxLife;
        this.shockRing.scale.setScalar(0.55 + progress * 3.4);
        this.shockMat.opacity = (1 - progress) * 0.88;
      }
    }

    if (this.impactLightLife > 0) {
      this.impactLightLife -= dt;
      if (this.impactLightLife <= 0) {
        this.impactLight.intensity = 0;
      } else {
        this.impactLight.intensity = (this.impactLightLife / 0.14) * 7.5;
      }
    }
  }

  public clear(): void {
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.pool[i].active = false;
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shockLife = 0;
    this.shockRing.visible = false;
    this.impactLightLife = 0;
    this.impactLight.intensity = 0;
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.shockGeo.dispose();
    this.shockMat.dispose();
  }
}
