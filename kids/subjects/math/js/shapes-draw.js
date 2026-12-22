// 1-1 수학 「여러 가지 모양 탐험관」 그림 (window.ShapesDraw): 돌려 보는 입체·미끄럼틀·조립 설계도 — docs/math_1-1_shapes_spec.md
// 옛 shapes_viewer·shapes_physics·shapes_logic의 그림 코드를 그대로 옮긴 것. 문제·기록은 모른다
(function (global) {
  'use strict';

  function pen(canvas) {
    return typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  }

  // 돌려 보는 입체. set({ shape: 'box'|'cylinder'|'sphere', mark: 'flat'|'round'|'point'|null }), turn(가로, 세로)
  function solid(canvas) {
    const c = pen(canvas);
    let shape = 'box';
    let mark = null;
    let rotX = 0.35, rotY = 0.55;

    // 3D 투영 보조 함수
    function project3D(x, y, z, cx, cy, fov = 420) {
      // Y-axis rotation
      let cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      let x1 = x * cosY + z * sinY;
      let z1 = -x * sinY + z * cosY;

      // X-axis rotation
      let cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      let y2 = y * cosX - z1 * sinX;
      let z2 = y * sinX + z1 * cosX;

      let scale = fov / (fov + z2);
      return { x: cx + x1 * scale, y: cy + y2 * scale, z: z2, scale: scale };
    }

    function draw() {
      if (!c) return;
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2, cy = H / 2;

      c.clearRect(0, 0, W, H);

      // 부드러운 그림자
      c.save();
      c.beginPath();
      c.ellipse(cx, cy + 105, 110, 26, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(100, 116, 139, 0.18)";
      c.fill();
      c.restore();

      if (shape === 'box') {
        render3DCube(cx, cy);
      } else if (shape === 'cylinder') {
        render3DCylinder(cx, cy);
      } else if (shape === 'sphere') {
        render3DSphere(cx, cy);
      }
    }

    /* 1-1. 상자 모양 3D 렌더러 */
    function render3DCube(cx, cy) {
      const s = 65;
      const vertices = [
        [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
        [-s, -s,  s], [s, -s,  s], [s, s,  s], [-s, s,  s]
      ];
      const faces = [
        { idx: [0, 1, 2, 3], norm: [0, 0, -1], name: "front", color: "#ec4899" },
        { idx: [5, 4, 7, 6], norm: [0, 0, 1],  name: "back",  color: "#db2777" },
        { idx: [4, 0, 3, 7], norm: [-1, 0, 0], name: "left",  color: "#f472b6" },
        { idx: [1, 5, 6, 2], norm: [1, 0, 0],  name: "right", color: "#be185d" },
        { idx: [4, 5, 1, 0], norm: [0, -1, 0], name: "top",   color: "#fbcfe8" },
        { idx: [3, 2, 6, 7], norm: [0, 1, 0],  name: "bottom",color: "#9d174d" }
      ];

      const proj = vertices.map(v => project3D(v[0], v[1], v[2], cx, cy));

      // 면 정렬 및 뒷면 제거
      faces.forEach(f => {
        let avgZ = (proj[f.idx[0]].z + proj[f.idx[1]].z + proj[f.idx[2]].z + proj[f.idx[3]].z) / 4;
        f.avgZ = avgZ;
      });
      faces.sort((a, b) => b.avgZ - a.avgZ);

      faces.forEach(f => {
        const p0 = proj[f.idx[0]], p1 = proj[f.idx[1]], p2 = proj[f.idx[2]], p3 = proj[f.idx[3]];
        // Backface check (2D cross product)
        const cross = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        if (cross < 0) return; // 뒤쪽 면 숨김

        c.beginPath();
        c.moveTo(p0.x, p0.y);
        c.lineTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.lineTo(p3.x, p3.y);
        c.closePath();

        if (mark === 'flat') {
          c.fillStyle = "rgba(251, 191, 36, 0.85)";
          c.strokeStyle = "#b45309";
          c.lineWidth = 4;
        } else {
          c.fillStyle = f.color;
          c.strokeStyle = "rgba(255, 255, 255, 0.8)";
          c.lineWidth = 2.5;
        }
        c.fill();
        c.stroke();
      });

      // 뾰족한 곳(꼭짓점) 하이라이트
      if (mark === 'point') {
        proj.forEach(p => {
          c.beginPath();
          c.arc(p.x, p.y, 8, 0, Math.PI * 2);
          c.fillStyle = "#ef4444";
          c.strokeStyle = "#fff";
          c.lineWidth = 2.5;
          c.fill();
          c.stroke();
        });
      }
    }

    /* 1-2. 둥근기둥 모양 3D 렌더러 (완벽한 볼륨 32각 원통) */
    function render3DCylinder(cx, cy) {
      const R = 62;
      const H2 = 70;
      const N = 32;

      const topPts = [], botPts = [];
      for (let i = 0; i < N; i++) {
        let theta = (i / N) * Math.PI * 2;
        let x = Math.cos(theta) * R;
        let z = Math.sin(theta) * R;
        topPts.push(project3D(x, -H2, z, cx, cy));
        botPts.push(project3D(x,  H2, z, cx, cy));
      }

      // 먼 쪽 뚜껑 → 옆면 → 가까운 쪽 뚜껑
      const drawCap = (pts, isTop) => {
        c.beginPath();
        c.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < N; i++) c.lineTo(pts[i].x, pts[i].y);
        c.closePath();

        if (mark === 'flat') {
          c.fillStyle = "rgba(251, 191, 36, 0.95)";
          c.strokeStyle = "#b45309";
          c.lineWidth = 3.5;
        } else {
          c.fillStyle = isTop ? "#7dd3fc" : "#0284c7";
          c.strokeStyle = "#0284c7";
          c.lineWidth = 2;
        }
        c.fill();
        c.stroke();
      };
      const topNear = project3D(0, -H2, 0, cx, cy).z <= project3D(0, H2, 0, cx, cy).z;
      drawCap(topNear ? botPts : topPts, !topNear);

      // 측면 패싯(Quad) 구성 및 Z-sort
      const quads = [];
      for (let i = 0; i < N; i++) {
        let next = (i + 1) % N;
        let pTop1 = topPts[i], pTop2 = topPts[next];
        let pBot1 = botPts[i], pBot2 = botPts[next];
        let avgZ = (pTop1.z + pTop2.z + pBot1.z + pBot2.z) / 4;
        quads.push({ pTop1, pTop2, pBot1, pBot2, avgZ, idx: i });
      }
      quads.sort((a, b) => b.avgZ - a.avgZ);

      // 1. 측면 그리기
      quads.forEach(q => {
        c.beginPath();
        c.moveTo(q.pTop1.x, q.pTop1.y);
        c.lineTo(q.pTop2.x, q.pTop2.y);
        c.lineTo(q.pBot2.x, q.pBot2.y);
        c.lineTo(q.pBot1.x, q.pBot1.y);
        c.closePath();

        if (mark === 'round') {
          c.fillStyle = "rgba(14, 165, 233, 0.9)";
          c.strokeStyle = "#fbbf24";
          c.lineWidth = 1.5;
        } else {
          // 광원 효과
          let light = Math.sin((q.idx / N) * Math.PI * 2 + rotY);
          let brightness = Math.floor(180 + light * 60);
          c.fillStyle = `rgb(2, ${brightness}, 235)`;
          c.strokeStyle = "rgba(2, 132, 199, 0.15)";
          c.lineWidth = 0.5;
        }
        c.fill();
        c.stroke();
      });

      drawCap(topNear ? topPts : botPts, topNear);
    }

    /* 1-3. 공 모양 3D 렌더러 */
    function render3DSphere(cx, cy) {
      const R = 75;
      const center = project3D(0, 0, 0, cx, cy);

      // 본체 구
      c.save();
      c.beginPath();
      c.arc(center.x, center.y, R, 0, Math.PI * 2);

      if (mark === 'round') {
        c.fillStyle = "rgba(16, 185, 129, 0.95)";
        c.strokeStyle = "#fbbf24";
        c.lineWidth = 5;
      } else {
        let grad = c.createRadialGradient(
          center.x - R * 0.35, center.y - R * 0.35, R * 0.1,
          center.x, center.y, R
        );
        grad.addColorStop(0, "#a7f3d0");
        grad.addColorStop(0.4, "#10b981");
        grad.addColorStop(1, "#047857");
        c.fillStyle = grad;
        c.strokeStyle = "#059669";
        c.lineWidth = 2.5;
      }
      c.fill();
      c.stroke();
      c.restore();

      // 위도선/경도선 (회전 체감용 3D 와이어)
      c.save();
      c.beginPath();
      c.ellipse(center.x, center.y, R * Math.abs(Math.cos(rotY)), R, rotX, 0, Math.PI * 2);
      c.strokeStyle = "rgba(255, 255, 255, 0.4)";
      c.lineWidth = 2;
      c.stroke();

      c.beginPath();
      c.ellipse(center.x, center.y, R, R * Math.abs(Math.sin(rotX)), 0, 0, Math.PI * 2);
      c.strokeStyle = "rgba(255, 255, 255, 0.35)";
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }

    return {
      set: function (o) { shape = o.shape; mark = o.mark || null; draw(); },
      turn: function (dx, dy) { rotY += dx; rotX += dy; draw(); }
    };
  }

  // 미끄럼틀. draw(모양, { x, y, angle })
  function slide(canvas) {
    const c = pen(canvas);
    let shape = 'box';

    function drawSlideScene(posX = 70, posY = 70, angle = 0) {
      if (!c) return;
      const W = canvas.width, H = canvas.height;
      c.clearRect(0, 0, W, H);

      // 1. 잔디 지면
      c.fillStyle = "#84cc16";
      c.fillRect(0, 255, W, H - 255);
      c.fillStyle = "#4d7c0f";
      c.fillRect(0, 255, W, 6);

      // 2. 나무 계단 탑 & 미끄럼틀 기둥
      c.fillStyle = "#b45309";
      c.fillRect(35, 75, 20, 180);
      c.fillRect(65, 75, 15, 180);
      // 사다리 발판
      for (let y = 100; y < 250; y += 30) {
        c.fillRect(30, y, 55, 6);
      }
      // 탑승 데크
      c.fillStyle = "#92400e";
      c.fillRect(20, 65, 80, 14);

      // 3. 미끄럼틀 경사로 (주황색 슬라이드)
      c.save();
      c.beginPath();
      c.moveTo(70, 75);
      c.lineTo(380, 250);
      c.lineTo(380, 260);
      c.lineTo(70, 85);
      c.closePath();
      c.fillStyle = "#ea580c";
      c.fill();

      // 슬라이드 레일
      c.beginPath();
      c.moveTo(70, 75);
      c.lineTo(380, 250);
      c.strokeStyle = "#fbbf24";
      c.lineWidth = 5;
      c.stroke();
      c.restore();

      // 4. 도착 깃발 (우측 끝)
      c.save();
      c.fillStyle = "#64748b";
      c.fillRect(680, 160, 6, 95);
      // 깃발 천
      c.beginPath();
      c.moveTo(686, 160);
      c.lineTo(740, 180);
      c.lineTo(686, 200);
      c.closePath();
      c.fillStyle = "#ef4444";
      c.fill();
      c.font = "bold 13px Jua";
      c.fillStyle = "#fff";
      c.fillText("도착", 692, 185);
      c.restore();

      // 5. 물체 렌더링
      drawMovingObject(posX, posY, angle);
    }

    function drawMovingObject(x, y, angle) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);

      if (shape === 'box') {
        // 상자 블록 (회전 안 함)
        c.fillStyle = "#ec4899";
        c.fillRect(-22, -22, 44, 44);
        c.strokeStyle = "#be185d";
        c.lineWidth = 3;
        c.strokeRect(-22, -22, 44, 44);
        // 리본
        c.fillStyle = "#fbcfe8";
        c.fillRect(-4, -22, 8, 44);
        c.fillRect(-22, -4, 44, 8);
      } else if (shape === 'cyl-stand') {
        // 세운 둥근기둥 (회전 안 함)
        c.fillStyle = "#0284c7";
        c.fillRect(-18, -25, 36, 50);
        c.strokeStyle = "#0369a1";
        c.lineWidth = 2.5;
        c.strokeRect(-18, -25, 36, 50);
        // 캔 상하 타원
        c.beginPath();
        c.ellipse(0, -25, 18, 7, 0, 0, Math.PI * 2);
        c.fillStyle = "#7dd3fc";
        c.fill();
        c.stroke();
      } else if (shape === 'cyl-roll') {
        // 눕힌 둥근기둥 (바퀴처럼 고속 회전!)
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        c.fillStyle = "#f59e0b";
        c.fill();
        c.strokeStyle = "#b45309";
        c.lineWidth = 3;
        c.stroke();
        // 바퀴 스포크 무늬
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 2) {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
          c.strokeStyle = "#78350f";
          c.lineWidth = 2.5;
          c.stroke();
        }
        c.beginPath();
        c.arc(0, 0, 6, 0, Math.PI * 2);
        c.fillStyle = "#fff";
        c.fill();
      } else if (shape === 'sphere') {
        // 공 모양 (360도 롤링 회전)
        c.beginPath();
        c.arc(0, 0, 24, 0, Math.PI * 2);
        let grad = c.createRadialGradient(-7, -7, 3, 0, 0, 24);
        grad.addColorStop(0, "#6ee7b7");
        grad.addColorStop(0.6, "#10b981");
        grad.addColorStop(1, "#047857");
        c.fillStyle = grad;
        c.fill();
        c.strokeStyle = "#065f46";
        c.lineWidth = 2.5;
        c.stroke();
        // 공 무늬
        c.beginPath();
        c.arc(0, 0, 11, 0, Math.PI * 2);
        c.strokeStyle = "rgba(255,255,255,0.7)";
        c.lineWidth = 3;
        c.stroke();
      }
      c.restore();
    }

    return {
      draw: function (type, pos) { shape = type; drawSlideScene(pos.x, pos.y, pos.angle); }
    };
  }

  // 조립 설계도 SVG 안쪽 글. step = 붙인 부품 수(0~3)
  function workshop(theme, step) {
    let svgHtml = '';

    if (theme === 'robot') {
      // ----------------------------------------------------
      // 테마 1: 모양 로봇
      // ----------------------------------------------------
      // 1. 몸통 (상자 모양)
      let bodyFill = (step >= 1) ? '#ec4899' : 'none';
      let bodyStroke = (step >= 1) ? '#be185d' : '#38bdf8';
      let bodyAnim = (step === 1) ? 'class="part-snap"' : '';
      svgHtml += `<rect x="130" y="110" width="100" height="90" rx="12" fill="${bodyFill}" stroke="${bodyStroke}" stroke-width="3.5" stroke-dasharray="${step >= 1 ? 'none' : '6 4'}" ${bodyAnim}/>`;
      if (step >= 1) {
        // 몸통 내부 하트 에너지 코어
        svgHtml += `<circle cx="180" cy="155" r="18" fill="#f43f5e" stroke="#ffe4e6" stroke-width="2"/>`;
        svgHtml += `<text x="180" y="161" font-size="14" text-anchor="middle" fill="#ffffff">❤</text>`;
      }

      // 2. 팔과 다리 (둥근기둥 모양)
      let limbFill = (step >= 2) ? '#0284c7' : 'none';
      let limbStroke = (step >= 2) ? '#0369a1' : '#38bdf8';
      let limbAnim = (step === 2) ? 'class="part-snap"' : '';
      // 양팔
      svgHtml += `<rect x="82" y="125" width="36" height="60" rx="14" fill="${limbFill}" stroke="${limbStroke}" stroke-width="3" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${limbAnim}/>`;
      svgHtml += `<rect x="242" y="125" width="36" height="60" rx="14" fill="${limbFill}" stroke="${limbStroke}" stroke-width="3" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${limbAnim}/>`;
      // 양다리
      svgHtml += `<rect x="144" y="205" width="30" height="55" rx="12" fill="${limbFill}" stroke="${limbStroke}" stroke-width="3" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${limbAnim}/>`;
      svgHtml += `<rect x="186" y="205" width="30" height="55" rx="12" fill="${limbFill}" stroke="${limbStroke}" stroke-width="3" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${limbAnim}/>`;
      if (step >= 2) {
        // 팔다리 관절 링
        svgHtml += `<line x1="82" y1="145" x2="118" y2="145" stroke="#bae6fd" stroke-width="3"/>`;
        svgHtml += `<line x1="242" y1="145" x2="278" y2="145" stroke="#bae6fd" stroke-width="3"/>`;
      }

      // 3. 머리와 눈 (공 모양)
      let headFill = (step >= 3) ? '#10b981' : 'none';
      let headStroke = (step >= 3) ? '#047857' : '#38bdf8';
      let headAnim = (step >= 3) ? 'class="part-snap"' : '';
      // 머리 구체
      svgHtml += `<circle cx="180" cy="65" r="42" fill="${headFill}" stroke="${headStroke}" stroke-width="3.5" stroke-dasharray="${step >= 3 ? 'none' : '6 4'}" ${headAnim}/>`;
      if (step >= 3) {
        // 안테나 (봉 + 구슬)
        svgHtml += `<line x1="180" y1="23" x2="180" y2="12" stroke="#fde047" stroke-width="3"/>`;
        svgHtml += `<circle cx="180" cy="10" r="7" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>`;
        // 초롱초롱한 눈
        svgHtml += `<circle cx="166" cy="62" r="7" fill="#ffffff"/><circle cx="166" cy="62" r="4" fill="#0f172a"/><circle cx="164" cy="60" r="2" fill="#ffffff"/>`;
        svgHtml += `<circle cx="194" cy="62" r="7" fill="#ffffff"/><circle cx="194" cy="62" r="4" fill="#0f172a"/><circle cx="192" cy="60" r="2" fill="#ffffff"/>`;
        // 웃는 입 & 볼터치
        svgHtml += `<path d="M 172 78 Q 180 87 188 78" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
        svgHtml += `<ellipse cx="157" cy="73" rx="5" ry="3" fill="#f43f5e" opacity="0.7"/>`;
        svgHtml += `<ellipse cx="203" cy="73" rx="5" ry="3" fill="#f43f5e" opacity="0.7"/>`;
        // 축하 반짝임 별
        svgHtml += `<text x="110" y="50" font-size="22">✨</text><text x="235" y="50" font-size="22">⭐</text>`;
      }
    } else if (theme === 'car') {
      // ----------------------------------------------------
      // 테마 2: 씽씽 자동차
      // ----------------------------------------------------
      // 1. 차체 (상자 모양)
      let bodyFill = (step >= 1) ? '#ea580c' : 'none';
      let bodyStroke = (step >= 1) ? '#9a3412' : '#38bdf8';
      let bodyAnim = (step === 1) ? 'class="part-snap"' : '';
      // 하부 차체
      svgHtml += `<rect x="65" y="115" width="230" height="75" rx="14" fill="${bodyFill}" stroke="${bodyStroke}" stroke-width="3.5" stroke-dasharray="${step >= 1 ? 'none' : '6 4'}" ${bodyAnim}/>`;
      // 상부 캐빈
      svgHtml += `<rect x="115" y="65" width="130" height="52" rx="10" fill="${step >= 1 ? '#fed7aa' : 'none'}" stroke="${bodyStroke}" stroke-width="2.5" stroke-dasharray="${step >= 1 ? 'none' : '6 4'}" ${bodyAnim}/>`;
      if (step >= 1) {
        // 유리창
        svgHtml += `<rect x="125" y="72" width="50" height="38" rx="6" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>`;
        svgHtml += `<rect x="185" y="72" width="50" height="38" rx="6" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>`;
      }

      // 2. 바퀴 (눕힌 둥근기둥 모양)
      let wheelFill = (step >= 2) ? '#0284c7' : 'none';
      let wheelStroke = (step >= 2) ? '#0369a1' : '#38bdf8';
      let wheelAnim = (step === 2) ? 'class="part-snap"' : '';
      svgHtml += `<circle cx="120" cy="190" r="33" fill="${wheelFill}" stroke="${wheelStroke}" stroke-width="4" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${wheelAnim}/>`;
      svgHtml += `<circle cx="240" cy="190" r="33" fill="${wheelFill}" stroke="${wheelStroke}" stroke-width="4" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${wheelAnim}/>`;
      if (step >= 2) {
        // 휠 캡 & 스포크
        svgHtml += `<circle cx="120" cy="190" r="14" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>`;
        svgHtml += `<circle cx="240" cy="190" r="14" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>`;
        svgHtml += `<line x1="120" y1="160" x2="120" y2="220" stroke="#ffffff" stroke-width="2.5"/>`;
        svgHtml += `<line x1="90" y1="190" x2="150" y2="190" stroke="#ffffff" stroke-width="2.5"/>`;
        svgHtml += `<line x1="240" y1="160" x2="240" y2="220" stroke="#ffffff" stroke-width="2.5"/>`;
        svgHtml += `<line x1="210" y1="190" x2="270" y2="190" stroke="#ffffff" stroke-width="2.5"/>`;
      }

      // 3. 헤드라이트 & 경광등 (공 모양)
      let lightFill = (step >= 3) ? '#fde047' : 'none';
      let lightStroke = (step >= 3) ? '#ca8a04' : '#38bdf8';
      let lightAnim = (step >= 3) ? 'class="part-snap"' : '';
      // 전면 헤드라이트 공 모양
      svgHtml += `<circle cx="295" cy="145" r="18" fill="${lightFill}" stroke="${lightStroke}" stroke-width="3.5" stroke-dasharray="${step >= 3 ? 'none' : '6 4'}" ${lightAnim}/>`;
      // 지붕 위 회전 경광등 공 모양
      svgHtml += `<circle cx="180" cy="52" r="14" fill="${step >= 3 ? '#ef4444' : 'none'}" stroke="${step >= 3 ? '#991b1b' : '#38bdf8'}" stroke-width="2.5" stroke-dasharray="${step >= 3 ? 'none' : '6 4'}" ${lightAnim}/>`;
      if (step >= 3) {
        // 밝은 헤드라이트 광선 빔
        svgHtml += `<polygon points="312,145 358,115 358,175" fill="rgba(253, 224, 71, 0.45)"/>`;
        svgHtml += `<text x="320" y="110" font-size="20">💡</text>`;
        svgHtml += `<text x="165" y="35" font-size="18">🚨</text>`;
      }
    } else if (theme === 'castle') {
      // ----------------------------------------------------
      // 테마 3: 튼튼한 성
      // ----------------------------------------------------
      // 1. 성벽 (상자 모양)
      let wallFill = (step >= 1) ? '#64748b' : 'none';
      let wallStroke = (step >= 1) ? '#334155' : '#38bdf8';
      let wallAnim = (step === 1) ? 'class="part-snap"' : '';
      svgHtml += `<rect x="90" y="135" width="180" height="95" rx="8" fill="${wallFill}" stroke="${wallStroke}" stroke-width="3.5" stroke-dasharray="${step >= 1 ? 'none' : '6 4'}" ${wallAnim}/>`;
      if (step >= 1) {
        // 성벽 아치 출입문
        svgHtml += `<path d="M 155 230 L 155 180 A 25 25 0 0 1 205 180 L 205 230 Z" fill="#1e293b" stroke="#f8fafc" stroke-width="2"/>`;
        // 성벽 요철
        for (let bx = 95; bx < 270; bx += 28) {
          svgHtml += `<rect x="${bx}" y="120" width="18" height="15" fill="#64748b" stroke="#334155" stroke-width="2"/>`;
        }
      }

      // 2. 기둥 성탑 (세운 둥근기둥 모양)
      let towerFill = (step >= 2) ? '#0284c7' : 'none';
      let towerStroke = (step >= 2) ? '#0369a1' : '#38bdf8';
      let towerAnim = (step === 2) ? 'class="part-snap"' : '';
      svgHtml += `<rect x="55" y="75" width="48" height="155" rx="16" fill="${towerFill}" stroke="${towerStroke}" stroke-width="3.5" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${towerAnim}/>`;
      svgHtml += `<rect x="257" y="75" width="48" height="155" rx="16" fill="${towerFill}" stroke="${towerStroke}" stroke-width="3.5" stroke-dasharray="${step >= 2 ? 'none' : '6 4'}" ${towerAnim}/>`;
      if (step >= 2) {
        // 탑 창문
        svgHtml += `<rect x="71" y="110" width="16" height="28" rx="8" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>`;
        svgHtml += `<rect x="273" y="110" width="16" height="28" rx="8" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>`;
      }

      // 3. 꼭대기 마법 구슬 (공 모양)
      let gemFill = (step >= 3) ? '#f59e0b' : 'none';
      let gemStroke = (step >= 3) ? '#d97706' : '#38bdf8';
      let gemAnim = (step >= 3) ? 'class="part-snap"' : '';
      // 좌/우 꼭대기 황금 마법 구슬
      svgHtml += `<circle cx="79" cy="52" r="22" fill="${gemFill}" stroke="${gemStroke}" stroke-width="3.5" stroke-dasharray="${step >= 3 ? 'none' : '6 4'}" ${gemAnim}/>`;
      svgHtml += `<circle cx="281" cy="52" r="22" fill="${gemFill}" stroke="${gemStroke}" stroke-width="3.5" stroke-dasharray="${step >= 3 ? 'none' : '6 4'}" ${gemAnim}/>`;
      if (step >= 3) {
        // 마법 구슬 에너지 하이라이트
        svgHtml += `<circle cx="73" cy="46" r="6" fill="#ffffff" opacity="0.75"/>`;
        svgHtml += `<circle cx="275" cy="46" r="6" fill="#ffffff" opacity="0.75"/>`;
        svgHtml += `<text x="68" y="25" font-size="20">🔮</text>`;
        svgHtml += `<text x="270" y="25" font-size="20">🔮</text>`;
        svgHtml += `<text x="165" y="90" font-size="26">🏰✨</text>`;
      }
    }
    return svgHtml;
  }

  global.ShapesDraw = { solid: solid, slide: slide, workshop: workshop };
})(typeof window !== 'undefined' ? window : globalThis);
