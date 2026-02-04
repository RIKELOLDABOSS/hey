import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { World } from './world.js';

// Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88ccff);
scene.fog = new THREE.FogExp2(0x88ccff, 0.01);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// World
const world = new World();
const chunkMeshes = {};
const material = new THREE.MeshStandardMaterial({ vertexColors: true });

function updateChunks() {
    const px = Math.floor(camera.position.x / world.chunkSize);
    const py = Math.floor(camera.position.y / world.chunkSize);
    const pz = Math.floor(camera.position.z / world.chunkSize);

    const range = 4;
    for (let cx = px - range; cx <= px + range; cx++) {
        for (let cy = py - range; cy <= py + range; cy++) {
            for (let cz = pz - range; cz <= pz + range; cz++) {
                const key = world.getChunkKey(cx, cy, cz);
                if (!chunkMeshes[key]) {
                    world.generateChunk(cx, cy, cz);
                    const geometry = world.generateGeometry(cx, cy, cz);
                    const mesh = new THREE.Mesh(geometry, material);
                    mesh.position.set(cx * world.chunkSize, cy * world.chunkSize, cz * world.chunkSize);
                    scene.add(mesh);
                    chunkMeshes[key] = mesh;
                }
            }
        }
    }
}

// Controls
const controls = new PointerLockControls(camera, document.body);
const instructions = document.getElementById('instructions');

document.addEventListener('click', () => {
    controls.lock();
});

controls.addEventListener('lock', () => {
    instructions.style.display = 'none';
});

controls.addEventListener('unlock', () => {
    instructions.style.display = 'block';
});

camera.position.y = 20;
camera.position.z = 5;

// Movement
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const keys = {};

document.addEventListener('keydown', (e) => { keys[e.code] = true; });
document.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
sunLight.position.set(10, 20, 10);
scene.add(sunLight);

// Render loop
let prevTime = performance.now();
function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = Math.min((time - prevTime) / 1000, 0.1);

    if (controls.isLocked) {
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= velocity.y * 10.0 * delta;

        direction.z = Number(keys['KeyW'] || false) - Number(keys['KeyS'] || false);
        direction.x = Number(keys['KeyD'] || false) - Number(keys['KeyA'] || false);
        direction.y = Number(keys['Space'] || false) - Number(keys['ShiftLeft'] || false);
        direction.normalize();

        if (keys['KeyW'] || keys['KeyS']) velocity.z -= direction.z * 400.0 * delta;
        if (keys['KeyA'] || keys['KeyD']) velocity.x -= direction.x * 400.0 * delta;
        if (keys['Space'] || keys['ShiftLeft']) velocity.y -= direction.y * 400.0 * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);
        camera.position.y += velocity.y * delta;

        updateChunks();
    }

    renderer.render(scene, camera);
    prevTime = time;
}

updateChunks();
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
