import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

/**
 * Procedural Japanese Dojo Training Dummy (Makiwara / Mokujin) for the Training Arena.
 * Grounded at y = 0 with spring-damped recoil physics when struck by the player.
 */
export class TrainingDummy {
  public readonly root: THREE.Group;
  public readonly x: number;

  private pivot: THREE.Group;
  private targetRingMat: THREE.MeshStandardMaterial;
  private tiltAngle = 0;
  private tiltVelocity = 0;
  private flashTimer = 0;

  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(textures: ProceduralTextureSet, x = 1.65) {
    this.x = x;
    this.root = new THREE.Group();
    this.root.position.set(x, 0, 0);
    this.root.visible = false;

    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.stoneAlbedo,
        bumpMap: textures.stoneBump,
        bumpScale: 0.025,
        roughness: 0.85,
        metalness: 0.05,
      })
    );

    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.woodAlbedo,
        roughness: 0.78,
        metalness: 0.06,
      })
    );

    const ropeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc29b62,
        bumpMap: textures.fabricBump,
        bumpScale: 0.03,
        roughness: 0.92,
        metalness: 0.02,
      })
    );

    const ironMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.38,
        metalness: 0.82,
      })
    );

    this.targetRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.45,
        roughness: 0.42,
        metalness: 0.15,
      })
    );

    // Contact shadow grounding
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1.75, 1.75));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.022;
    this.root.add(shadow);

    // Heavy stone dojo base pedestal
    const baseStone = this.makeMesh(new THREE.CylinderGeometry(0.46, 0.56, 0.24, 8), stoneMat);
    baseStone.position.y = 0.12;
    this.root.add(baseStone);

    const ironCollar = this.makeMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 12), ironMat);
    ironCollar.position.y = 0.26;
    this.root.add(ironCollar);

    // Spring-pivoted upper wooden body
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.26;
    this.root.add(this.pivot);

    // Central cedar post
    const post = this.makeMesh(new THREE.CylinderGeometry(0.11, 0.13, 1.56, 12), woodMat);
    post.position.y = 0.78;
    this.pivot.add(post);

    // Rope-wrapped straw striking torso (Makiwara pad)
    const torsoWrap = this.makeMesh(new THREE.CylinderGeometry(0.24, 0.22, 0.62, 16), ropeMat);
    torsoWrap.position.y = 0.96;
    this.pivot.add(torsoWrap);

    // Iron retaining bands top & bottom of straw wrap
    for (const bandY of [0.68, 1.24]) {
      const band = this.makeMesh(new THREE.TorusGeometry(0.235, 0.022, 8, 18), ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = bandY;
      this.pivot.add(band);
    }

    // Carved wooden head block + headband tie
    const headBlock = this.makeMesh(new THREE.CylinderGeometry(0.145, 0.155, 0.28, 14), woodMat);
    headBlock.position.y = 1.48;
    this.pivot.add(headBlock);

    const headCap = this.makeMesh(new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), ironMat);
    headCap.position.y = 1.61;
    this.pivot.add(headCap);

    // Horizontal martial training cross-arms (Wing Chun / dojo style)
    const upperBar = this.makeMesh(new THREE.CylinderGeometry(0.042, 0.046, 0.92, 10), woodMat);
    upperBar.rotation.x = Math.PI / 2;
    upperBar.position.set(0, 1.12, 0);
    this.pivot.add(upperBar);

    const strikeArm = this.makeMesh(new THREE.CylinderGeometry(0.04, 0.045, 0.42, 10), woodMat);
    strikeArm.rotation.z = Math.PI / 2;
    strikeArm.position.set(-0.26, 1.02, 0);
    this.pivot.add(strikeArm);

    // Painted crimson target emblem facing the player (-X side)
    const targetOuter = this.makeMesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.024, 20),
      this.targetRingMat
    );
    targetOuter.rotation.z = Math.PI / 2;
    targetOuter.position.set(-0.238, 0.98, 0);
    this.pivot.add(targetOuter);

    const targetCenter = this.makeMesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.028, 16),
      ropeMat
    );
    targetCenter.rotation.z = Math.PI / 2;
    targetCenter.position.set(-0.242, 0.98, 0);
    this.pivot.add(targetCenter);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    this.trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  public triggerHit(strength: number, hitFromLeft: boolean): void {
    const dir = hitFromLeft ? -1 : 1;
    this.tiltVelocity += dir * (4.2 + strength * 2.8);
    this.flashTimer = 0.24;
  }

  public reset(): void {
    this.tiltAngle = 0;
    this.tiltVelocity = 0;
    this.flashTimer = 0;
    this.pivot.rotation.z = 0;
  }

  public update(dt: number): void {
    if (!this.root.visible) return;

    // Second-order damped spring physics for authentic wooden post wobble
    const stiffness = 68;
    const damping = 7.2;
    const accel = -stiffness * this.tiltAngle - damping * this.tiltVelocity;
    this.tiltVelocity += accel * dt;
    this.tiltAngle = Math.max(-0.55, Math.min(0.55, this.tiltAngle + this.tiltVelocity * dt));
    this.pivot.rotation.z = this.tiltAngle;

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      this.targetRingMat.emissive.setHex(0xfbbf24);
      this.targetRingMat.emissiveIntensity = 0.45 + this.flashTimer * 4.5;
    } else {
      this.targetRingMat.emissive.setHex(0x7f1d1d);
      this.targetRingMat.emissiveIntensity = 0.45;
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
  }
}
