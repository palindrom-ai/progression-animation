'use client'

import { useEffect, useRef, useCallback } from 'react'

export interface FlowFieldConfig {
  particleCount: number
  particleSize: number
  flowSpeed: number
  noiseScale: number
  noiseSpeed: number
  trailLength: number
  colorPalette: string[]
  backgroundColor: string
  lineWidth: number
  turbulence: number
  imageInfluence: number
  imageOpacity: number
}

export const defaultFlowFieldConfig: FlowFieldConfig = {
  particleCount: 5000,
  particleSize: 2.0,
  flowSpeed: 1.0,
  noiseScale: 0.003,
  noiseSpeed: 0.2,
  trailLength: 0.95,
  colorPalette: ['#F5F5F5', '#BA55D3', '#FFA07A', '#B9E979', '#40E0D0', '#0000FF'],
  backgroundColor: '#000000',
  lineWidth: 1.5,
  turbulence: 1.0,
  imageInfluence: 0.5,
  imageOpacity: 0.6,
}

function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (result) {
    return [
      parseInt(result[1], 16) / 255,
      parseInt(result[2], 16) / 255,
      parseInt(result[3], 16) / 255,
    ]
  }
  return [1, 1, 1]
}

interface FlowFieldGLProps {
  src: string
  width: number
  height: number
  config: FlowFieldConfig
  className?: string
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  color: [number, number, number]
  alpha: number
  life: number
}

