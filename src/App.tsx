import { useEffect, useRef, useState } from 'react'
import './App.css'

function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hue, setHue] = useState(0)
  const [tolerance, setTolerance] = useState(30)

  const colorLabels = [
    { label: '赤', value: 0 },
    { label: '橙', value: 30 },
    { label: '黄', value: 60 },
    { label: '緑', value: 120 },
    { label: '水', value: 180 },
    { label: '青', value: 240 },
    { label: '紫', value: 300 },
    { label: '赤', value: 360 },
  ]

  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          video.onloadedmetadata = () => {
            video.play().catch((e) => console.error('play error:', e))
          }
        }
      } catch (err) {
        console.error('Error accessing camera:', err)
      }
    }
    startCamera()
  }, [])

  useEffect(() => {
    let animationFrameId: number

    const getHue = (r: number, g: number, b: number) => {
      const max = Math.max(r, g, b) / 255
      const min = Math.min(r, g, b) / 255
      if (max === min) return -1 // 無彩色
      const d = max - min
      const r_norm = r / 255
      const g_norm = g / 255
      const b_norm = b / 255
      
      let h: number
      if (max === r_norm) h = (g_norm - b_norm) / d + (g_norm < b_norm ? 6 : 0)
      else if (max === g_norm) h = (b_norm - r_norm) / d + 2
      else h = (r_norm - g_norm) / d + 4
      return h * 60
    }

    const processFrame = () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return

      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      if (video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth > 0) {
        const width = Math.min(video.videoWidth, 640)
        const height = Math.round((video.videoHeight / video.videoWidth) * width)
        
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]

          const h = getHue(r, g, b)
          
          if (h === -1) {
            const gray = 0.299 * r + 0.587 * g + 0.114 * b
            data[i] = data[i+1] = data[i+2] = gray
            continue
          }

          let diff = Math.abs(h - hue)
          if (diff > 180) diff = 360 - diff

          if (diff > tolerance) {
            const gray = 0.299 * r + 0.587 * g + 0.114 * b
            data[i] = gray
            data[i + 1] = gray
            data[i + 2] = gray
          }
        }
        ctx.putImageData(imageData, 0, 0)
      }
      animationFrameId = requestAnimationFrame(processFrame)
    }

    animationFrameId = requestAnimationFrame(processFrame)
    return () => cancelAnimationFrame(animationFrameId)
  }, [hue, tolerance])

  return (
    <div className="helper-container">
      <h1>色盲ヘルパー</h1>
      
      <div className="canvas-wrapper">
        <video ref={videoRef} autoPlay playsInline muted style={{ display: 'none' }} />
        <canvas ref={canvasRef} className="display-canvas" />
      </div>

      <div className="ui-controls">
        <div className="slider-group">
          <div className="label-header">
            <span>抽出する色: {colorLabels.find(l => Math.abs(l.value - hue) < 15)?.label || '混合'} ({hue}°)</span>
          </div>
          <div className="hue-slider-wrapper">
            <input
              type="range"
              min="0"
              max="360"
              value={hue}
              onChange={(e) => setHue(parseInt(e.target.value))}
              className="hue-input"
            />
            <div className="hue-markers">
              {colorLabels.map((item, index) => (
                <div 
                  key={index} 
                  className="hue-marker" 
                  style={{ left: `${(item.value / 360) * 100}%` }}
                  onClick={() => setHue(item.value)}
                >
                  <span className="marker-text">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="slider-group">
          <div className="label-header">
            <span>許容範囲 (猶予): ±{tolerance}°</span>
          </div>
          <input
            type="range"
            min="5"
            max="60"
            value={tolerance}
            onChange={(e) => setTolerance(parseInt(e.target.value))}
            className="tolerance-input"
          />
        </div>
      </div>
      
      <div className="usage-guide">
        <p>カメラ映像の中で、選択した色だけがカラーで表示されます。</p>
        <p>それ以外の色は白黒になるので、目的の色を探しやすくなります。</p>
      </div>
    </div>
  )
}

export default App
