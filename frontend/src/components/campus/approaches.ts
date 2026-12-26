import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { placeById } from './landmarks'
import { clamp } from './view'

// 校门口的接驳面只用于近看时交代校门朝向，不参与校界判定、定位或路线计算。
// 局部横轴沿市政道路，纵轴朝校外。放大后淡入，避免在近景中把校界底座看成一道高墙。
export function gateApproaches() {
  const root = new Group()
  const geometry = new PlaneGeometry(448, 192)
  for (const id of ['south', 'east', 'west']) {
    const [x, z] = placeById.get(id)!.point
    const south = id === 'south'
    const edge = south ? 38 : 5
    const road = south ? 78 : 45
    const opening = south ? 54 : id === 'east' ? 18 : 15
    const image = document.createElement('canvas')
    image.width = 1120
    image.height = 480
    const ctx = image.getContext('2d')!
    ctx.scale(2.5, 2.5)
    ctx.translate(224, 16)
    function band(y: number, depth: number, color: string | CanvasGradient) {
      ctx.fillStyle = color
      ctx.fillRect(-224, y, 448, depth)
    }
    band(-16, 192, '#d7e1dd')
    band(-16, road + 6, '#e0dccc')
    band(-16, road - 11, '#a8bf8a')
    band(road - 14.5, 29, '#a3adb3')
    band(road + 14.5, 5, '#dfdfd4')
    band(road + 19.5, 13, '#becfb2')
    ctx.fillStyle = '#919ca2'
    ctx.fillRect(-opening, -16, 2 * opening, road + 1.75)
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#f4efdc'
      ctx.fillRect(side * opening - 1, edge - 3, 2, road - edge - 11.5)
      ctx.fillStyle = '#ebdca9'
      ctx.fillRect(side < 0 ? -224 : opening, road - .35, 224 - opening, .7)
      for (let u = opening + 9; u < 223; u += 11) {
        ctx.fillStyle = '#ecede7'
        for (const lane of [-9, -4.5, 4.5, 9]) ctx.fillRect(side * u - 2.4, road + lane, 4.8, .32)
      }
      ctx.fillStyle = '#f0eee6'
      for (let i = 0; i < 23; i++) ctx.fillRect(side * (opening + 2) - 2, road - 14 + i * 1.2, 4, .68)
    }
    ctx.globalCompositeOperation = 'destination-in'
    const horizontal = ctx.createLinearGradient(-224, 0, 224, 0)
    const vertical = ctx.createLinearGradient(0, road + 12, 0, 176)
    horizontal.addColorStop(0, 'transparent')
    horizontal.addColorStop(.26, 'white')
    horizontal.addColorStop(.74, 'white')
    horizontal.addColorStop(1, 'transparent')
    vertical.addColorStop(0, 'white')
    vertical.addColorStop(1, 'transparent')
    band(-16, 192, horizontal)
    band(-16, 192, vertical)
    const texture = new CanvasTexture(image)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    const roadMesh = new Mesh(geometry, new MeshLambertMaterial({ map: texture, transparent: true, depthWrite: false }))
    const angle = south ? 0 : id === 'east' ? Math.PI / 2 : -Math.PI / 2
    roadMesh.rotation.set(-Math.PI / 2, angle, 0, 'YXZ')
    roadMesh.position.set(x + 80 * Math.sin(angle), -.21, z + 80 * Math.cos(angle))
    roadMesh.renderOrder = -1
    root.add(roadMesh)
  }
  function setZoom(zoom: number) {
    const opacity = clamp((zoom - 2.5) / 4, 0, 1)
    root.visible = opacity > 0
    for (const mesh of root.children) {
      if (mesh instanceof Mesh) mesh.material.opacity = opacity
    }
  }
  return { root, setZoom }
}
