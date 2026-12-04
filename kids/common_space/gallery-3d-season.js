// kids/common_space/gallery-3d-season.js — 3D 전시관 시즌 장식 모듈 (12월 연말 방 등)
// 명세: docs/gallery_3d_hall_spec.md §8-4~§8-5. gallery-3d-scene.js 다음, gallery-3d-hall.js 앞에 싣는다.
(function () {
  "use strict";

  const SEASON_DECOR = Object.freeze({
    12: Object.freeze({
      key: "xmas",
      emoji: "🎄",
      tint: Object.freeze({
        neon: Object.freeze({ wall: "#3a1530", floor: "#16261c" }),
        pastel: Object.freeze({ wall: "#fbe8e2", floor: "#efe1cf" })
      }),
      garland: Object.freeze({
        colors: Object.freeze(["#ff4d5e", "#ffd34d", "#4dff8a", "#4dc3ff"]),
        spacing: 0.35,
        y: 3.25,
        sag: 0.12,
        swag: 1.6,
        radius: 0.045,
        twinkleSec: 0.6
      }),
      snow: Object.freeze({
        count: 60,
        speed: 0.35,
        size: Object.freeze({ neon: 0.07, pastel: 0.11 }),
        color: Object.freeze({ neon: "#ffffff", pastel: "#6fa8ff" })
      })
    })
  });

  const STEP_MIN_MS = 33;
  const DT_CAP_SEC = 0.1;
  const WALL_OFFSET = 0.01;
  const FLOOR_Y = 0.002;
  const SNOW_MIN_X = -3.5;
  const SNOW_MAX_X = 3.5;
  const SNOW_MIN_Y = 0.2;
  const SNOW_MAX_Y = 3.8;
  const SNOW_TEX_PX = 32;
  const HALF_PI = Math.PI / 2;

  function createSeededRng(seed) {
    let a = ((Number(seed) || 0) | 0) + 0x6d2b79f5;
    return function () {
      a = Math.imul(a ^ (a >>> 15), a | 1);
      a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
      return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
    };
  }

  function decorFor(room) {
    if (!room || typeof room.monthNum !== "number") {
      return null;
    }
    return SEASON_DECOR[room.monthNum] || null;
  }

  function labelFor(room, fallback) {
    const base = (room && room.label) || fallback || "";
    const decor = decorFor(room);
    if (!decor) {
      return base;
    }
    return base ? decor.emoji + " " + base : decor.emoji;
  }

  function snowPositions(count, box, seed) {
    const n = typeof count === "number" && count > 0 ? Math.floor(count) : 0;
    if (n === 0 || !box) {
      return [];
    }
    const rng = createSeededRng(seed);
    const dx = box.maxX - box.minX;
    const dy = box.maxY - box.minY;
    const dz = box.maxZ - box.minZ;
    const out = new Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      const o = i * 3;
      out[o] = box.minX + rng() * dx;
      out[o + 1] = box.minY + rng() * dy;
      out[o + 2] = box.minZ + rng() * dz;
    }
    return out;
  }

  function makeSnowTexture(THREE) {
    const canvas = document.createElement("canvas");
    canvas.width = SNOW_TEX_PX;
    canvas.height = SNOW_TEX_PX;
    const ctx = canvas.getContext("2d");
    const half = SNOW_TEX_PX / 2;
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half - 1);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.75)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SNOW_TEX_PX, SNOW_TEX_PX);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function addRoomTint(THREE, scene, room, decor, themeKey, hallW, hallH) {
    const len = room.zStart - room.zEnd;
    const midZ = (room.zStart + room.zEnd) / 2;
    const tint = decor.tint[themeKey];
    const wallX = hallW / 2 - WALL_OFFSET;

    const wallMat = new THREE.MeshLambertMaterial({
      color: tint.wall,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(len, hallH), wallMat);
    leftWall.position.set(-wallX, hallH / 2, midZ);
    leftWall.rotation.y = HALF_PI;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(len, hallH), wallMat);
    rightWall.position.set(wallX, hallH / 2, midZ);
    rightWall.rotation.y = -HALF_PI;
    scene.add(rightWall);

    const floorMat = new THREE.MeshLambertMaterial({
      color: tint.floor,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, len), floorMat);
    floor.position.set(0, FLOOR_Y, midZ);
    floor.rotation.x = -HALF_PI;
    scene.add(floor);
  }

  function addRoomGarlands(THREE, scene, room, decor, hallW) {
    const g = decor.garland;
    const len = room.zStart - room.zEnd;
    const count = Math.max(1, Math.floor(len / g.spacing));
    const bulbX = hallW / 2 - WALL_OFFSET - g.radius;
    const palette = g.colors.map((hex) => new THREE.Color(hex));
    const dummy = new THREE.Object3D();
    const meshes = [];

    for (const side of [-1, 1]) {
      const geo = new THREE.SphereGeometry(g.radius, 8, 6);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      for (let idx = 0; idx < count; idx += 1) {
        const dist = (idx + 0.5) * g.spacing;
        const bz = room.zStart - dist;
        const by = g.y - g.sag * Math.abs(Math.sin(Math.PI * (dist / g.swag)));
        dummy.position.set(side * bulbX, by, bz);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, palette[idx % palette.length]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      meshes.push(mesh);
    }

    return { meshes: meshes, count: count, palette: palette };
  }

  function addRoomSnow(THREE, scene, room, decor, themeKey) {
    const s = decor.snow;
    const box = {
      minX: SNOW_MIN_X,
      maxX: SNOW_MAX_X,
      minY: SNOW_MIN_Y,
      maxY: SNOW_MAX_Y,
      minZ: room.zEnd,
      maxZ: room.zStart
    };
    const arr = new Float32Array(snowPositions(s.count, box, room.index));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const map = makeSnowTexture(THREE);
    const mat = new THREE.PointsMaterial({
      size: s.size[themeKey],
      sizeAttenuation: true,
      map: map,
      transparent: true,
      depthWrite: false,
      color: s.color[themeKey]
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    return { box: box, positions: arr, geo: geo };
  }

  function build(state) {
    const { THREE, layout, scene, theme } = state;
    const C = window.Gallery3DLayout.CONST;
    const isPastel =
      Boolean(window.Gallery3DScene) && theme === window.Gallery3DScene.THEMES.pastel;
    const themeKey = isPastel ? "pastel" : "neon";
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const rooms = [];
    const layoutRooms = (layout && layout.rooms) || [];
    for (let i = 0; i < layoutRooms.length; i += 1) {
      const rm = layoutRooms[i];
      const decor = decorFor(rm);
      if (!decor || rm.zStart <= rm.zEnd) {
        continue;
      }
      addRoomTint(THREE, scene, rm, decor, themeKey, C.HALL_WIDTH, C.HALL_HEIGHT);
      const garland = addRoomGarlands(THREE, scene, rm, decor, C.HALL_WIDTH);
      const snow = addRoomSnow(THREE, scene, rm, decor, themeKey);
      rooms.push({
        zStart: rm.zStart,
        zEnd: rm.zEnd,
        decor: decor,
        garland: garland,
        snow: snow
      });
    }

    state.season = {
      rooms: rooms,
      reducedMotion: reducedMotion,
      lastStep: 0,
      twinkleAt: 0,
      colorShift: 0
    };
    return rooms.length;
  }

  function findActiveRoom(state) {
    if (!state || !state.season || !state.cam) {
      return null;
    }
    const z = state.cam.z;
    const rooms = state.season.rooms;
    for (let i = 0; i < rooms.length; i += 1) {
      const rm = rooms[i];
      const len = rm.zStart - rm.zEnd;
      if (len <= 2) {
        if (z <= rm.zStart && z >= rm.zEnd) return rm;
      } else {
        const hi = rm.zStart === 0 ? 0 : rm.zStart - 1;
        const lo = rm.zEnd + 1;
        if (z <= hi && z >= lo) return rm;
      }
    }
    return null;
  }

  function isActive(state) {
    if (!state || !state.season || state.season.reducedMotion) {
      return false;
    }
    return findActiveRoom(state) !== null;
  }

  function step(state, nowMs) {
    if (!isActive(state)) {
      return false;
    }
    const active = findActiveRoom(state);
    const sState = state.season;
    if (sState.lastStep === 0) {
      sState.lastStep = nowMs;
      sState.twinkleAt = nowMs;
      return false;
    }
    if (nowMs - sState.lastStep < STEP_MIN_MS) {
      return false;
    }
    const dt = Math.min((nowMs - sState.lastStep) / 1000, DT_CAP_SEC);
    sState.lastStep = nowMs;

    const snow = active.snow;
    const pos = snow.positions;
    const boxH = snow.box.maxY - snow.box.minY;
    const drop = active.decor.snow.speed * dt;
    for (let i = 1; i < pos.length; i += 3) {
      pos[i] -= drop;
      if (pos[i] < snow.box.minY) {
        pos[i] += boxH;
      }
    }
    snow.geo.attributes.position.needsUpdate = true;

    const twinkleMs = active.decor.garland.twinkleSec * 1000;
    if (nowMs - sState.twinkleAt >= twinkleMs) {
      sState.twinkleAt = nowMs;
      sState.colorShift += 1;
      const { meshes, count, palette } = active.garland;
      const pLen = palette.length;
      for (let m = 0; m < meshes.length; m += 1) {
        const mesh = meshes[m];
        for (let idx = 0; idx < count; idx += 1) {
          mesh.setColorAt(idx, palette[(idx + sState.colorShift) % pLen]);
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    return true;
  }

  window.Gallery3DSeason = Object.freeze({
    SEASON_DECOR: SEASON_DECOR,
    decorFor: decorFor,
    labelFor: labelFor,
    snowPositions: snowPositions,
    build: build,
    isActive: isActive,
    step: step
  });
})();
