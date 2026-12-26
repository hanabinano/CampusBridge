/** 在 frontend 中运行 npm run render:campus。只使用本地模型和 Vite，不读取业务数据。 */
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false }
})
try {
  await server.listen()
  const origin = server.resolvedUrls!.local[0]
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    await page.route('**/campus-export', route => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><canvas style="width:2048px;height:2048px"></canvas>'
    }))
    await page.goto(new URL('campus-export', origin).href)
    const assets = await page.evaluate(async base => {
      const sceneModule: typeof import('@/components/campus/scene') = await import(base + 'scene.ts')
      const { previewView, makeView }: typeof import('@/components/campus/view') = await import(base + 'view.ts')
      const canvas = document.querySelector('canvas')!
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (!gl) throw new Error('导出校园图需要 WebGL 2')
      const scene = sceneModule.createCampusScene(canvas, gl)
      const views = [
        previewView(2048, 2048),
        makeView(928, 800, { center: [5, 294], bearing: .29, tilt: .91, zoom: 4.45 })
      ]
      const result: string[] = []
      for (const view of views) {
        scene.render(view)
        // WebGL 的绘制缓冲默认不保留，须在当前帧内拷贝。
        const image = document.createElement('canvas')
        image.width = view.width
        image.height = view.height
        const ctx = image.getContext('2d')!
        ctx.fillStyle = '#e8f0f2'
        ctx.fillRect(0, 0, image.width, image.height)
        ctx.drawImage(canvas, 0, 0, image.width, image.height)
        const bytes = ctx.getImageData(0, 0, image.width, image.height).data
        let foreground = 0
        for (let i = 0; i < bytes.length; i += 64) {
          if (bytes[i] < 225 || bytes[i + 1] < 230 || bytes[i + 2] < 225) foreground++
        }
        if (foreground < image.width * image.height / 160) throw new Error('未完整绘制校园，请检查渲染器')
        result.push(image.toDataURL('image/webp', .9).split(',')[1])
      }
      scene.dispose()
      return result
    }, '/src/components/campus/')
    for (const [index, name] of ['campus-overview', 'map-preview'].entries()) {
      const bytes = Buffer.from(assets[index], 'base64')
      if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw new Error('浏览器未输出 WebP')
      const path = 'src/assets/campus/' + name + '.webp'
      await writeFile(path, bytes)
      console.log(path, bytes.length + ' bytes')
    }
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
