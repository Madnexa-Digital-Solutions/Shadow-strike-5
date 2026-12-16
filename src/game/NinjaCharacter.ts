import * as THREE from 'three';
import { WarriorDefinition, WARRIORS_BY_ID } from './characters';
import { ProceduralTextureSet } from './textures';
import { FighterAction, FighterId, FighterRuntimeState, WarriorId } from './types';

interface JointPose {
  pelvisY: number;
  pelvisZ: number;
  pelvisRotX: number;
  pelvisRotY: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  lShoulderX: number;
  lShoulderY: number;
  lShoulderZ: number;
  lElbowX: number;
  rShoulderX: number;
  rShoulderY: number;
  rShoulderZ: number;
  rElbowX: number;
  lHipX: number;
  lHipZ: number;
  lKneeX: number;
  lAnkleX: number;
  rHipX: number;
  rHipZ: number;
  rKneeX: number;
  rAnkleX: number;
  swordRotX: number;
  swordRotZ: number;
  slashOpacity: number;
  slashScale: number;
  dodgeAura: number;
}

const DEFAULT_POSE: JointPose = {
  pelvisY: 0.94,
  pelvisZ: 0,
  pelvisRotX: 0,
  pelvisRotY: 0,
  torsoRotX: 0.11,
  torsoRotY: -0.28,
  torsoRotZ: 0,
  headRotX: -0.06,
  headRotY: 0.25,
  lShoulderX: -0.58,
  lShoulderY: 0.28,
  lShoulderZ: 0.2,
  lElbowX: -1.18,
  rShoulderX: -0.72,
  rShoulderY: -0.32,
  rShoulderZ: -0.22,
  rElbowX: -0.96,
  lHipX: -0.26,
  lHipZ: 0.12,
  lKneeX: 0.46,
  lAnkleX: -0.2,
  rHipX: 0.26,
  rHipZ: -0.12,
  rKneeX: 0.42,
  rAnkleX: -0.18,
  swordRotX: 0.34,
  swordRotZ: 0,
  slashOpacity: 0,
  slashScale: 1,
  dodgeAura: 0,
};

function createCurvedKatanaBladeGeometry(length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.022);
  shape.quadraticCurveTo(length * 0.55, -0.026, length * 0.92, -0.004);
  shape.lineTo(length, 0.024);
  shape.lineTo(length * 0.88, 0.032);
  shape.quadraticCurveTo(length * 0.48, 0.014, 0, 0.022);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.006);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createSculptedArmorPlateGeometry(
  width: number,
  height: number,
  depth: number
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.78, -hh);
  shape.lineTo(hw * 0.78, -hh);
  shape.lineTo(hw, hh * 0.35);
  shape.lineTo(hw * 0.84, hh);
  shape.lineTo(-hw * 0.84, hh);
  shape.lineTo(-hw, hh * 0.35);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createCrescentHornGeometry(scale = 1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.11 * scale, 0.06 * scale, 0.16 * scale, 0.27 * scale);
  shape.quadraticCurveTo(0.08 * scale, 0.16 * scale, 0.01 * scale, 0.08 * scale);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.007);
  return geo;
}

function createStormFinGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.14, 0.05);
  shape.lineTo(0.22, 0.18);
  shape.lineTo(0.06, 0.11);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

function createLimbLathe(
  topRadius: number,
  midRadius: number,
  botRadius: number,
  length: number
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topRadius * 0.85, -0.02),
    new THREE.Vector2(topRadius, -length * 0.18),
    new THREE.Vector2(midRadius, -length * 0.52),
    new THREE.Vector2(botRadius, -length * 0.86),
    new THREE.Vector2(botRadius * 0.82, -length),
    new THREE.Vector2(0.001, -length),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

export class NinjaCharacter {
  public readonly root: THREE.Group;
  public readonly id: FighterId;
  public readonly warriorId: WarriorId;
  private readonly spec: WarriorDefinition;

  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private head: THREE.Group;
  private scarfTail1: THREE.Mesh;
  private scarfTail2: THREE.Mesh;
  private leftShoulder: THREE.Group;
  private leftElbow: THREE.Group;
  private rightShoulder: THREE.Group;
  private rightElbow: THREE.Group;
  private leftHip: THREE.Group;
  private leftKnee: THREE.Group;
  private leftAnkle: THREE.Group;
  private rightHip: THREE.Group;
  private rightKnee: THREE.Group;
  private rightAnkle: THREE.Group;
  private swordPivot: THREE.Group;

  private slashArcOuter: THREE.Mesh;
  private slashArcInner: THREE.Mesh;
  private slashOuterMat: THREE.MeshBasicMaterial;
  private slashInnerMat: THREE.MeshBasicMaterial;
  private guardRingMesh: THREE.Mesh;
  private guardRingMat: THREE.MeshBasicMaterial;
  private dodgeVeilMesh: THREE.Mesh;
  private dodgeVeilMat: THREE.MeshBasicMaterial;
  private contactShadow: THREE.Mesh;

  private armorMat: THREE.MeshPhysicalMaterial;
  private clothMat: THREE.MeshStandardMaterial;
  private baseArmorEmissive: THREE.Color;

