import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';

export class World {
    constructor(chunkSize = 16) {
        this.chunkSize = chunkSize;
        this.chunks = {}; // Key: "x,y,z", Value: Uint8Array
        this.generatedChunks = new Set();
        this.noise2D = createNoise2D();
        this.blockTypes = {
            0: { name: 'air', color: null, transparent: true },
            1: { name: 'grass', color: 0x55aa55, transparent: false },
            2: { name: 'dirt', color: 0x8b5a2b, transparent: false },
            3: { name: 'stone', color: 0x808080, transparent: false },
            4: { name: 'water', color: 0x4444ff, transparent: true },
            5: { name: 'wood', color: 0x5d4037, transparent: false },
            6: { name: 'leaves', color: 0x388e3c, transparent: false },
            7: { name: 'glow', color: 0xffffaa, transparent: false, emissive: true },
            8: { name: 'snow', color: 0xffffff, transparent: false },
            9: { name: 'sand', color: 0xdec58e, transparent: false }
        };
    }

    getChunkKey(x, y, z) {
        return `${x},${y},${z}`;
    }

    getChunkCoords(x, y, z) {
        return {
            cx: Math.floor(x / this.chunkSize),
            cy: Math.floor(y / this.chunkSize),
            cz: Math.floor(z / this.chunkSize),
            lx: (x % this.chunkSize + this.chunkSize) % this.chunkSize,
            ly: (y % this.chunkSize + this.chunkSize) % this.chunkSize,
            lz: (z % this.chunkSize + this.chunkSize) % this.chunkSize
        };
    }

    setVoxel(x, y, z, type) {
        const { cx, cy, cz, lx, ly, lz } = this.getChunkCoords(x, y, z);
        const key = this.getChunkKey(cx, cy, cz);
        if (!this.chunks[key]) {
            this.chunks[key] = new Uint8Array(this.chunkSize ** 3);
        }
        const index = lx + ly * this.chunkSize + lz * this.chunkSize * this.chunkSize;
        this.chunks[key][index] = type;
    }

    getVoxel(x, y, z) {
        const { cx, cy, cz, lx, ly, lz } = this.getChunkCoords(x, y, z);
        const key = this.getChunkKey(cx, cy, cz);
        const chunk = this.chunks[key];
        if (!chunk) return 0;
        const index = lx + ly * this.chunkSize + lz * this.chunkSize * this.chunkSize;
        return chunk[index];
    }

    generateChunk(cx, cy, cz) {
        const key = this.getChunkKey(cx, cy, cz);
        if (this.generatedChunks.has(key)) return;
        this.generatedChunks.add(key);

        if (!this.chunks[key]) {
            this.chunks[key] = new Uint8Array(this.chunkSize ** 3);
        }

        for (let lx = 0; lx < this.chunkSize; lx++) {
            for (let lz = 0; lz < this.chunkSize; lz++) {
                const x = cx * this.chunkSize + lx;
                const z = cz * this.chunkSize + lz;

                // Noise for height
                const noiseVal = this.noise2D(x / 50, z / 50);
                const h = Math.floor((noiseVal * 0.5 + 0.5) * 15) + 5;

                // Noise for biomes or features
                const featureNoise = this.noise2D(x / 10, z / 10);

                for (let ly = 0; ly < this.chunkSize; ly++) {
                    const y = cy * this.chunkSize + ly;

                    let type = 0;
                    if (y < h - 1) {
                        type = 3; // Stone
                    } else if (y < h) {
                        if (h > 15) {
                            type = 8; // Snow
                        } else if (h < 9) {
                            type = 9; // Sand
                        } else {
                            type = 1; // Grass
                        }
                    } else if (y < 8) {
                        type = 4; // Water
                    }

                    if (type !== 0) {
                        this.setVoxel(x, y, z, type);
                    }
                }

                // Random trees on grass
                if (h >= 9 && h <= 15 && featureNoise > 0.85 && lx > 2 && lx < 13 && lz > 2 && lz < 13) {
                    this.addTree(x, h, z);
                }

                // Random glow blocks
                if (featureNoise < -0.9 && h > 5) {
                    this.setVoxel(x, h - 1, z, 7);
                }
            }
        }
    }

    addTree(x, y, z) {
        // Trunk
        for (let i = 0; i < 4; i++) {
            this.setVoxel(x, y + i, z, 5);
        }
        // Leaves
        for (let ix = -1; ix <= 1; ix++) {
            for (let iy = 3; iy <= 4; iy++) {
                for (let iz = -1; iz <= 1; iz++) {
                    if (ix === 0 && iz === 0 && iy === 3) continue;
                    this.setVoxel(x + ix, y + iy, z + iz, 6);
                }
            }
        }
    }

    generateGeometry(cx, cy, cz) {
        const { chunkSize } = this;
        const vertices = [];
        const normals = [];
        const colors = [];
        const indices = [];
        let vertexCount = 0;

        const faces = [
            { // left (x-)
                dir: [-1, 0, 0],
                corners: [
                    [0, 1, 0],
                    [0, 0, 0],
                    [0, 1, 1],
                    [0, 0, 1],
                ],
            },
            { // right (x+)
                dir: [1, 0, 0],
                corners: [
                    [1, 1, 1],
                    [1, 0, 1],
                    [1, 1, 0],
                    [1, 0, 0],
                ],
            },
            { // bottom (y-)
                dir: [0, -1, 0],
                corners: [
                    [1, 0, 1],
                    [0, 0, 1],
                    [1, 0, 0],
                    [0, 0, 0],
                ],
            },
            { // top (y+)
                dir: [0, 1, 0],
                corners: [
                    [0, 1, 1],
                    [1, 1, 1],
                    [0, 1, 0],
                    [1, 1, 0],
                ],
            },
            { // back (z-)
                dir: [0, 0, -1],
                corners: [
                    [1, 1, 0],
                    [1, 0, 0],
                    [0, 1, 0],
                    [0, 0, 0],
                ],
            },
            { // front (z+)
                dir: [0, 0, 1],
                corners: [
                    [0, 1, 1],
                    [0, 0, 1],
                    [1, 1, 1],
                    [1, 0, 1],
                ],
            },
        ];

        for (let ly = 0; ly < chunkSize; ly++) {
            for (let lz = 0; lz < chunkSize; lz++) {
                for (let lx = 0; lx < chunkSize; lx++) {
                    const x = cx * chunkSize + lx;
                    const y = cy * chunkSize + ly;
                    const z = cz * chunkSize + lz;
                    const type = this.getVoxel(x, y, z);

                    if (type !== 0) {
                        const blockType = this.blockTypes[type];
                        const color = new THREE.Color(blockType.color);

                        for (const { dir, corners } of faces) {
                            const neighbor = this.getVoxel(x + dir[0], y + dir[1], z + dir[2]);
                            const neighborType = this.blockTypes[neighbor];

                            // Cull face if neighbor is opaque or same transparent type
                            let shouldDraw = false;
                            if (neighbor === 0) {
                                shouldDraw = true;
                            } else if (neighborType.transparent && neighbor !== type) {
                                shouldDraw = true;
                            }

                            if (shouldDraw) {
                                // Add face
                                for (const corner of corners) {
                                    vertices.push(lx + corner[0], ly + corner[1], lz + corner[2]);
                                    normals.push(...dir);
                                    colors.push(color.r, color.g, color.b);
                                }
                                indices.push(
                                    vertexCount, vertexCount + 1, vertexCount + 2,
                                    vertexCount + 2, vertexCount + 1, vertexCount + 3
                                );
                                vertexCount += 4;
                            }
                        }
                    }
                }
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        return geometry;
    }
}
