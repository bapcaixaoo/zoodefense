import * as THREE from 'three';

/**
 * Single locked tactical camera auto-fitted for the expanded 26x18 map
 * (52x36 world units, all 38 build slots, river, spawns, and Zoo Gate)
 * across 1366x768, 16:9, 16:10, and Fullscreen with HUD clearance.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly baseTarget = new THREE.Vector3(0, 0, 1.8);
  private readonly basePos = new THREE.Vector3(0, 36, 28);
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimeLeft = 0;

  // Expanded map safe bounds (GRID 26x18, TILE_SIZE 2.0 => x in [-25,25], z in [-17,17])
  private readonly pitchRad = THREE.MathUtils.degToRad(54);
  private readonly halfSpanX = 27.0;
  private readonly halfSpanZ = 18.8;

  constructor(aspect: number, dom: HTMLElement) {
    this.camera = new THREE.PerspectiveCamera(40, Math.max(0.5, aspect), 0.5, 260);
    dom.addEventListener('contextmenu', this.preventContext);
    this.fitLockedPose(aspect);
    this.applyImmediate();
  }

  private preventContext = (e: MouseEvent) => e.preventDefault();

  public fitLockedPose(aspect: number): void {
    const safeAspect = Math.max(0.8, aspect);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const tanV = Math.tan(vFov * 0.5);
    const tanH = tanV * safeAspect;

    const sinP = Math.sin(this.pitchRad);
    const cosP = Math.cos(this.pitchRad);

    // Extra margin accounts for TopHud & BottomHud bars on laptop screens
    const hudPadFactorV = 1.26;
    const hudPadFactorH = 1.08;

    const projectedHalfZ = this.halfSpanZ * sinP;
    const distV = (projectedHalfZ * hudPadFactorV) / tanV + this.halfSpanZ * cosP * 0.36;
    const distH = (this.halfSpanX * hudPadFactorH) / tanH;
    const dist = Math.max(36, Math.max(distV, distH));

    const targetZ = safeAspect < 1.55 ? 2.4 : 1.9;
    this.baseTarget.set(0, 0, targetZ);
    this.basePos.set(0, dist * sinP, targetZ + dist * cosP);
  }

  public shake(intensity = 0.35, duration = 0.25): void {
    if (intensity >= this.shakeIntensity || this.shakeTimeLeft <= 0) {
      this.shakeIntensity = Math.min(0.85, intensity);
      this.shakeDuration = Math.max(0.05, duration);
      this.shakeTimeLeft = this.shakeDuration;
    }
  }

  public resize(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.fitLockedPose(aspect);
    this.applyImmediate();
  }

  public update(dt: number): void {
    if (this.shakeTimeLeft > 0) {
      this.shakeTimeLeft = Math.max(0, this.shakeTimeLeft - dt);
      const decay = this.shakeDuration > 0 ? this.shakeTimeLeft / this.shakeDuration : 0;
      const amp = this.shakeIntensity * decay;
      const sx = (Math.random() - 0.5) * 2 * amp;
      const sy = (Math.random() - 0.5) * 2 * amp * 0.85;
      const sz = (Math.random() - 0.5) * 2 * amp * 0.65;
      this.camera.position.set(this.basePos.x + sx, this.basePos.y + sy, this.basePos.z + sz);
      this.camera.lookAt(this.baseTarget.x + sx * 0.25, this.baseTarget.y, this.baseTarget.z + sz * 0.25);
    } else {
      this.applyImmediate();
    }
  }

  private applyImmediate(): void {
    this.camera.position.copy(this.basePos);
    this.camera.lookAt(this.baseTarget);
  }

  public dispose(dom?: HTMLElement): void {
    dom?.removeEventListener('contextmenu', this.preventContext);
  }
}