  private currentPose: JointPose = { ...DEFAULT_POSE };
  private targetPose: JointPose = { ...DEFAULT_POSE };
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(id: FighterId, warriorId: WarriorId, textures: ProceduralTextureSet) {
    this.id = id;
    this.warriorId = warriorId;
    this.spec = WARRIORS_BY_ID[warriorId];
    this.root = new THREE.Group();

    const pal = this.spec.palette;
    const isArmoredHeavy =
      warriorId === 'ronin' || warriorId === 'iron_samurai';
    const isIronSamurai = warriorId === 'iron_samurai';
    const isStormNinja = warriorId === 'storm_ninja';

    this.clothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.cloth,
        bumpMap: textures.fabricBump,
        bumpScale: 0.012,
        roughness: 0.86,
        metalness: 0.06,
      })
    );

    this.baseArmorEmissive = new THREE.Color(pal.armorEmissive);
    this.armorMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: pal.armor,
        bumpMap: textures.armorBump,
        bumpScale: 0.018,
        roughness: isIronSamurai ? 0.24 : isStormNinja ? 0.28 : 0.3,
        metalness: isIronSamurai ? 0.64 : isStormNinja ? 0.62 : 0.56,
        clearcoat: isIronSamurai ? 0.72 : 0.55,
        clearcoatRoughness: 0.22,
        emissive: this.baseArmorEmissive.clone(),
        emissiveIntensity: 0.38,
      })
    );

    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.accent,
        bumpMap: isArmoredHeavy ? undefined : textures.fabricBump,
        bumpScale: isArmoredHeavy ? 0 : 0.01,
        roughness: isArmoredHeavy ? 0.22 : isStormNinja ? 0.42 : 0.68,
        metalness: isArmoredHeavy ? 0.88 : isStormNinja ? 0.45 : 0.08,
      })
    );

    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.trim,
        roughness: isIronSamurai ? 0.2 : 0.3,
        metalness: isIronSamurai ? 0.92 : 0.76,
      })
    );

    const darkWrapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.darkWrap,
        roughness: 0.78,
        metalness: 0.12,
      })
    );

    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc99c80,
        roughness: 0.72,
        metalness: 0.02,
      })
    );

    const eyeGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: pal.eyeGlow,
      })
    );

    const steelMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: pal.bladeTint,
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      })
    );

    // Grounded contact shadow directly beneath feet
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1.9, 1.9));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.position.y = 0.022;
    this.root.add(this.contactShadow);

    // Dodge shadow veil
    const veilGeo = this.trackGeo(new THREE.CylinderGeometry(0.45, 0.58, 1.35, 14, 1, true));
    this.dodgeVeilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: pal.dodgeAura,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.dodgeVeilMesh = new THREE.Mesh(veilGeo, this.dodgeVeilMat);
    this.dodgeVeilMesh.position.y = 0.72;
    this.dodgeVeilMesh.visible = false;
    this.root.add(this.dodgeVeilMesh);

    // Pelvis root
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.94, 0);
    this.root.add(this.pelvis);

    const hipCore = this.makeMesh(
      createSculptedArmorPlateGeometry(0.42 * this.spec.torsoScaleX, 0.22, 0.24),
      this.clothMat
    );
    this.pelvis.add(hipCore);

    // Layered Obi belt + buckle clasp
    const obi = this.makeMesh(new THREE.CylinderGeometry(0.225, 0.24, 0.14, 14), accentMat);
    obi.scale.set(1.04 * this.spec.torsoScaleX, 1, 0.72);
    obi.position.y = 0.08;
    this.pelvis.add(obi);

    const obiKnot = this.makeMesh(new THREE.BoxGeometry(0.11, 0.09, 0.07), trimMat);
    obiKnot.position.set(0, 0.08, 0.165);
    this.pelvis.add(obiKnot);

    // Kusazuri armored tassets
    const tassetH = isIronSamurai ? 0.32 : isStormNinja ? 0.21 : 0.26;
    const tassetGeo = this.trackGeo(createSculptedArmorPlateGeometry(0.18, tassetH, 0.034));
    for (const side of [-1, 1]) {
      const frontTasset = new THREE.Mesh(tassetGeo, this.armorMat);
      frontTasset.castShadow = true;
      frontTasset.receiveShadow = true;
      frontTasset.position.set(side * 0.13 * this.spec.torsoScaleX, -0.11, 0.155);
      frontTasset.rotation.set(-0.14, side * 0.12, 0);
      this.pelvis.add(frontTasset);

      const sideTasset = new THREE.Mesh(tassetGeo, isIronSamurai ? accentMat : this.armorMat);
      sideTasset.castShadow = true;
      sideTasset.position.set(side * 0.24 * this.spec.torsoScaleX, -0.11, 0);
      sideTasset.rotation.set(0, Math.PI / 2, side * 0.16);
      this.pelvis.add(sideTasset);
    }

    const tabardGeo = this.trackGeo(
      createSculptedArmorPlateGeometry(0.17, isStormNinja ? 0.42 : 0.34, 0.02)
    );
    const frontTabard = new THREE.Mesh(tabardGeo, accentMat);
    frontTabard.position.set(0, -0.16, 0.16);
    frontTabard.rotation.x = -0.08;
    this.pelvis.add(frontTabard);

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.12, 0);
    this.pelvis.add(this.torso);

    const torsoPts = [
      new THREE.Vector2(0.18, 0),
      new THREE.Vector2(0.21, 0.16),
      new THREE.Vector2(0.255, 0.42),
      new THREE.Vector2(0.23, 0.56),
      new THREE.Vector2(0.12, 0.6),
    ];
    const chestBase = this.makeMesh(new THREE.LatheGeometry(torsoPts, 14), this.clothMat);
    chestBase.scale.set(1.06 * this.spec.torsoScaleX, 1, isIronSamurai ? 0.78 : 0.68);
    this.torso.add(chestBase);

    // Sculpted breastplate (Dō) + backplate
    const chestPlate = this.makeMesh(
      createSculptedArmorPlateGeometry(
        0.46 * this.spec.torsoScaleX,
        isIronSamurai ? 0.4 : 0.36,
        isIronSamurai ? 0.16 : 0.13
      ),
      this.armorMat
    );
    chestPlate.position.set(0, 0.36, 0.095);
    this.torso.add(chestPlate);

    const backPlate = this.makeMesh(
      createSculptedArmorPlateGeometry(0.42 * this.spec.torsoScaleX, 0.34, 0.1),
      this.armorMat
    );
    backPlate.position.set(0, 0.36, -0.1);
    this.torso.add(backPlate);

    // Warrior-specific chest ornament
    if (isIronSamurai) {
      // Ceremonial gold chest cross-lacing + sun crest
      const goldBand = this.makeMesh(new THREE.BoxGeometry(0.48, 0.055, 0.045), accentMat);
      goldBand.position.set(0, 0.38, 0.182);
      this.torso.add(goldBand);

      const sunCrest = this.makeMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.032, 16), trimMat);
      sunCrest.rotation.x = Math.PI / 2;
      sunCrest.position.set(0, 0.41, 0.195);
      this.torso.add(sunCrest);
    } else if (isStormNinja) {
      // Diagonal silver-cyan lightning harness straps
      const strap = this.makeMesh(new THREE.BoxGeometry(0.062, 0.44, 0.036), trimMat);
      strap.position.set(0, 0.36, 0.17);
      strap.rotation.z = 0.62;
      this.torso.add(strap);

      const coreGem = this.makeMesh(new THREE.OctahedronGeometry(0.065, 0), eyeGlowMat);
      coreGem.scale.set(0.9, 1.5, 0.4);
      coreGem.position.set(0, 0.38, 0.185);
      this.torso.add(coreGem);
    } else {
      const emblem = this.makeMesh(new THREE.OctahedronGeometry(0.072, 0), trimMat);
      emblem.scale.set(1.05, 1.35, 0.35);
      emblem.position.set(0, 0.4, 0.18);
      this.torso.add(emblem);
    }

    const chestRim = this.makeMesh(
      new THREE.BoxGeometry(0.42 * this.spec.torsoScaleX, 0.034, 0.042),
      trimMat
    );
    chestRim.position.set(0, 0.52, 0.155);
    this.torso.add(chestRim);

    // Back scabbard(s)
    const sayaGroup = new THREE.Group();
    sayaGroup.position.set(-0.04, 0.32, -0.2);
    sayaGroup.rotation.z = 0.56;
    this.torso.add(sayaGroup);

    const sayaBody = this.makeMesh(new THREE.CylinderGeometry(0.025, 0.021, 1.04, 10), darkWrapMat);
    sayaGroup.add(sayaBody);
    const sayaCollar = this.makeMesh(new THREE.CylinderGeometry(0.029, 0.029, 0.07, 10), trimMat);
    sayaCollar.position.y = 0.45;
    sayaGroup.add(sayaCollar);
    const sayaCord = this.makeMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 10), accentMat);
    sayaCord.position.y = 0.22;
    sayaGroup.add(sayaCord);

    // Storm Ninja carries a second crossed wakizashi scabbard on the back
    if (isStormNinja) {
      const twinSaya = new THREE.Group();
      twinSaya.position.set(0.04, 0.32, -0.22);
      twinSaya.rotation.z = -0.56;
      this.torso.add(twinSaya);
      twinSaya.add(
        this.makeMesh(new THREE.CylinderGeometry(0.022, 0.019, 0.88, 10), darkWrapMat)
      );
      const twinCollar = this.makeMesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.06, 10),
        trimMat
      );
      twinCollar.position.y = 0.38;
      twinSaya.add(twinCollar);
    }

    // Iron Samurai wears a ceremonial dorsal Sashimono gold-rimmed collar mantle
    if (isIronSamurai) {
      const mantle = this.makeMesh(
        createSculptedArmorPlateGeometry(0.44, 0.22, 0.04),
        accentMat
      );
      mantle.position.set(0, 0.5, -0.175);
      mantle.rotation.x = 0.22;
      this.torso.add(mantle);
    }

    // Scarf collar + flowing twin tails (longer streaming gale ribbons for Storm Ninja)
    const collar = this.makeMesh(new THREE.TorusGeometry(0.168, 0.058, 10, 18), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.58, 0);
    this.torso.add(collar);

    const tail1Len = isStormNinja ? 0.74 : 0.54;
    const tail2Len = isStormNinja ? 0.62 : 0.42;
    const tailGeo1 = this.trackGeo(createSculptedArmorPlateGeometry(0.11, tail1Len, 0.018));
    tailGeo1.translate(0, -tail1Len * 0.46, 0);
    this.scarfTail1 = new THREE.Mesh(tailGeo1, isStormNinja ? trimMat : accentMat);
    this.scarfTail1.castShadow = true;
    this.scarfTail1.position.set(-0.05, 0.56, -0.17);
    this.scarfTail1.rotation.x = 0.48;
    this.torso.add(this.scarfTail1);

    const tailGeo2 = this.trackGeo(createSculptedArmorPlateGeometry(0.088, tail2Len, 0.016));
    tailGeo2.translate(0, -tail2Len * 0.46, 0);
    this.scarfTail2 = new THREE.Mesh(tailGeo2, accentMat);
    this.scarfTail2.castShadow = true;
    this.scarfTail2.position.set(0.06, 0.56, -0.16);
    this.scarfTail2.rotation.x = 0.62;
    this.torso.add(this.scarfTail2);

    // Head & Distinct Warrior Headgear
    this.head = new THREE.Group();
    this.head.position.set(0, 0.63, 0);
    this.torso.add(this.head);

    const headPts = [
      new THREE.Vector2(0.075, 0),
      new THREE.Vector2(0.12, 0.05),
      new THREE.Vector2(0.138, 0.16),
      new THREE.Vector2(0.13, 0.26),
      new THREE.Vector2(0.085, 0.31),
      new THREE.Vector2(0.001, 0.32),
    ];
    const cranium = this.makeMesh(new THREE.LatheGeometry(headPts, 14), this.clothMat);
    cranium.scale.set(0.95, 1, 1.05);
    this.head.add(cranium);

    const browFace = this.makeMesh(new THREE.BoxGeometry(0.2, 0.068, 0.055), skinMat);
    browFace.position.set(0, 0.175, 0.118);
    this.head.add(browFace);

    const maskLower = this.makeMesh(
      createSculptedArmorPlateGeometry(0.22, 0.125, 0.08),
      this.spec.headgear === 'shinobi_cowl'
        ? darkWrapMat
        : isIronSamurai
          ? accentMat
          : trimMat
    );
    maskLower.position.set(0, 0.085, 0.105);
    this.head.add(maskLower);

    const eyeGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.019, 0.02));
    const lEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    lEye.position.set(-0.05, 0.176, 0.148);
    lEye.rotation.z = -0.1;
    this.head.add(lEye);
    const rEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rEye.position.set(0.05, 0.176, 0.148);
    rEye.rotation.z = 0.1;
    this.head.add(rEye);

    this.buildWarriorHeadgear(accentMat, trimMat);

    // Arms with warrior-scaled Sode pauldrons, sculpted limbs, forearm bracers, and gauntlets
    const armScale = isIronSamurai ? 1.12 : isStormNinja ? 0.94 : 1.0;
    const upperArmGeo = this.trackGeo(
      createLimbLathe(0.078 * armScale, 0.072 * armScale, 0.062 * armScale, 0.3)
    );
    const forearmGeo = this.trackGeo(
      createLimbLathe(0.066 * armScale, 0.062 * armScale, 0.05 * armScale, 0.28)
    );
    const pauldronGeo = this.trackGeo(
      createSculptedArmorPlateGeometry(
        0.19 * this.spec.shoulderScale,
        0.17 * this.spec.shoulderScale,
        0.044
      )
    );
    const bracerPlateGeo = this.trackGeo(createSculptedArmorPlateGeometry(0.092, 0.21, 0.032));

    const shoulderOffsetX = 0.32 * this.spec.torsoScaleX;

    // Left Arm
    this.leftShoulder = new THREE.Group();
    this.leftShoulder.position.set(-shoulderOffsetX, 0.49, 0);
    this.torso.add(this.leftShoulder);

    const lPauldron = new THREE.Mesh(pauldronGeo, this.armorMat);
    lPauldron.castShadow = true;
    lPauldron.position.set(-0.055 * this.spec.shoulderScale, 0.01, 0);
    lPauldron.rotation.set(0, Math.PI / 2, 0.34);
    this.leftShoulder.add(lPauldron);
    if (this.spec.doublePauldrons) {
      const lPauldron2 = new THREE.Mesh(pauldronGeo, accentMat);
      lPauldron2.scale.set(0.94, 0.58, 0.88);
      lPauldron2.position.set(-0.075 * this.spec.shoulderScale, -0.075, 0);
      lPauldron2.rotation.set(0, Math.PI / 2, 0.42);
      this.leftShoulder.add(lPauldron2);
    }

    const lUpper = new THREE.Mesh(upperArmGeo, this.clothMat);
    lUpper.castShadow = true;
    this.leftShoulder.add(lUpper);

    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, -0.3, 0);
    this.leftShoulder.add(this.leftElbow);

    const lForearm = new THREE.Mesh(forearmGeo, darkWrapMat);
    lForearm.castShadow = true;
    this.leftElbow.add(lForearm);

    const lBracer = new THREE.Mesh(bracerPlateGeo, this.armorMat);
    lBracer.castShadow = true;
    lBracer.position.set(-0.045, -0.14, 0.01);
    lBracer.rotation.y = -Math.PI / 2;
    this.leftElbow.add(lBracer);

    const lGlove = this.makeMesh(new THREE.BoxGeometry(0.094, 0.1, 0.105), accentMat);
    lGlove.position.set(0, -0.3, 0.01);
    this.leftElbow.add(lGlove);

    // Right Arm (Weapon Hand)
    this.rightShoulder = new THREE.Group();
    this.rightShoulder.position.set(shoulderOffsetX, 0.49, 0);
    this.torso.add(this.rightShoulder);

    const rPauldron = new THREE.Mesh(pauldronGeo, this.armorMat);
    rPauldron.castShadow = true;
    rPauldron.position.set(0.055 * this.spec.shoulderScale, 0.01, 0);
    rPauldron.rotation.set(0, Math.PI / 2, -0.34);
    this.rightShoulder.add(rPauldron);
    if (this.spec.doublePauldrons) {
      const rPauldron2 = new THREE.Mesh(pauldronGeo, accentMat);
      rPauldron2.scale.set(0.94, 0.58, 0.88);
      rPauldron2.position.set(0.075 * this.spec.shoulderScale, -0.075, 0);
      rPauldron2.rotation.set(0, Math.PI / 2, -0.42);
      this.rightShoulder.add(rPauldron2);
    }

    const rUpper = new THREE.Mesh(upperArmGeo, this.clothMat);
    rUpper.castShadow = true;
    this.rightShoulder.add(rUpper);

    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, -0.3, 0);
    this.rightShoulder.add(this.rightElbow);

    const rForearm = new THREE.Mesh(forearmGeo, darkWrapMat);
    rForearm.castShadow = true;
    this.rightElbow.add(rForearm);

    const rBracer = new THREE.Mesh(bracerPlateGeo, this.armorMat);
    rBracer.castShadow = true;
    rBracer.position.set(0.045, -0.14, 0.01);
    rBracer.rotation.y = Math.PI / 2;
    this.rightElbow.add(rBracer);

    const rGlove = this.makeMesh(new THREE.BoxGeometry(0.094, 0.1, 0.105), accentMat);
    rGlove.position.set(0, -0.3, 0.01);
    this.rightElbow.add(rGlove);

    // Sculpted Curved Katana / Tachi Sword Assembly
    this.swordPivot = new THREE.Group();
    this.swordPivot.position.set(0, -0.31, 0.04);
    this.rightElbow.add(this.swordPivot);

    const tsuka = this.makeMesh(new THREE.CylinderGeometry(0.02, 0.023, 0.28, 10), accentMat);
    tsuka.rotation.x = Math.PI / 2;
    tsuka.position.z = -0.06;
    this.swordPivot.add(tsuka);

    const pommel = this.makeMesh(new THREE.CylinderGeometry(0.026, 0.022, 0.034, 10), trimMat);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.z = -0.2;
    this.swordPivot.add(pommel);

    const tsuba = this.makeMesh(
      new THREE.CylinderGeometry(isIronSamurai ? 0.084 : 0.072, isIronSamurai ? 0.084 : 0.072, 0.022, 14),
      trimMat
    );
    tsuba.scale.set(0.85, 1, 1.15);
    tsuba.rotation.x = Math.PI / 2;
    tsuba.position.z = 0.085;
    this.swordPivot.add(tsuba);

    const habaki = this.makeMesh(new THREE.BoxGeometry(0.028, 0.05, 0.042), accentMat);
    habaki.position.set(0, 0, 0.115);
    this.swordPivot.add(habaki);

    const bladeGeo = this.trackGeo(createCurvedKatanaBladeGeometry(this.spec.bladeLength));
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.castShadow = true;
    blade.position.set(0, 0, 0.13);
    this.swordPivot.add(blade);

    // Dual-layer luminous katana slash trail arcs
    const outerArcGeo = this.trackGeo(
      new THREE.RingGeometry(0.72, 1.66, 28, 1, -Math.PI * 0.42, Math.PI * 1.05)
    );
    this.slashOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: pal.slashDefault,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.slashArcOuter = new THREE.Mesh(outerArcGeo, this.slashOuterMat);
    this.slashArcOuter.position.set(0, 0.36, 0.48);
    this.slashArcOuter.rotation.x = Math.PI * 0.45;
    this.torso.add(this.slashArcOuter);

    const innerArcGeo = this.trackGeo(
      new THREE.RingGeometry(1.18, 1.48, 28, 1, -Math.PI * 0.32, Math.PI * 0.85)
    );
    this.slashInnerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.slashArcInner = new THREE.Mesh(innerArcGeo, this.slashInnerMat);
    this.slashArcInner.position.set(0, 0.36, 0.5);
    this.slashArcInner.rotation.x = Math.PI * 0.45;
    this.torso.add(this.slashArcInner);

    // Guard deflection energy ring
    const guardGeo = this.trackGeo(new THREE.RingGeometry(0.42, 0.58, 24));
    this.guardRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isStormNinja ? 0x38bdf8 : 0xfbbf24,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.guardRingMesh = new THREE.Mesh(guardGeo, this.guardRingMat);
    this.guardRingMesh.position.set(0, 0.38, 0.46);
    this.torso.add(this.guardRingMesh);

    // Sculpted Legs with knee poleyns, shin greaves, and grounded Tabi boots
    const legScale = isIronSamurai ? 1.1 : isStormNinja ? 0.95 : 1.0;
    const thighGeo = this.trackGeo(
      createLimbLathe(0.108 * legScale, 0.1 * legScale, 0.08 * legScale, 0.44)
    );
    const shinGeo = this.trackGeo(
      createLimbLathe(0.08 * legScale, 0.072 * legScale, 0.056 * legScale, 0.42)
    );
    const kneeCapGeo = this.trackGeo(createSculptedArmorPlateGeometry(0.115, 0.115, 0.042));
    const shinPlateGeo = this.trackGeo(createSculptedArmorPlateGeometry(0.115, 0.32, 0.034));
    const bootGeo = this.trackGeo(new THREE.BoxGeometry(0.125, 0.092, 0.26));

    // Left Leg
    this.leftHip = new THREE.Group();
    this.leftHip.position.set(-0.145 * this.spec.torsoScaleX, -0.05, 0);
    this.pelvis.add(this.leftHip);

    const lThigh = new THREE.Mesh(thighGeo, this.clothMat);
    lThigh.castShadow = true;
    this.leftHip.add(lThigh);

    this.leftKnee = new THREE.Group();
    this.leftKnee.position.set(0, -0.44, 0);
    this.leftHip.add(this.leftKnee);

    const lKneeCap = new THREE.Mesh(kneeCapGeo, trimMat);
    lKneeCap.position.set(0, 0.01, 0.075);
    this.leftKnee.add(lKneeCap);

    const lShin = new THREE.Mesh(shinGeo, darkWrapMat);
    lShin.castShadow = true;
    this.leftKnee.add(lShin);

    const lGreave = new THREE.Mesh(shinPlateGeo, this.armorMat);
    lGreave.castShadow = true;
    lGreave.position.set(0, -0.2, 0.058);
    this.leftKnee.add(lGreave);

    this.leftAnkle = new THREE.Group();
    this.leftAnkle.position.set(0, -0.42, 0);
    this.leftKnee.add(this.leftAnkle);

    const lBoot = new THREE.Mesh(bootGeo, darkWrapMat);
    lBoot.castShadow = true;
    lBoot.position.set(0, -0.02, 0.06);
    this.leftAnkle.add(lBoot);

    // Right Leg
    this.rightHip = new THREE.Group();
    this.rightHip.position.set(0.145 * this.spec.torsoScaleX, -0.05, 0);
    this.pelvis.add(this.rightHip);

    const rThigh = new THREE.Mesh(thighGeo, this.clothMat);
    rThigh.castShadow = true;
    this.rightHip.add(rThigh);

    this.rightKnee = new THREE.Group();
    this.rightKnee.position.set(0, -0.44, 0);
    this.rightHip.add(this.rightKnee);

    const rKneeCap = new THREE.Mesh(kneeCapGeo, trimMat);
    rKneeCap.position.set(0, 0.01, 0.075);
    this.rightKnee.add(rKneeCap);

    const rShin = new THREE.Mesh(shinGeo, darkWrapMat);
    rShin.castShadow = true;
    this.rightKnee.add(rShin);

    const rGreave = new THREE.Mesh(shinPlateGeo, this.armorMat);
    rGreave.castShadow = true;
    rGreave.position.set(0, -0.2, 0.058);
    this.rightKnee.add(rGreave);

    this.rightAnkle = new THREE.Group();
    this.rightAnkle.position.set(0, -0.42, 0);
    this.rightKnee.add(this.rightAnkle);

    const rBoot = new THREE.Mesh(bootGeo, darkWrapMat);
    rBoot.castShadow = true;
    rBoot.position.set(0, -0.02, 0.06);
    this.rightAnkle.add(rBoot);
  }

  private buildWarriorHeadgear(
    accentMat: THREE.Material,
    trimMat: THREE.Material
  ): void {
    const style = this.spec.headgear;

    if (style === 'shinobi_cowl') {
      // Shadow Ninja: Wrapped cowl, crimson hachimaki headband & engraved steel hitai-ate
      const cowlRidge = this.makeMesh(new THREE.BoxGeometry(0.04, 0.05, 0.25), this.armorMat);
      cowlRidge.position.set(0, 0.3, -0.01);
      this.head.add(cowlRidge);

      const headband = this.makeMesh(new THREE.CylinderGeometry(0.144, 0.146, 0.055, 16), accentMat);
      headband.position.set(0, 0.235, 0.005);
      this.head.add(headband);

      const foreheadPlate = this.makeMesh(
        createSculptedArmorPlateGeometry(0.16, 0.052, 0.028),
        trimMat
      );
      foreheadPlate.position.set(0, 0.236, 0.142);
      this.head.add(foreheadPlate);
      return;
    }

    if (style === 'storm_visor') {
      // Storm Ninja: Sleek aerodynamic blue helm, silver gale side-fins & crescent forehead crest
      const aeroCrown = this.makeMesh(
        new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        this.armorMat
      );
      aeroCrown.position.set(0, 0.2, 0);
      this.head.add(aeroCrown);

      const silverBand = this.makeMesh(new THREE.CylinderGeometry(0.148, 0.15, 0.044, 16), trimMat);
      silverBand.position.set(0, 0.228, 0.004);
      this.head.add(silverBand);

      const finGeo = this.trackGeo(createStormFinGeometry());
      const rFin = new THREE.Mesh(finGeo, trimMat);
      rFin.castShadow = true;
      rFin.position.set(0.135, 0.21, -0.02);
      rFin.rotation.y = -0.55;
      this.head.add(rFin);

      const lFin = new THREE.Mesh(finGeo, trimMat);
      lFin.castShadow = true;
      lFin.scale.x = -1;
      lFin.position.set(-0.135, 0.21, -0.02);
      lFin.rotation.y = 0.55;
      this.head.add(lFin);

      const centerSpike = this.makeMesh(new THREE.ConeGeometry(0.032, 0.14, 6), accentMat);
      centerSpike.position.set(0, 0.285, 0.145);
      centerSpike.rotation.x = 0.28;
      this.head.add(centerSpike);
      return;
    }

    // Samurai Kabuto base (shared architectural craft, differentiated clearly between Ronin & Iron Samurai)
    const isIron = style === 'iron_kabuto';
    const helmetBowl = this.makeMesh(
      new THREE.SphereGeometry(isIron ? 0.175 : 0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.armorMat
    );
    helmetBowl.position.set(0, 0.21, 0);
    this.head.add(helmetBowl);

    const visor = this.makeMesh(
      new THREE.BoxGeometry(isIron ? 0.26 : 0.24, 0.03, 0.095),
      isIron ? accentMat : trimMat
    );
    visor.position.set(0, 0.22, 0.145);
    visor.rotation.x = 0.22;
    this.head.add(visor);

    // Layered Shikoro neck guards
    const tiers = isIron ? 3 : 2;
    for (let tier = 0; tier < tiers; tier++) {
      const shikoro = this.makeMesh(
        new THREE.CylinderGeometry(
          0.168 + tier * 0.024,
          0.205 + tier * 0.03,
          0.062,
          12,
          1,
          true,
          Math.PI * 0.65,
          Math.PI * 1.7
        ),
        tier === 1 && isIron ? accentMat : this.armorMat
      );
      shikoro.position.set(0, 0.155 - tier * 0.052, -0.02);
      this.head.add(shikoro);
    }

    if (isIron) {
      // Iron Samurai: Regal golden Maedate sun-disc + broad imperial crest wings + crown spire
      const sunDisc = this.makeMesh(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 16), trimMat);
      sunDisc.rotation.x = Math.PI / 2;
      sunDisc.position.set(0, 0.295, 0.158);
      this.head.add(sunDisc);

      const broadHornGeo = this.trackGeo(createCrescentHornGeometry(1.18));
      const rWing = new THREE.Mesh(broadHornGeo, accentMat);
      rWing.castShadow = true;
      rWing.position.set(0.035, 0.245, 0.15);
      rWing.rotation.z = -0.25;
      this.head.add(rWing);

      const lWing = new THREE.Mesh(broadHornGeo, accentMat);
      lWing.castShadow = true;
      lWing.scale.x = -1;
      lWing.position.set(-0.035, 0.245, 0.15);
      lWing.rotation.z = 0.25;
      this.head.add(lWing);

      const crownRidge = this.makeMesh(new THREE.BoxGeometry(0.045, 0.065, 0.28), accentMat);
      crownRidge.position.set(0, 0.365, -0.01);
      this.head.add(crownRidge);
    } else {
      // Crimson Ronin: Sculpted golden Kuwagata crescent horns + center medallion
      const crestDisk = this.makeMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 12), accentMat);
      crestDisk.rotation.x = Math.PI / 2;
      crestDisk.position.set(0, 0.26, 0.155);
      this.head.add(crestDisk);

      const hornGeo = this.trackGeo(createCrescentHornGeometry(1.0));
      const rHorn = new THREE.Mesh(hornGeo, accentMat);
      rHorn.castShadow = true;
      rHorn.position.set(0.02, 0.25, 0.15);
      this.head.add(rHorn);

      const lHorn = new THREE.Mesh(hornGeo, accentMat);
      lHorn.castShadow = true;
      lHorn.scale.x = -1;
      lHorn.position.set(-0.02, 0.25, 0.15);
      this.head.add(lHorn);
    }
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

  public setSlashColor(hex: number): void {
    this.slashOuterMat.color.setHex(hex);
  }

  public update(
    state: FighterRuntimeState,
    dt: number,
    elapsed: number,
    overrideYaw?: number
  ): void {
    this.root.position.x = state.x;
    const targetRotY =
      overrideYaw !== undefined ? overrideYaw : state.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    this.root.rotation.y = THREE.MathUtils.damp(this.root.rotation.y, targetRotY, 16, dt);

    if (state.flashTimer > 0) {
      this.armorMat.emissive.setHex(0xffffff);
      this.armorMat.emissiveIntensity = 0.9 * Math.min(1, state.flashTimer * 6);
    } else {
      this.armorMat.emissive.copy(this.baseArmorEmissive);
      this.armorMat.emissiveIntensity = 0.38;
    }

    this.computeTargetPose(state.action, state.actionTime, state.actionDuration, state.vx, elapsed);

    const isSnapAction =
      state.action === 'left_strike' ||
      state.action === 'right_strike' ||
      state.action === 'finisher' ||
      state.action === 'kick' ||
      state.action === 'hitstun';
    const dampRate = isSnapAction ? 26 : 16;

    const p = this.currentPose;
    const t = this.targetPose;

    p.pelvisY = THREE.MathUtils.damp(p.pelvisY, t.pelvisY, dampRate, dt);
    p.pelvisZ = THREE.MathUtils.damp(p.pelvisZ, t.pelvisZ, dampRate, dt);
    p.pelvisRotX = THREE.MathUtils.damp(p.pelvisRotX, t.pelvisRotX, dampRate, dt);
    p.pelvisRotY = THREE.MathUtils.damp(p.pelvisRotY, t.pelvisRotY, dampRate, dt);
    p.torsoRotX = THREE.MathUtils.damp(p.torsoRotX, t.torsoRotX, dampRate, dt);
    p.torsoRotY = THREE.MathUtils.damp(p.torsoRotY, t.torsoRotY, dampRate, dt);
    p.torsoRotZ = THREE.MathUtils.damp(p.torsoRotZ, t.torsoRotZ, dampRate, dt);
    p.headRotX = THREE.MathUtils.damp(p.headRotX, t.headRotX, dampRate, dt);
    p.headRotY = THREE.MathUtils.damp(p.headRotY, t.headRotY, dampRate, dt);

    p.lShoulderX = THREE.MathUtils.damp(p.lShoulderX, t.lShoulderX, dampRate, dt);
    p.lShoulderY = THREE.MathUtils.damp(p.lShoulderY, t.lShoulderY, dampRate, dt);
    p.lShoulderZ = THREE.MathUtils.damp(p.lShoulderZ, t.lShoulderZ, dampRate, dt);
    p.lElbowX = THREE.MathUtils.damp(p.lElbowX, t.lElbowX, dampRate, dt);

    p.rShoulderX = THREE.MathUtils.damp(p.rShoulderX, t.rShoulderX, dampRate, dt);
    p.rShoulderY = THREE.MathUtils.damp(p.rShoulderY, t.rShoulderY, dampRate, dt);
    p.rShoulderZ = THREE.MathUtils.damp(p.rShoulderZ, t.rShoulderZ, dampRate, dt);
    p.rElbowX = THREE.MathUtils.damp(p.rElbowX, t.rElbowX, dampRate, dt);

    p.lHipX = THREE.MathUtils.damp(p.lHipX, t.lHipX, dampRate, dt);
    p.lHipZ = THREE.MathUtils.damp(p.lHipZ, t.lHipZ, dampRate, dt);
    p.lKneeX = THREE.MathUtils.damp(p.lKneeX, t.lKneeX, dampRate, dt);
    p.lAnkleX = THREE.MathUtils.damp(p.lAnkleX, t.lAnkleX, dampRate, dt);

    p.rHipX = THREE.MathUtils.damp(p.rHipX, t.rHipX, dampRate, dt);
    p.rHipZ = THREE.MathUtils.damp(p.rHipZ, t.rHipZ, dampRate, dt);
    p.rKneeX = THREE.MathUtils.damp(p.rKneeX, t.rKneeX, dampRate, dt);
    p.rAnkleX = THREE.MathUtils.damp(p.rAnkleX, t.rAnkleX, dampRate, dt);

    p.swordRotX = THREE.MathUtils.damp(p.swordRotX, t.swordRotX, dampRate, dt);
    p.swordRotZ = THREE.MathUtils.damp(p.swordRotZ, t.swordRotZ, dampRate, dt);
    p.slashOpacity = THREE.MathUtils.damp(p.slashOpacity, t.slashOpacity, 30, dt);
    p.slashScale = THREE.MathUtils.damp(p.slashScale, t.slashScale, 22, dt);
    p.dodgeAura = THREE.MathUtils.damp(p.dodgeAura, t.dodgeAura, 18, dt);

    // Kinematic grounded-foot height compensation so boots sit flush on courtyard stone
    let groundedPelvisY = p.pelvisY;
    if (state.action !== 'knockdown' && state.action !== 'finisher') {
      const lFootDrop = 0.05 + 0.44 * Math.cos(p.lHipX) + 0.42 * Math.cos(p.lHipX + p.lKneeX) + 0.065;
      const rFootDrop = 0.05 + 0.44 * Math.cos(p.rHipX) + 0.42 * Math.cos(p.rHipX + p.rKneeX) + 0.065;
      const lowestFootReach = Math.max(lFootDrop, rFootDrop);
      groundedPelvisY = Math.max(0.46, Math.min(p.pelvisY, lowestFootReach));
    }

    this.pelvis.position.set(0, groundedPelvisY, p.pelvisZ);
    this.pelvis.rotation.set(p.pelvisRotX, p.pelvisRotY, 0);
    this.torso.rotation.set(p.torsoRotX, p.torsoRotY, p.torsoRotZ);
    this.head.rotation.set(p.headRotX, p.headRotY, 0);

    this.leftShoulder.rotation.set(p.lShoulderX, p.lShoulderY, p.lShoulderZ);
    this.leftElbow.rotation.x = p.lElbowX;
    this.rightShoulder.rotation.set(p.rShoulderX, p.rShoulderY, p.rShoulderZ);
    this.rightElbow.rotation.x = p.rElbowX;

    this.leftHip.rotation.set(p.lHipX, 0, p.lHipZ);
    this.leftKnee.rotation.x = p.lKneeX;
    this.leftAnkle.rotation.x = p.lAnkleX;
    this.rightHip.rotation.set(p.rHipX, 0, p.rHipZ);
    this.rightKnee.rotation.x = p.rKneeX;
    this.rightAnkle.rotation.x = p.rAnkleX;

    this.swordPivot.rotation.set(p.swordRotX, 0, p.swordRotZ);

    const windRate = this.spec.idleStyle === 'agile' ? 5.8 : 4.4;
    const wind = Math.sin(elapsed * windRate + (this.id === 'player' ? 0 : 2.1)) * 0.18;
    const speedTrail = Math.min(0.7, Math.abs(state.vx) * 0.14);
    this.scarfTail1.rotation.x = 0.48 + wind + speedTrail;
    this.scarfTail1.rotation.z = wind * 0.35;
    this.scarfTail2.rotation.x = 0.64 - wind * 0.8 + speedTrail;
    this.scarfTail2.rotation.z = -wind * 0.4;

    this.slashOuterMat.opacity = p.slashOpacity;
    this.slashInnerMat.opacity = p.slashOpacity * 0.85;
    const showSlash = p.slashOpacity > 0.02;
    this.slashArcOuter.visible = showSlash;
    this.slashArcInner.visible = showSlash;
    this.slashArcOuter.scale.setScalar(p.slashScale);
    this.slashArcInner.scale.setScalar(p.slashScale * 0.96);

    const spinAngle =
      state.action === 'finisher'
        ? state.actionTime * 18
        : state.action === 'left_strike'
          ? 0.9 - state.actionTime * 9.5
          : -0.65 + state.actionTime * 10.5;
    this.slashArcOuter.rotation.z = spinAngle;
    this.slashArcInner.rotation.z = spinAngle * 1.04;

    const guardTarget = state.action === 'block' ? 0.58 + Math.sin(elapsed * 13) * 0.12 : 0;
    this.guardRingMat.opacity = THREE.MathUtils.damp(this.guardRingMat.opacity, guardTarget, 18, dt);
    this.guardRingMesh.visible = this.guardRingMat.opacity > 0.02;
    this.guardRingMesh.rotation.z = elapsed * 2.8;

    this.dodgeVeilMat.opacity = p.dodgeAura * 0.36;
    this.dodgeVeilMesh.visible = p.dodgeAura > 0.03;
    this.dodgeVeilMesh.rotation.y = elapsed * 7;

    const shadowScale = state.action === 'knockdown' ? 1.5 : state.action === 'dodge' ? 1.2 : 1.0;
    this.contactShadow.scale.setScalar(
      THREE.MathUtils.damp(this.contactShadow.scale.x, shadowScale, 12, dt)
    );
  }

  private computeTargetPose(
    action: FighterAction,
    actionTime: number,
    actionDuration: number,
    vx: number,
    elapsed: number
  ): void {
    const t = this.targetPose;
    Object.assign(t, DEFAULT_POSE);

    const phaseOffset = this.id === 'player' ? 0 : 1.5;
    const breathe = Math.sin(elapsed * 3.1 + phaseOffset);
    const sway = Math.cos(elapsed * 1.65 + phaseOffset);
    const progress = actionDuration > 0 ? Math.min(1, actionTime / actionDuration) : 0;

    if (action === 'idle') {
      // Distinct signature fighting stance & idle rhythm for each of the 4 playable warriors
      if (this.spec.idleStyle === 'heavy') {
        // Crimson Ronin: Aggressive predatory forward lean, heavy blade poised wide
        const pulse = Math.sin(elapsed * 2.4 + phaseOffset);
        t.pelvisY = 0.89 + pulse * 0.018;
        t.torsoRotX = 0.17 + pulse * 0.03;
        t.torsoRotY = -0.38 + sway * 0.05;
        t.headRotX = -0.1;
        t.headRotY = 0.34;
        t.lShoulderX = -0.78 + pulse * 0.06;
        t.lElbowX = -1.28;
        t.rShoulderX = -0.38 - pulse * 0.05;
        t.rShoulderZ = -0.36;
        t.rElbowX = -0.58;
        t.swordRotX = 0.56;
        t.lHipX = -0.34;
        t.lKneeX = 0.56;
        t.rHipX = 0.32;
        t.rKneeX = 0.5;
      } else if (this.spec.idleStyle === 'agile') {
        // Storm Ninja: Quick rhythmic shinobi bounce, coiled high-tempo guard
        const hop = Math.sin(elapsed * 5.2 + phaseOffset);
        const hop2 = Math.cos(elapsed * 2.6 + phaseOffset);
        t.pelvisY = 0.91 + Math.abs(hop) * 0.032;
        t.torsoRotX = 0.16 + hop * 0.025;
        t.torsoRotY = -0.42 + hop2 * 0.08;
        t.headRotY = 0.38;
        t.lShoulderX = -0.96 + hop * 0.09;
        t.lShoulderY = 0.35;
        t.lElbowX = -1.42;
        t.rShoulderX = -0.92 - hop * 0.09;
        t.rShoulderY = -0.22;
        t.rElbowX = -1.16;
        t.swordRotX = -0.22;
        t.swordRotZ = 0.24;
        t.lHipX = -0.32 + hop * 0.06;
        t.lKneeX = 0.54 - hop * 0.06;
        t.rHipX = 0.32 - hop * 0.06;
        t.rKneeX = 0.5 + hop * 0.06;
      } else if (this.spec.idleStyle === 'fortress') {
        // Iron Samurai: Calm, upright immovable fortress stance, ceremonial two-hand high-center blade poise
        const calm = Math.sin(elapsed * 2.0 + phaseOffset);
        t.pelvisY = 0.94 + calm * 0.012;
        t.torsoRotX = 0.04 + calm * 0.015;
        t.torsoRotY = -0.14 + sway * 0.02;
        t.headRotX = -0.02;
        t.headRotY = 0.12;
        t.lShoulderX = -0.74 + calm * 0.03;
        t.lShoulderY = 0.42;
        t.lElbowX = -1.18;
        t.rShoulderX = -0.84 + calm * 0.03;
        t.rShoulderY = -0.36;
        t.rElbowX = -0.92;
        t.swordRotX = -0.32;
        t.swordRotZ = 0.28;
        t.lHipX = -0.22;
        t.lHipZ = 0.18;
        t.lKneeX = 0.38;
        t.rHipX = 0.22;
        t.rHipZ = -0.18;
        t.rKneeX = 0.38;
      } else {
        // Shadow Ninja: Classic balanced coiled shinobi guard
        t.pelvisY = 0.92 + breathe * 0.02;
        t.torsoRotX = 0.11 + breathe * 0.026;
        t.torsoRotY = -0.28 + sway * 0.04;
        t.lShoulderX = -0.58 + breathe * 0.05;
        t.rShoulderX = -0.72 - breathe * 0.05;
        t.lKneeX = 0.46 - breathe * 0.04;
        t.rKneeX = 0.42 - breathe * 0.04;
      }
      return;
    }

    if (action === 'move') {
      const cycle = Math.sin(elapsed * 11.8);
      const cosC = Math.cos(elapsed * 11.8);
      const dirSign = Math.sign(vx || 1);
      t.pelvisY = 0.91 + Math.abs(cycle) * 0.035;
      t.torsoRotX = 0.16 * dirSign;
      t.torsoRotY = -0.2 + cycle * 0.15;
      t.lHipX = -0.22 + cycle * 0.54;
      t.lKneeX = Math.max(0.14, 0.42 + cosC * 0.32);
      t.lAnkleX = -(t.lHipX + t.lKneeX) * 0.72;
      t.rHipX = -0.22 - cycle * 0.54;
      t.rKneeX = Math.max(0.14, 0.42 - cosC * 0.32);
      t.rAnkleX = -(t.rHipX + t.rKneeX) * 0.72;
      t.lShoulderX = -0.58 - cycle * 0.26;
      t.rShoulderX = -0.74 + cycle * 0.22;
      return;
    }

    if (action === 'left_strike') {
      if (progress < 0.22) {
        const a = progress / 0.22;
        t.pelvisY = 0.89;
        t.torsoRotY = -0.28 - a * 0.34;
        t.lShoulderX = -0.4 + a * 0.3;
        t.lElbowX = -1.45;
      } else {
        const s = Math.sin(((progress - 0.22) / 0.78) * Math.PI);
        t.pelvisY = 0.88;
        t.pelvisZ = s * 0.3;
        t.torsoRotX = 0.24 * s;
        t.torsoRotY = -0.5 + s * 1.32;
        t.headRotY = 0.28 - s * 0.72;
        t.lShoulderX = -0.52 - s * 1.15;
        t.lShoulderY = 0.25 - s * 0.45;
        t.lElbowX = -1.25 + s * 1.16;
        t.rShoulderX = -0.45 + s * 0.5;
        t.rElbowX = -1.25;
        t.lHipX = -0.48;
        t.lKneeX = 0.62;
        t.rHipX = 0.44;
        t.rKneeX = 0.35;
        t.slashOpacity = progress > 0.24 && progress < 0.7 ? 0.72 : 0;
        t.slashScale = 0.94;
      }
      return;
    }

    if (action === 'right_strike') {
      if (progress < 0.26) {
        const w = progress / 0.26;
        t.pelvisY = 0.87;
        t.torsoRotX = 0.06;
        t.torsoRotY = -0.28 - w * 0.85;
        t.rShoulderX = -0.85 - w * 1.25;
        t.rShoulderZ = -0.35 - w * 0.6;
        t.rElbowX = -0.9;
        t.swordRotX = 0.72;
      } else {
        const s = Math.sin(((progress - 0.26) / 0.74) * Math.PI);
        t.pelvisY = 0.86;
        t.pelvisZ = s * 0.38;
        t.torsoRotX = 0.28 * s;
        t.torsoRotY = -1.05 + s * 2.18;
        t.headRotY = -0.36;
        t.rShoulderX = -1.6 + s * 0.95;
        t.rShoulderY = -0.45 + s * 1.22;
        t.rShoulderZ = -0.78 + s * 1.05;
        t.rElbowX = -0.22;
        t.lShoulderX = -0.3 + s * 0.65;
        t.lHipX = -0.52;
        t.lKneeX = 0.68;
        t.rHipX = 0.46;
        t.rKneeX = 0.36;
        t.swordRotX = 1.02;
        t.swordRotZ = 0.58;
        t.slashOpacity = progress > 0.26 && progress < 0.76 ? 0.92 : 0;
        t.slashScale = 1.24;
      }
      return;
    }

    if (action === 'kick') {
      const k = Math.sin(progress * Math.PI);
      const snap =
        progress > 0.22 && progress < 0.7 ? Math.sin(((progress - 0.22) / 0.48) * Math.PI) : 0;
      t.pelvisY = 0.91;
      t.pelvisZ = k * 0.24;
      t.torsoRotX = -0.25 * k;
      t.torsoRotY = -0.38 + k * 0.95;
      t.torsoRotZ = 0.32 * k;
      t.rHipX = -1.72 * k;
      t.rHipZ = -0.38 * k;
      t.rKneeX = 1.15 - snap * 1.02;
      t.lHipX = 0.12;
      t.lKneeX = 0.26;
      t.lAnkleX = -0.35;
      t.lShoulderX = -0.85;
      t.rShoulderX = -0.25;
      t.slashOpacity = progress > 0.24 && progress < 0.68 ? 0.68 : 0;
      t.slashScale = 0.98;
      return;
    }

    if (action === 'finisher') {
      const arc = Math.sin(progress * Math.PI);
      t.pelvisY = 0.88 + arc * 0.26;
      t.pelvisZ = arc * 0.5;
      t.pelvisRotY = progress * Math.PI * 2;
      t.torsoRotX = 0.28;
      t.rShoulderX = -1.5;
      t.rShoulderZ = -0.95;
      t.rElbowX = -0.14;
      t.lShoulderX = -1.25;
      t.lShoulderZ = 0.74;
      t.lHipX = -0.45 * arc;
      t.lKneeX = 0.75 * arc;
      t.rHipX = 0.35 * arc;
      t.rKneeX = 0.65 * arc;
      t.swordRotX = 1.18;
      t.swordRotZ = 0.42;
      t.slashOpacity = progress > 0.14 && progress < 0.86 ? 0.98 : 0;
      t.slashScale = 1.58;
      return;
    }

    if (action === 'block') {
      t.pelvisY = 0.84;
      t.torsoRotX = 0.08;
      t.torsoRotY = 0.04;
      t.lShoulderX = -1.42;
      t.lShoulderY = 0.56;
      t.lShoulderZ = 0.08;
      t.lElbowX = -1.36;
      t.rShoulderX = -1.46;
      t.rShoulderY = -0.58;
      t.rShoulderZ = -0.16;
      t.rElbowX = -1.2;
      t.swordRotX = -0.48;
      t.swordRotZ = 0.96;
      t.lHipX = -0.42;
      t.lKneeX = 0.72;
      t.lAnkleX = -0.3;
      t.rHipX = 0.32;
      t.rKneeX = 0.62;
      t.rAnkleX = -0.28;
      return;
    }

    if (action === 'dodge') {
      const crouch = Math.sin(Math.min(1, progress * 1.1) * Math.PI);
      t.pelvisY = 0.92 - crouch * 0.38;
      t.pelvisZ = -crouch * 0.28;
      t.torsoRotX = 0.58 * crouch;
      t.headRotX = -0.28 * crouch;
      t.lHipX = -1.02 * crouch;
      t.lKneeX = 1.56 * crouch;
      t.lAnkleX = -0.52 * crouch;
      t.rHipX = -0.82 * crouch;
      t.rKneeX = 1.44 * crouch;
      t.rAnkleX = -0.48 * crouch;
      t.lShoulderX = -0.92;
      t.rShoulderX = -0.38;
      t.dodgeAura = crouch;
      return;
    }

    if (action === 'hitstun') {
      const recoil = Math.sin(progress * Math.PI);
      t.pelvisY = 0.87;
      t.pelvisZ = -recoil * 0.28;
      t.torsoRotX = -0.46 * recoil;
      t.torsoRotY = 0.36 * recoil;
      t.headRotX = -0.38 * recoil;
      t.lShoulderX = -0.32;
      t.lShoulderZ = 0.7 * recoil;
      t.rShoulderX = -0.32;
      t.rShoulderZ = -0.7 * recoil;
      return;
    }

    if (action === 'knockdown') {
      const fall = Math.min(1, progress * 1.45);
      const eased = 1 - Math.pow(1 - fall, 3);
      t.pelvisY = 0.92 - eased * 0.74;
      t.pelvisRotX = -eased * (Math.PI * 0.47);
      t.torsoRotX = -0.16 * eased;
      t.lShoulderX = -0.4 * eased;
      t.lShoulderZ = 0.88 * eased;
      t.rShoulderX = -0.3 * eased;
      t.rShoulderZ = -0.88 * eased;
      t.lHipX = 0.16 * eased;
      t.lKneeX = 0.36 * eased;
      t.rHipX = -0.1 * eased;
      t.rKneeX = 0.26 * eased;
      return;
    }

    if (action === 'victory') {
      // Dramatic blade salute & honorable bow flourish
      const flourish = Math.sin(Math.min(1, progress * 1.1) * Math.PI);
      const holdWave = Math.sin(elapsed * 2.4) * 0.04;
      t.pelvisY = 0.95;
      t.torsoRotX = 0.12 + flourish * 0.22;
      t.torsoRotY = -0.18;
      t.headRotX = -0.05 + flourish * 0.12;
      t.lShoulderX = -0.42;
      t.lElbowX = -0.95;
      t.rShoulderX = -2.15 + holdWave;
      t.rShoulderZ = -0.25;
      t.rElbowX = -0.24;
      t.swordRotX = -0.18;
      t.swordRotZ = 0.15;
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
  }
}
