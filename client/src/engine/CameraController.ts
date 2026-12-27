import * as THREE from 'three';

export interface CameraPreset {
  target: THREE.Vector3;
  height: number;
  distance: number;
  yaw: number;
}

const PRESETS: Record<1 | 2 | 3, CameraPreset> = {
  // 1: Overview (Toàn Cảnh)
  1: { target: new THREE.Vector3(0, 0, 0.5), height: 28, distance: 25, yaw: 0 },
  // 2: Boss Arena / Confluence (Cận Cảnh Hợp Lưu)
  2: { target: new THREE.Vector3(7, 0, 1.0), height: 18, distance: 16, yaw: -0.1 },
  // 3: Cinematic Low-Angle (Góc Thấp Điện Ảnh)
  3: { target: new THREE.Vector3(6, 0.5, 1.0), height: 11.5, distance: 20, yaw: -0.32 },
};

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private target = new THREE.Vector3(0, 0, 0.5);
  private goalTarget = new THREE.Vector3(0, 0, 0.5);
  private height = 28;
  private goalHeight = 28;
  private distance = 25;
  private goalDistance = 25;
  private yaw = 0;
  private goalYaw = 0;

  private keys = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private dom: HTMLElement;

  constructor(aspect: number, dom: HTMLElement) {
    this.dom = dom;
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 180);
    this.applyImmediate();
    this.bindEvents();
  }

  private bindEvents(): void {
    this.dom.addEventListener('contextmenu', this.onContextMenu);
    this.dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onPointerDown = (e: PointerEvent) => {
    if (e.button === 2) {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    const scale = 0.045 * (this.height / 24);
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    this.goalTarget.x -= (dx * cos + dy * sin) * scale;
    this.goalTarget.z -= (-dx * sin + dy * cos) * scale;
    this.clampTarget();
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * 1.8;
    this.goalHeight = Math.max(14, Math.min(32, this.goalHeight + delta));
    this.goalDistance = Math.max(12, Math.min(29, this.goalHeight * 0.89));
  };

  public setKey(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public clearKeys(): void {
    this.keys.clear();
  }

  public setPreset(n: 1 | 2 | 3): void {
    const p = PRESETS[n];
    this.goalTarget.copy(p.target);
    this.goalHeight = p.height;
    this.goalDistance = p.distance;
    this.goalYaw = p.yaw;
  }

  private clampTarget(): void {
    this.goalTarget.x = Math.max(-18, Math.min(18, this.goalTarget.x));
    this.goalTarget.z = Math.max(-12, Math.min(12, this.goalTarget.z));
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public update(dt: number): void {
    const panSpeed = 16 * dt;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      this.goalTarget.x -= sin * panSpeed;
      this.goalTarget.z -= cos * panSpeed;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.goalTarget.x += sin * panSpeed;
      this.goalTarget.z += cos * panSpeed;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      this.goalTarget.x -= cos * panSpeed;
      this.goalTarget.z += sin * panSpeed;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      this.goalTarget.x += cos * panSpeed;
      this.goalTarget.z -= sin * panSpeed;
    }
    const maxYaw = THREE.MathUtils.degToRad(35);
    if (this.keys.has('KeyQ')) this.goalYaw = Math.min(maxYaw, this.goalYaw + 1.1 * dt);
    if (this.keys.has('KeyE')) this.goalYaw = Math.max(-maxYaw, this.goalYaw - 1.1 * dt);

    this.clampTarget();

    const k = Math.min(1, dt * 8);
    this.target.lerp(this.goalTarget, k);
    this.height += (this.goalHeight - this.height) * k;
    this.distance += (this.goalDistance - this.distance) * k;
    this.yaw += (this.goalYaw - this.yaw) * k;

    this.applyImmediate();
  }

  private applyImmediate(): void {
    const cx = this.target.x + Math.sin(this.yaw) * this.distance;
    const cz = this.target.z + Math.cos(this.yaw) * this.distance;
    this.camera.position.set(cx, this.height, cz);
    this.camera.lookAt(this.target);
  }

  public dispose(): void {
    this.dom.removeEventListener('contextmenu', this.onContextMenu);
    this.dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.dom.removeEventListener('wheel', this.onWheel);
  }
}
