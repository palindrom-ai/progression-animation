'use client'

import { useEffect, useState, useRef } from 'react'

export interface GlitchFlowerConfig {
  blockSize: number
  density: number
  colorPalette: string[]
  asciiChars: string[]
  animationSpeed: number
  circleProbability: number
  asciiProbability: number
  movementProbability: number
  foregroundProbability: number
  largeBlockProbability: number
  largeBlockMinSize: number
  largeBlockMaxSize: number
  marginPercent: number
}

export const defaultConfig: GlitchFlowerConfig = {
  blockSize: 11,
  density: 0.45,
  colorPalette: ['#F5F5F5', '#BA55D3', '#FFA07A', '#B9E979', '#40E0D0', '#0000FF'],
  asciiChars: ['@', '#', '$', '%', '&', '!', '*', '^'],
  animationSpeed: 150,
  circleProbability: 0.3,
  asciiProbability: 0.8,
  movementProbability: 0.25,
  foregroundProbability: 0.3,
  largeBlockProbability: 0.04,
  largeBlockMinSize: 2,
  largeBlockMaxSize: 5,
  marginPercent: 0.4,
}

interface GlitchFlowerProps {
  src: string
  width: number
  height: number
  config: GlitchFlowerConfig
  className?: string
}

// Seeded random for consistency
const seededRandom = (seed: number) => {
  const x = Math.sin(seed * 9999) * 10000
  return x - Math.floor(x)
}

interface GridCell {
  color: string | null
  hasCircle: boolean
  circleColor?: string
  showAscii: boolean
  char: string
  charColor: string
  foreground: boolean
  moves: boolean
  moveDirection: 'horizontal' | 'vertical'
  moveSpeed: number
  movePhase: number
}

interface FlowerCell {
  color: string
  brightness: number
  showAscii: boolean
  char: string
  charColor: string
}

