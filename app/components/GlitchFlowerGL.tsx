'use client'

import { useEffect, useRef, useCallback } from 'react'

export interface GlitchFlowerConfig {
  blockSize: number
  density: number
  colorPalette: string[]
  animationSpeed: number
  circleProbability: number
  asciiProbability: number
  movementProbability: number
  foregroundProbability: number
  largeBlockProbability: number
  marginPercent: number
  glowIntensity: number
  noiseScale: number
}

export const defaultConfig: GlitchFlowerConfig = {
  blockSize: 11,
  density: 0.45,
  colorPalette: ['#F5F5F5', '#BA55D3', '#FFA07A', '#B9E979', '#40E0D0', '#0000FF'],
  animationSpeed: 1.0,
  circleProbability: 0.3,
  asciiProbability: 0.8,
  movementProbability: 0.25,
  foregroundProbability: 0.3,
  largeBlockProbability: 0.04,
  marginPercent: 0.4,
  glowIntensity: 0.5,
  noiseScale: 1.0,
}

// Convert hex to RGB (0-1 range)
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

const vertexShaderSource = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;

  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`

const fragmentShaderSource = `
  precision highp float;

  varying vec2 v_texCoord;

  uniform sampler2D u_image;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_blockSize;
  uniform float u_density;
  uniform float u_circleProbability;
  uniform float u_asciiProbability;
  uniform float u_movementProbability;
  uniform float u_foregroundProbability;
  uniform float u_largeBlockProbability;
  uniform float u_marginPercent;
  uniform float u_glowIntensity;
  uniform float u_noiseScale;
  uniform float u_animationSpeed;
  uniform vec3 u_colors[6];
  uniform int u_colorCount;

  // Hash function for pseudo-random numbers
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  // 2D noise
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Fractal Brownian Motion
  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;

    for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p * frequency);
      amplitude *= 0.5;
      frequency *= 2.0;
    }

    return value;
  }

  // Get color from palette based on index
  vec3 getColor(int index) {
    if (index == 0) return u_colors[0];
    if (index == 1) return u_colors[1];
    if (index == 2) return u_colors[2];
    if (index == 3) return u_colors[3];
    if (index == 4) return u_colors[4];
    return u_colors[5];
  }

  // Map brightness to palette color
  vec3 brightnessToColor(float brightness) {
    float index = brightness * float(u_colorCount - 1);
    int i = int(floor(index));
    float t = fract(index);

    vec3 c1 = getColor(i);
    vec3 c2 = getColor(min(i + 1, u_colorCount - 1));

    return mix(c1, c2, t);
  }

  // ASCII character pattern
  float asciiPattern(vec2 uv, float seed) {
    vec2 grid = fract(uv * 4.0);
    float pattern = step(0.3, hash(vec2(seed, floor(uv.x * 4.0) + floor(uv.y * 4.0) * 10.0)));

    // Create different patterns based on seed
    float type = floor(hash(vec2(seed * 1.5, seed * 2.3)) * 4.0);

    if (type < 1.0) {
      // @ pattern
      float d = length(grid - 0.5);
      return smoothstep(0.4, 0.35, d) * smoothstep(0.15, 0.2, d);
    } else if (type < 2.0) {
      // # pattern
      float h = step(0.35, grid.x) * step(grid.x, 0.65);
      float v = step(0.35, grid.y) * step(grid.y, 0.65);
      return max(h, v);
    } else if (type < 3.0) {
      // * pattern
      vec2 c = grid - 0.5;
      float r = length(c);
      float a = atan(c.y, c.x);
      return smoothstep(0.3, 0.25, r) * (0.5 + 0.5 * sin(a * 6.0));
    } else {
      // % pattern
      float d1 = length(grid - vec2(0.3, 0.3));
      float d2 = length(grid - vec2(0.7, 0.7));
      float line = abs(grid.x - grid.y);
      return smoothstep(0.15, 0.1, d1) + smoothstep(0.15, 0.1, d2) + smoothstep(0.1, 0.05, line);
    }
  }

  void main() {
    vec2 uv = v_texCoord;
    vec2 pixelCoord = uv * u_resolution;

    // Calculate block coordinates
    float blockSizePixels = u_blockSize;
    vec2 blockCoord = floor(pixelCoord / blockSizePixels);
    vec2 blockUV = fract(pixelCoord / blockSizePixels);

    // Distance from center (for margin)
    vec2 center = u_resolution * 0.5;
    vec2 fromCenter = abs(pixelCoord - center) / center;
    float rectDist = max(fromCenter.x, fromCenter.y);

    // Sample the flower image
    vec4 flowerColor = texture2D(u_image, uv);
    float brightness = dot(flowerColor.rgb, vec3(0.299, 0.587, 0.114));
    float hasFlower = step(0.08, flowerColor.a) * step(0.08, brightness);

    // Time with animation speed
    float time = u_time * u_animationSpeed;

    // Block seed for randomness
    float blockSeed = hash(blockCoord);
    float animatedSeed = hash(blockCoord + floor(time * 0.5));

    // Movement offset
    vec2 moveOffset = vec2(0.0);
    if (hash(blockCoord * 1.7) < u_movementProbability) {
      float movePhase = hash(blockCoord * 2.3) * 6.28;
      float moveDir = step(0.5, hash(blockCoord * 3.1));
      float oscillation = sin(time * 0.5 + movePhase) * 2.0;
      moveOffset = mix(vec2(oscillation, 0.0), vec2(0.0, oscillation), moveDir);
    }

    // Apply movement to block lookup
    vec2 movedBlockCoord = floor((pixelCoord - moveOffset * blockSizePixels) / blockSizePixels);
    float movedBlockSeed = hash(movedBlockCoord);

    // Density falloff from center
    float falloff = pow(1.0 - rectDist, 2.0);
    float adjustedDensity = u_density * 1.5 * falloff;

    // Check if we should show a block
    float showBlock = step(1.0 - adjustedDensity, movedBlockSeed) * step(rectDist, 1.0 - u_marginPercent);

    // Large blocks
    float largeBlockSeed = hash(floor(movedBlockCoord / 3.0));
    float isLargeBlock = step(1.0 - u_largeBlockProbability * 5.0, largeBlockSeed) * step(rectDist, 1.0 - u_marginPercent - 0.1);
    showBlock = max(showBlock, isLargeBlock);

    // Choose color from palette
    int colorIndex = int(floor(hash(movedBlockCoord + floor(time * 0.1)) * float(u_colorCount)));
    vec3 blockColor = getColor(colorIndex);

    // Circle overlay
    float circleMask = 0.0;
    if (hash(movedBlockCoord * 1.3) < u_circleProbability) {
      float dist = length(blockUV - 0.5) * 2.0;
      circleMask = 1.0 - smoothstep(0.9, 1.0, dist);
      int circleColorIndex = int(floor(hash(movedBlockCoord * 1.5 + floor(time * 0.1)) * float(u_colorCount)));
      vec3 circleColor = getColor(circleColorIndex);
      blockColor = mix(blockColor, circleColor, circleMask);
    }

    // ASCII overlay
    float asciiMask = 0.0;
    vec3 asciiColor = vec3(1.0);
    if (hash(movedBlockCoord * 1.9) < u_asciiProbability) {
      float charSeed = hash(movedBlockCoord + floor(time * 0.3));
      asciiMask = asciiPattern(blockUV, charSeed) * 0.8;
      int asciiColorIndex = int(floor(hash(movedBlockCoord * 2.1 + floor(time * 0.15)) * float(u_colorCount)));
      asciiColor = getColor(asciiColorIndex);
    }

    // Foreground/background determination
    float isForeground = step(1.0 - u_foregroundProbability, hash(movedBlockCoord * 2.7));

    // Combine layers
    vec3 finalColor = vec3(0.0);
    float finalAlpha = 0.0;

    // Background blocks (behind flower)
    if (showBlock > 0.5 && isForeground < 0.5) {
      finalColor = mix(blockColor, asciiColor, asciiMask);
      finalAlpha = showBlock;
    }

    // Flower layer
    if (hasFlower > 0.5) {
      // Grayscale flower
      vec3 grayFlower = vec3(brightness) * 1.2;

      // Color-mapped overlay
      vec3 mappedColor = brightnessToColor(brightness);

      // Blend flower with mapped colors
      finalColor = mix(finalColor, grayFlower, hasFlower * 0.7);
      finalColor = mix(finalColor, mappedColor, hasFlower * 0.6);
      finalAlpha = max(finalAlpha, hasFlower);

      // ASCII on flower
      if (hash(blockCoord * 3.3) < u_asciiProbability * 0.5) {
        float flowerAscii = asciiPattern(blockUV, hash(blockCoord + floor(time * 0.2)));
        int flowerAsciiColor = int(floor(hash(blockCoord * 3.5 + floor(time * 0.1)) * float(u_colorCount)));
        finalColor = mix(finalColor, getColor(flowerAsciiColor), flowerAscii * 0.5);
      }
    }

    // Foreground blocks (in front of flower) with multiply blend
    if (showBlock > 0.5 && isForeground > 0.5) {
      vec3 fgColor = mix(blockColor, asciiColor, asciiMask);
      finalColor = finalColor * fgColor; // Multiply blend
      finalAlpha = max(finalAlpha, showBlock);
    }

    // Add subtle glow
    float glow = fbm(pixelCoord * 0.01 * u_noiseScale + time * 0.1) * u_glowIntensity;
    finalColor += glow * 0.1;

    // Add subtle noise for texture
    float texNoise = hash(pixelCoord + time) * 0.03;
    finalColor += texNoise;

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`

interface GlitchFlowerGLProps {
  src: string
  width: number
  height: number
  config: GlitchFlowerConfig
  className?: string
}

export default function GlitchFlowerGL({
  src,
  width,
  height,
  config,
  className = ''
}: GlitchFlowerGLProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<WebGLRenderingContext | null>(null)
  const programRef = useRef<WebGLProgram | null>(null)
  const textureRef = useRef<WebGLTexture | null>(null)
  const animationRef = useRef<number>(0)
  const startTimeRef = useRef<number>(Date.now())

  const createShader = useCallback((gl: WebGLRenderingContext, type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null

    gl.shaderSource(shader, source)
    gl.compileShader(shader)

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }

    return shader
  }, [])

  const createProgram = useCallback((gl: WebGLRenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader) => {
    const program = gl.createProgram()
    if (!program) return null

    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      return null
    }

    return program
  }, [])

  const loadTexture = useCallback((gl: WebGLRenderingContext, url: string): Promise<WebGLTexture | null> => {
    return new Promise((resolve) => {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)

      // Placeholder pixel
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))

      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        resolve(texture)
      }
      image.onerror = () => resolve(null)
      image.src = url
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true
    })
    if (!gl) {
      console.error('WebGL not supported')
      return
    }

    glRef.current = gl

    // Create shaders
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource)
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource)

    if (!vertexShader || !fragmentShader) return

    const program = createProgram(gl, vertexShader, fragmentShader)
    if (!program) return

    programRef.current = program

    // Set up geometry (full-screen quad)
    const positions = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ])

    const texCoords = new Float32Array([
      0, 1,
      1, 1,
      0, 0,
      1, 0,
    ])

    const positionBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)

    const positionLoc = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(positionLoc)
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0)

    const texCoordBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW)

    const texCoordLoc = gl.getAttribLocation(program, 'a_texCoord')
    gl.enableVertexAttribArray(texCoordLoc)
    gl.vertexAttribPointer(texCoordLoc, 2, gl.FLOAT, false, 0, 0)

    // Load texture
    loadTexture(gl, src).then((texture) => {
      textureRef.current = texture
    })

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [createShader, createProgram, loadTexture, src])

  useEffect(() => {
    const gl = glRef.current
    const program = programRef.current
    if (!gl || !program) return

    const render = () => {
      const time = (Date.now() - startTimeRef.current) / 1000

      gl.viewport(0, 0, width, height)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.useProgram(program)

      // Set uniforms
      gl.uniform1f(gl.getUniformLocation(program, 'u_time'), time)
      gl.uniform2f(gl.getUniformLocation(program, 'u_resolution'), width, height)
      gl.uniform1f(gl.getUniformLocation(program, 'u_blockSize'), config.blockSize)
      gl.uniform1f(gl.getUniformLocation(program, 'u_density'), config.density)
      gl.uniform1f(gl.getUniformLocation(program, 'u_circleProbability'), config.circleProbability)
      gl.uniform1f(gl.getUniformLocation(program, 'u_asciiProbability'), config.asciiProbability)
      gl.uniform1f(gl.getUniformLocation(program, 'u_movementProbability'), config.movementProbability)
      gl.uniform1f(gl.getUniformLocation(program, 'u_foregroundProbability'), config.foregroundProbability)
      gl.uniform1f(gl.getUniformLocation(program, 'u_largeBlockProbability'), config.largeBlockProbability)
      gl.uniform1f(gl.getUniformLocation(program, 'u_marginPercent'), config.marginPercent)
      gl.uniform1f(gl.getUniformLocation(program, 'u_glowIntensity'), config.glowIntensity)
      gl.uniform1f(gl.getUniformLocation(program, 'u_noiseScale'), config.noiseScale)
      gl.uniform1f(gl.getUniformLocation(program, 'u_animationSpeed'), config.animationSpeed)

      // Set color palette
      const colors: number[] = []
      for (let i = 0; i < 6; i++) {
        const rgb = i < config.colorPalette.length
          ? hexToRgb(config.colorPalette[i])
          : [1, 1, 1] as [number, number, number]
        colors.push(...rgb)
      }
      gl.uniform3fv(gl.getUniformLocation(program, 'u_colors'), new Float32Array(colors))
      gl.uniform1i(gl.getUniformLocation(program, 'u_colorCount'), Math.min(config.colorPalette.length, 6))

      // Bind texture
      if (textureRef.current) {
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, textureRef.current)
        gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0)
      }

      // Draw
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      animationRef.current = requestAnimationFrame(render)
    }

    render()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [width, height, config])

  // Reload texture when src changes
  useEffect(() => {
    const gl = glRef.current
    if (!gl) return

    loadTexture(gl, src).then((texture) => {
      textureRef.current = texture
    })
  }, [src, loadTexture])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      style={{
        width,
        height,
        backgroundColor: '#000',
      }}
    />
  )
}
