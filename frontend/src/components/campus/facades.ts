import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial,
  RepeatWrapping, SRGBColorSpace
} from 'three'

/** 校园楼群通用的一个开间。窗棂、砖缝和百叶在画布上画一次，立面沿开间和楼层重复。 */
type Pattern = 'college' | 'dorm' | 'ribbon' | 'fin' | 'glass' | 'stone' | 'end' | 'roof' | 'metal'
  | 'classroom' | 'court' | 'screen' | 'net' | 'weave' | 'terracotta' | 'stair' | 'aircon'
interface Sign { title: string, number?: number, color?: string }

function textureFor(kind: Pattern) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const fill = (x: number, y: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }

  function windows(x: number, y: number, width: number, height: number, count: number) {
    const glazing = ctx.createLinearGradient(0, y, 0, y + height)
    glazing.addColorStop(0, '#31444f')
    glazing.addColorStop(.14, '#506778')
    glazing.addColorStop(1, '#819da5')
    ctx.fillStyle = glazing
    ctx.fillRect(x, y, width, height)
    const unit = width / count
    for (let i = 0; i < count; i++) {
      fill(x + i * unit, y, unit, height, i % 2 ? '#e0faff21' : '#1f283325')
      fill(x + i * unit, y, 3, height, '#344550')
    }
    fill(x, y, width, 4, '#1e2c38')
    fill(x, y + height * .32, width, 3, '#344552')
    fill(x, y + height - 5, width, 5, '#293a43')
    fill(x + width - 3, y, 3, height, '#374955')
  }

  const pale = kind === 'stone' || kind === 'dorm' || kind === 'court'
  if (kind === 'weave') {
    // 体育综合馆西、南幕墙的宽窄陶板交错排布，玻璃接缝透过间隙可见。
    windows(0, 0, 192, 192, 3)
    for (const [x, y, w, h] of [[2, 4, 125, 80], [130, 101, 61, 61]]) {
      fill(x, y + 8, w, h, '#191c258a')
      fill(x, y, w, h, '#ce8661')
      fill(x, y, w, 4, '#d99b7a')
    }
  } else if (kind === 'terracotta') {
    fill(0, 0, 192, 192, '#a06249')
    fill(2, 2, 188, 187, '#cd8869')
    fill(3, 3, 186, 3, '#e09b75')
  } else if (kind === 'net') {
    for (let k = 0; k < 192; k += 16) {
      fill(0, k, 192, 1.8, '#234d44')
      fill(k, 0, 1.8, 192, '#234d44')
    }
  } else if (kind === 'roof' || kind === 'metal') {
    fill(0, 0, 192, 192, kind === 'metal' ? '#c2cbd0' : '#e0d9cb')
    const interval = kind === 'roof' ? 48 : 24
    for (let k = 0; k < 192; k += interval) {
      fill(k, 0, 1.5, 192, '#25252244')
      fill(k + 2, 0, 2, 192, '#ffffff89')
      if (kind === 'roof') fill(0, k, 192, 1, '#453c3436')
    }
  } else {
    const clay = kind === 'classroom' || kind === 'screen'
    fill(0, 0, 192, 192, pale ? '#e4d1b9' : clay ? '#b96c51' : '#ac543e')
    if (!pale && kind !== 'glass') {
      for (let y = 0; y < 192; y += 6) {
        fill(0, y, 192, .9, '#f6ceaf55')
        for (let x = y % 12 ? 8 : 0; x < 192; x += 16) {
          fill(x, y, .8, 6, '#f6ceaf66')
          if ((x * 7 + y) % 5 < 2) fill(x, y + 1, 16, 5, '#632d1d10')
        }
      }
    }
    if (kind === 'glass') {
      windows(0, 0, 192, 192, 3)
      fill(0, 163, 192, 24, '#304657ae')
    } else if (kind === 'screen') {
      // 公教楼楼梯间的镂空陶砖墙。孔洞画在贴图上，不逐块建模。
      for (let y = 5; y < 192; y += 24) {
        for (let x = 5; x < 192; x += 24) {
          fill(x, y, 13, 8, '#512d26')
          fill(x, y + 7, 13, 2, '#e39b7a')
        }
      }
    } else if (kind === 'court') {
      fill(0, 0, 192, 192, '#c2b8a8')
      windows(0, 26, 192, 99, 7)
      fill(0, 0, 10, 192, '#a1988a')
      fill(130, 0, 13, 192, '#bfb4a3')
      fill(140, 0, 5, 192, '#736f665d')
      fill(170, 0, 22, 192, '#978e7f')
    } else if (kind === 'classroom') {
      windows(7, 32, 134, 104, 6)
      windows(157, 32, 29, 104, 1)
      fill(7, 32, 134, 6, '#211c2459')
      fill(7, 136, 134, 3, '#e4ba96')
    } else if (kind === 'stone') {
      for (let y = 0; y < 192; y += 24) fill(0, y, 192, 1.6, '#a99a89')
      windows(9, 32, 174, 104, 6)
      fill(8, 136, 176, 4, '#f4e2c7')
      fill(0, 181, 192, 11, '#b4a997')
    } else if (kind === 'ribbon') {
      windows(0, 31, 192, 100, 4)
      fill(0, 131, 192, 6, '#dccbbb')
      fill(0, 137, 192, 12, '#5428196b')
    } else if (kind === 'dorm') {
      // 两间共用一列深色百叶。窗下浅板、窗间砖柱和砖色层间梁可从运动区立面辨认。
      fill(0, 0, 192, 192, '#ab5d49')
      for (const x of [8, 114]) {
        fill(x - 1, 35, 72, 157, '#d2d0c6')
        windows(x, 35, 70, 105, 3)
        fill(x, 35, 70, 8, '#192b384c')
        fill(x, 140, 70, 3, '#a6a49f')
        fill(x + 34, 140, 1.4, 52, '#aaa9a5')
      }
      fill(85, 35, 22, 157, '#544f4b')
      for (let i = 44; i < 192; i += 8) fill(85, i, 22, 2.9, '#928982')
    } else if (kind === 'stair') {
      fill(0, 0, 192, 192, '#a55b48')
      windows(16, 58, 161, 54, 4)
      fill(16, 58, 161, 9, '#19293455')
      fill(73, 60, 47, 51, '#968c81')
    } else if (kind === 'aircon') {
      fill(0, 0, 192, 192, '#7d4234')
      windows(13, 18, 166, 95, 2)
      fill(13, 113, 166, 79, '#b4aaa0')
      fill(33, 125, 117, 56, '#e7e4d9')
      ctx.beginPath()
      ctx.ellipse(81, 153, 37, 24, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#888b88'
      ctx.fill()
      for (let i = 129; i < 180; i += 5) fill(42, i, 79, 2, '#d3d1ca')
    } else if (kind === 'fin') {
      windows(32, 0, 128, 155, 2)
      fill(32, 155, 128, 37, '#663528')
      fill(32, 0, 24, 192, '#28121156')
    } else if (kind === 'end') {
      windows(73, 0, 46, 192, 1)
      fill(72, 0, 10, 192, '#34232266')
    } else {
      // 湖西工科楼常见的三窄一宽深窗洞和窗下横向护栏。
      for (const [x, w] of [[10, 27], [44, 27], [78, 27], [120, 60]]) {
        fill(x, 20, w, 145, '#69392c')
        windows(x + 5, 31, w - 5, 133, w > 30 ? 2 : 1)
        fill(x, 20, w, 46, '#25151252')
        fill(x, 130, w, 35, '#38404a96')
        for (let y = 130; y < 164; y += 7) fill(x, y, w, 2, '#a19b91')
        fill(x, 165, w, 3, '#d79974')
      }
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** 每块楼牌占一行，竖排只旋转字形和 UV。所有楼名共享一张本地生成的透明贴图。 */
function signTexture(signs: (Sign & { vertical: boolean })[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = signs.length * 128
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = '#311907'
  ctx.shadowOffsetX = 2
  ctx.shadowOffsetY = 3
  ctx.shadowBlur = 4
  ctx.lineWidth = 6
  signs.forEach(({ title, number, vertical, color }, row) => {
    ctx.fillStyle = ctx.strokeStyle = color ?? '#fff7e9'
    const glyphs = number ? [String(number), ...title] : [...title]
    const step = canvas.width / glyphs.length
    glyphs.forEach((glyph, i) => {
      ctx.save()
      ctx.translate((i + .5) * step, row * 128 + 64)
      ctx.scale(step / 128, 1)
      if (vertical) ctx.rotate(-Math.PI / 2)
      if (i === 0 && number) {
        ctx.beginPath()
        ctx.arc(0, 0, 53, 0, Math.PI * 2)
        ctx.stroke()
        ctx.font = '600 67px sans-serif'
      } else {
        ctx.font = 'bold 92px "PingFang SC", "Microsoft YaHei", sans-serif'
      }
      ctx.fillText(glyph, 0, 4)
      ctx.restore()
    })
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

interface SurfaceBatch {
  vertices: number[]
  uvs: number[]
  indices: number[]
}

/** 同类幕墙共享一个网格和一张贴图，不为每个寝室的每扇窗单独创建对象。 */
export function facadeBatch() {
  const batches = new Map<Pattern | 'sign', SurfaceBatch>()
  const signs: (Sign & { vertical: boolean })[] = []
  function add(style: Pattern | Sign, x: number, z: number, width: number, height: number, base: number,
    angle: number, columns = 1, rows = 1) {
    const kind = typeof style === 'string' ? style : 'sign'
    const vertical = height > width
    if (typeof style !== 'string') signs.push({ ...style, vertical })
    const batch: SurfaceBatch = batches.get(kind) ?? { vertices: [], uvs: [], indices: [] }
    batches.set(kind, batch)
    const { vertices, uvs, indices } = batch
    const index = vertices.length / 3
    const roof = kind === 'roof' || kind === 'metal'
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    for (const v of [0, 1]) {
      for (const u of [0, 1]) {
        const dx = (u - .5) * width
        const dz = roof ? (.5 - v) * height : 0
        vertices.push(x + c * dx + s * dz, roof ? base : base + height * v, z - s * dx + c * dz)
        if (kind === 'sign') uvs.push(vertical ? 1 - v : u, signs.length - (vertical ? u : v))
        else uvs.push(u * columns, v * rows)
      }
    }
    indices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2)
  }

  function build() {
    const group = new Group()
    for (const [kind, { vertices, uvs, indices }] of batches) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
      const uv = new Float32BufferAttribute(uvs, 2)
      if (kind === 'sign') {
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i) / signs.length)
      }
      geometry.setAttribute('uv', uv)
      geometry.setIndex(indices)
      geometry.computeVertexNormals()
      const material = kind === 'sign'
        ? new MeshLambertMaterial({ map: signTexture(signs), transparent: true, depthWrite: false })
        : new MeshLambertMaterial({ map: textureFor(kind) })
      if (kind === 'net') {
        material.side = DoubleSide
        material.transparent = true
        material.depthWrite = false
        material.forceSinglePass = true
      }
      const mesh = new Mesh(geometry, material)
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  return { add, build }
}

export type AddSurface = ReturnType<typeof facadeBatch>['add']