export default function FlowFieldGL({
  src,
  width,
  height,
  config,
  className = ''
}: FlowFieldGLProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageCanvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const animationRef = useRef<number>(0)
  const timeRef = useRef<number>(0)
  const imageDataRef = useRef<ImageData | null>(null)
  const imageLoadedRef = useRef(false)

  // Load image and extract pixel data for flow influence
  useEffect(() => {
    const imgCanvas = imageCanvasRef.current
    if (!imgCanvas) return

    const ctx = imgCanvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imgCanvas.width = width
      imgCanvas.height = height

      // Center the image
      const scale = Math.min(width / img.width, height / img.height)
      const scaledWidth = img.width * scale
      const scaledHeight = img.height * scale
      const offsetX = (width - scaledWidth) / 2
      const offsetY = (height - scaledHeight) / 2

      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight)

      imageDataRef.current = ctx.getImageData(0, 0, width, height)
      imageLoadedRef.current = true
    }
    img.src = src
  }, [src, width, height])

  // Get brightness at a point (0-1)
  const getBrightness = useCallback((x: number, y: number): number => {
    const data = imageDataRef.current
    if (!data) return 0

    const px = Math.floor(x)
    const py = Math.floor(y)
    if (px < 0 || px >= width || py < 0 || py >= height) return 0

    const idx = (py * width + px) * 4
    const r = data.data[idx]
    const g = data.data[idx + 1]
    const b = data.data[idx + 2]
    const a = data.data[idx + 3]

    if (a < 30) return 0
    return (r * 0.299 + g * 0.587 + b * 0.114) / 255
  }, [width, height])

  // Get gradient direction at a point (for flow around image)
  const getGradient = useCallback((x: number, y: number): { dx: number; dy: number } => {
    const data = imageDataRef.current
    if (!data) return { dx: 0, dy: 0 }

    const sample = (sx: number, sy: number): number => {
      const px = Math.floor(sx)
      const py = Math.floor(sy)
      if (px < 0 || px >= width || py < 0 || py >= height) return 0

      const idx = (py * width + px) * 4
      const a = data.data[idx + 3]
      if (a < 30) return 0

      const r = data.data[idx]
      const g = data.data[idx + 1]
      const b = data.data[idx + 2]
      return (r * 0.299 + g * 0.587 + b * 0.114) / 255
    }

    const step = 2
    const dx = sample(x + step, y) - sample(x - step, y)
    const dy = sample(x, y + step) - sample(x, y - step)

    return { dx, dy }
  }, [width, height])

  // Noise function
  const noise2D = useCallback((x: number, y: number, time: number): number => {
    const scale = config.noiseScale * 100
    const t = time * config.noiseSpeed

    const n1 = Math.sin(x * scale + t) * Math.cos(y * scale * 0.7 + t * 0.8)
    const n2 = Math.sin((x + y) * scale * 0.5 + t * 1.2) * 0.5
    const n3 = Math.cos(x * scale * 1.3 - y * scale * 0.9 + t * 0.6) * 0.3

    return (n1 + n2 + n3) * Math.PI * 2 * config.turbulence
  }, [config.noiseScale, config.noiseSpeed, config.turbulence])

  // Initialize particles
  const initParticles = useCallback(() => {
    const particles: Particle[] = []
    const colors = config.colorPalette.map(hexToRgb)

    for (let i = 0; i < config.particleCount; i++) {
      const colorIdx = Math.floor(Math.random() * colors.length)
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        color: colors[colorIdx],
        alpha: Math.random() * 0.5 + 0.5,
        life: Math.random()
      })
    }

    particlesRef.current = particles
  }, [width, height, config.particleCount, config.colorPalette])

  useEffect(() => {
    initParticles()
  }, [initParticles])

  // Animation loop using 2D canvas
  useEffect(() => {
    const canvas = canvasRef.current
    const imgCanvas = imageCanvasRef.current
    if (!canvas || !imgCanvas) return

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const bgColor = config.backgroundColor

    const render = () => {
      timeRef.current += 0.016 * config.flowSpeed

      // Trail effect - semi-transparent background
      ctx.fillStyle = bgColor
      ctx.globalAlpha = 1 - config.trailLength
      ctx.fillRect(0, 0, width, height)
      ctx.globalAlpha = 1

      // Draw image
      if (imageLoadedRef.current) {
        ctx.globalAlpha = config.imageOpacity
        ctx.drawImage(imgCanvas, 0, 0)
        ctx.globalAlpha = 1
      }

      // Update and draw particles
      const particles = particlesRef.current
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]

        // Get flow angle from noise
        let angle = noise2D(p.x, p.y, timeRef.current)

        // Add image influence - flow around bright areas
        if (imageLoadedRef.current && config.imageInfluence > 0) {
          const gradient = getGradient(p.x, p.y)
          const brightness = getBrightness(p.x, p.y)

          // Perpendicular to gradient = flow around edges
          const perpAngle = Math.atan2(-gradient.dx, gradient.dy)

          // Blend noise angle with image-influenced angle
          if (brightness > 0.1) {
            angle = angle * (1 - config.imageInfluence * brightness) +
                    perpAngle * config.imageInfluence * brightness
          }
        }

        // Update velocity
        p.vx += Math.cos(angle) * 0.5
        p.vy += Math.sin(angle) * 0.5

        // Apply damping
        p.vx *= 0.95
        p.vy *= 0.95

        // Update position
        p.x += p.vx * config.flowSpeed
        p.y += p.vy * config.flowSpeed

        // Wrap around edges
        if (p.x < 0) p.x = width
        if (p.x > width) p.x = 0
        if (p.y < 0) p.y = height
        if (p.y > height) p.y = 0

        // Update life and respawn
        p.life -= 0.001
        if (p.life <= 0) {
          p.x = Math.random() * width
          p.y = Math.random() * height
          p.vx = 0
          p.vy = 0
          p.life = 1
          p.alpha = Math.random() * 0.5 + 0.5
        }

        // Draw particle
        const alpha = p.alpha * p.life
        ctx.fillStyle = `rgba(${Math.floor(p.color[0] * 255)}, ${Math.floor(p.color[1] * 255)}, ${Math.floor(p.color[2] * 255)}, ${alpha})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, config.particleSize, 0, Math.PI * 2)
        ctx.fill()
      }

      animationRef.current = requestAnimationFrame(render)
    }

    render()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [width, height, config, noise2D, getBrightness, getGradient])

  return (
    <div style={{ position: 'relative', width, height }}>
      {/* Hidden canvas for image data */}
      <canvas
        ref={imageCanvasRef}
        style={{ display: 'none' }}
      />
      {/* Main canvas */}
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className={className}
        style={{
          width,
          height,
          backgroundColor: config.backgroundColor,
        }}
      />
    </div>
  )
}