export default function GlitchFlower({
  src,
  width,
  height,
  config,
  className = ''
}: GlitchFlowerProps) {
  const [grid, setGrid] = useState<GridCell[][]>([])
  const [flowerGrid, setFlowerGrid] = useState<FlowerCell[][]>([])
  const [tick, setTick] = useState(0)
  const animationRef = useRef<NodeJS.Timeout | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const {
    blockSize,
    density,
    colorPalette,
    asciiChars,
    animationSpeed,
    circleProbability,
    asciiProbability,
    movementProbability,
    foregroundProbability,
    largeBlockProbability,
    largeBlockMinSize,
    largeBlockMaxSize,
    marginPercent,
  } = config

  // Map brightness to color palette
  const brightnessToColor = (brightness: number): string => {
    const index = Math.floor((brightness / 255) * (colorPalette.length - 1))
    return colorPalette[Math.min(index, colorPalette.length - 1)]
  }

  // Animation loop
  useEffect(() => {
    animationRef.current = setInterval(() => {
      setTick(t => t + 1)
    }, animationSpeed)

    return () => {
      if (animationRef.current) {
        clearInterval(animationRef.current)
      }
    }
  }, [animationSpeed])

  // Load flower image and create color-mapped grid
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const img = new window.Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      const cols = Math.ceil(width / blockSize)
      const rows = Math.ceil(height / blockSize)

      const scaleX = img.width / width
      const scaleY = img.height / height

      const newFlowerGrid: FlowerCell[][] = []

      for (let row = 0; row < rows; row++) {
        const rowData: FlowerCell[] = []
        for (let col = 0; col < cols; col++) {
          const imgX = Math.floor((col * blockSize + blockSize / 2) * scaleX)
          const imgY = Math.floor((row * blockSize + blockSize / 2) * scaleY)

          try {
            const pixel = ctx.getImageData(imgX, imgY, 1, 1).data
            const r = pixel[0]
            const g = pixel[1]
            const b = pixel[2]
            const a = pixel[3]

            const brightness = (r * 0.299 + g * 0.587 + b * 0.114)

            if (a > 30 && brightness > 20) {
              const seed = row * 173 + col * 311
              const animSeed = seed + Math.floor(tick / 2) * 7
              const showAscii = seededRandom(seed + 500) < asciiProbability
              const charIndex = Math.floor(seededRandom(animSeed + 501) * asciiChars.length)
              const charColorIndex = Math.floor(seededRandom(animSeed + 502) * colorPalette.length)

              rowData.push({
                color: brightnessToColor(brightness),
                brightness,
                showAscii,
                char: asciiChars[charIndex],
                charColor: colorPalette[charColorIndex]
              })
            } else {
              rowData.push({
                color: '',
                brightness: 0,
                showAscii: false,
                char: '',
                charColor: ''
              })
            }
          } catch {
            rowData.push({
              color: '',
              brightness: 0,
              showAscii: false,
              char: '',
              charColor: ''
            })
          }
        }
        newFlowerGrid.push(rowData)
      }

      setFlowerGrid(newFlowerGrid)
    }

    img.src = src
  }, [src, width, height, blockSize, tick, asciiProbability, asciiChars, colorPalette])

  useEffect(() => {
    const cols = Math.ceil(width / blockSize)
    const rows = Math.ceil(height / blockSize)
    const centerX = cols / 2
    const centerY = rows / 2

    const newGrid: GridCell[][] = []
    for (let row = 0; row < rows; row++) {
      const rowData: GridCell[] = []
      for (let col = 0; col < cols; col++) {
        rowData.push({
          color: null,
          hasCircle: false,
          showAscii: false,
          char: '',
          charColor: '#ffffff',
          foreground: false,
          moves: false,
          moveDirection: 'horizontal',
          moveSpeed: 10,
          movePhase: 0
        })
      }
      newGrid.push(rowData)
    }

    const fillCell = (row: number, col: number, color: string, hasCircle: boolean, circleColor: string | undefined, foreground: boolean) => {
      if (row >= 0 && row < rows && col >= 0 && col < cols && newGrid[row][col].color === null) {
        const baseSeed = row * 173 + col * 311
        const animSeed = baseSeed + Math.floor(tick / 2) * 7
        const showAscii = seededRandom(baseSeed + 100) < asciiProbability
        const charIndex = Math.floor(seededRandom(animSeed + 101) * asciiChars.length)
        const charColorIndex = Math.floor(seededRandom(animSeed + 102) * colorPalette.length)

        const moves = seededRandom(baseSeed + 200) < movementProbability
        const moveDirection = seededRandom(baseSeed + 201) < 0.5 ? 'horizontal' : 'vertical'
        const moveSpeed = Math.floor(seededRandom(baseSeed + 202) * 15) + 5
        const movePhase = Math.floor(seededRandom(baseSeed + 203) * 100)

        newGrid[row][col] = {
          color,
          hasCircle,
          circleColor,
          showAscii,
          char: asciiChars[charIndex],
          charColor: colorPalette[charColorIndex],
          foreground,
          moves,
          moveDirection,
          moveSpeed,
          movePhase
        }
      }
    }

    // Large blocks
    const numLargeBlocks = Math.floor((cols * rows) * largeBlockProbability)

    for (let i = 0; i < numLargeBlocks; i++) {
      const seed = i * 997 + 12345

      const col = Math.floor(seededRandom(seed + 1) * cols)
      const row = Math.floor(seededRandom(seed + 2) * rows)

      const dx = Math.abs(col - centerX) / centerX
      const dy = Math.abs(row - centerY) / centerY
      const rectDist = Math.max(dx, dy)

      if (rectDist > (1 - marginPercent - 0.1)) continue

      const blockW = Math.floor(seededRandom(seed + 3) * (largeBlockMaxSize - largeBlockMinSize + 1)) + largeBlockMinSize
      const blockH = Math.floor(seededRandom(seed + 4) * (largeBlockMaxSize - largeBlockMinSize + 1)) + largeBlockMinSize

      const colorTick = Math.floor(tick / 10)
      const colorIndex = Math.floor(seededRandom(seed + 5 + colorTick) * colorPalette.length)
      const color = colorPalette[colorIndex]

      const foreground = seededRandom(seed + 6) < foregroundProbability

      for (let r = 0; r < blockH; r++) {
        for (let c = 0; c < blockW; c++) {
          fillCell(row + r, col + c, color, false, undefined, foreground)
        }
      }
    }

    // Individual cells
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (newGrid[row][col].color !== null) continue

        const seed = row * 173 + col * 311
        const rand = seededRandom(seed)

        const dx = Math.abs(col - centerX) / centerX
        const dy = Math.abs(row - centerY) / centerY
        const rectDist = Math.max(dx, dy)

        if (rectDist > (1 - marginPercent)) continue

        const falloff = Math.pow(1 - rectDist, 2)
        const adjustedDensity = density * 1.5 * falloff

        if (rand < adjustedDensity) {
          const colorTick = Math.floor(tick / 8)
          const colorIndex = Math.floor(seededRandom(seed + 1 + colorTick) * colorPalette.length)
          const color = colorPalette[colorIndex]

          const hasCircle = seededRandom(seed + 2) < circleProbability
          let circleColor: string | undefined
          if (hasCircle) {
            let circleColorIndex = Math.floor(seededRandom(seed + 3 + colorTick) * colorPalette.length)
            if (circleColorIndex === colorIndex) {
              circleColorIndex = (circleColorIndex + 1) % colorPalette.length
            }
            circleColor = colorPalette[circleColorIndex]
          }

          const foreground = seededRandom(seed + 4) < foregroundProbability

          fillCell(row, col, color, hasCircle, circleColor, foreground)
        }
      }
    }

    setGrid(newGrid)
  }, [width, height, blockSize, density, tick, colorPalette, asciiChars, asciiProbability, movementProbability, foregroundProbability, largeBlockProbability, largeBlockMinSize, largeBlockMaxSize, marginPercent, circleProbability])

  const renderCell = (cell: GridCell, row: number, col: number, index: number) => {
    if (!cell.color) return null

    let offsetX = 0
    let offsetY = 0
    if (cell.moves) {
      const moveStep = Math.floor((tick + cell.movePhase) / cell.moveSpeed)
      const oscillation = Math.sin(moveStep * 0.3) * 2
      const offset = Math.round(oscillation) * blockSize
      if (cell.moveDirection === 'horizontal') {
        offsetX = offset
      } else {
        offsetY = offset
      }
    }

    return (
      <div
        key={index}
        style={{
          position: 'absolute',
          left: col * blockSize + offsetX,
          top: row * blockSize + offsetY,
          width: blockSize,
          height: blockSize,
          backgroundColor: cell.color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'left 0.2s ease, top 0.2s ease, background-color 0.15s ease',
        }}
      >
        {cell.hasCircle && (
          <div
            style={{
              position: 'absolute',
              width: blockSize,
              height: blockSize,
              borderRadius: '50%',
              backgroundColor: cell.circleColor,
              transition: 'background-color 0.15s ease',
            }}
          />
        )}
        {cell.showAscii && (
          <span
            style={{
              position: 'relative',
              zIndex: 1,
              color: cell.charColor,
              fontSize: blockSize * 0.6,
              fontFamily: 'monospace',
              fontWeight: 'bold',
              transition: 'color 0.15s ease',
            }}
          >
            {cell.char}
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      className={`glitch-flower-container ${className}`}
      style={{
        position: 'relative',
        width,
        height,
        backgroundColor: '#000000',
        overflow: 'hidden',
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Background blocks */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 10,
        }}
      >
        {grid.flatMap((rowData, row) =>
          rowData.map((cell, col) =>
            !cell.foreground ? renderCell(cell, row, col, row * 1000 + col) : null
          )
        )}
      </div>

      {/* Base grayscale flower image */}
      <img
        src={src}
        alt=""
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          maxWidth: '100%',
          maxHeight: '100%',
          objectFit: 'contain',
          filter: 'grayscale(100%) contrast(1.2)',
          zIndex: 20,
        }}
      />

      {/* Flower color-mapped overlay */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 25,
        }}
      >
        {flowerGrid.flatMap((rowData, row) =>
          rowData.map((cell, col) =>
            cell.color ? (
              <div
                key={`flower-${row}-${col}`}
                style={{
                  position: 'absolute',
                  left: col * blockSize,
                  top: row * blockSize,
                  width: blockSize,
                  height: blockSize,
                  backgroundColor: cell.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.15s ease',
                }}
              >
                {cell.showAscii && (
                  <span
                    style={{
                      color: cell.charColor,
                      fontSize: blockSize * 0.6,
                      fontFamily: 'monospace',
                      fontWeight: 'bold',
                    }}
                  >
                    {cell.char}
                  </span>
                )}
              </div>
            ) : null
          )
        )}
      </div>

      {/* Foreground blocks */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 30,
          mixBlendMode: 'multiply',
        }}
      >
        {grid.flatMap((rowData, row) =>
          rowData.map((cell, col) =>
            cell.foreground ? renderCell(cell, row, col, row * 1000 + col) : null
          )
        )}
      </div>
    </div>
  )
}
