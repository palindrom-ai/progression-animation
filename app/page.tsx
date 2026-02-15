'use client'

import { useState, useRef } from 'react'
import GlitchFlowerGL, { GlitchFlowerConfig, defaultConfig as defaultGlitchConfig } from './components/GlitchFlowerGL'
import DitherEffectGL, { DitherEffectConfig, defaultDitherConfig, AnimationMode } from './components/DitherEffectGL'

const animationModes: { id: AnimationMode; name: string; description: string }[] = [
  { id: 'none', name: 'Static', description: 'Single centered rectangle' },
  { id: 'random', name: 'Random', description: 'Random rectangles appearing' },
  { id: 'right-half', name: 'Right Half', description: 'Covers right half of image' },
  { id: 'mouse-follow', name: 'Mouse Follow', description: 'Rectangle follows cursor' },
]

type AnimationType = 'glitch-flower' | 'dither-effect'

const publicMediaFiles = [
  { name: 'Hero Flower', path: '/hero-flower.png', isVideo: false },
  { name: 'Video Flower', path: '/video-flower.mp4', isVideo: true },
  { name: 'Video Flower 2', path: '/video-flower-2.mp4', isVideo: true },
  { name: 'File Icon', path: '/file.svg', isVideo: false },
  { name: 'Globe Icon', path: '/globe.svg', isVideo: false },
  { name: 'Next.js Logo', path: '/next.svg', isVideo: false },
  { name: 'Vercel Logo', path: '/vercel.svg', isVideo: false },
  { name: 'Window Icon', path: '/window.svg', isVideo: false },
]

const animations = [
  { id: 'dither-effect' as const, name: 'Dither Effect', description: 'Image with dithered rectangle overlay' },
  { id: 'glitch-flower' as const, name: 'Glitch Flower', description: 'Pixelated flower with ASCII overlay' },
]

export default function Home() {
  const [selectedAnimation, setSelectedAnimation] = useState<AnimationType>('dither-effect')
  const [glitchConfig, setGlitchConfig] = useState<GlitchFlowerConfig>(defaultGlitchConfig)
  const [ditherConfig, setDitherConfig] = useState<DitherEffectConfig>(defaultDitherConfig)
  const [mediaSrc, setMediaSrc] = useState('/hero-flower.png')
  const [isVideo, setIsVideo] = useState(false)
  const [glitchColorInput, setGlitchColorInput] = useState(defaultGlitchConfig.colorPalette.join(', '))
  const fileInputRef = useRef<HTMLInputElement>(null)

  const updateGlitchConfig = (key: keyof GlitchFlowerConfig, value: number | string | string[]) => {
    setGlitchConfig(prev => ({ ...prev, [key]: value }))
  }

  const updateDitherConfig = (key: keyof DitherEffectConfig, value: number | string | boolean) => {
    setDitherConfig(prev => ({ ...prev, [key]: value }))
  }

  const handleGlitchColorChange = (value: string) => {
    setGlitchColorInput(value)
    const colors = value.split(',').map(c => c.trim()).filter(c => c.match(/^#[0-9A-Fa-f]{6}$/))
    if (colors.length > 0) {
      updateGlitchConfig('colorPalette', colors)
    }
  }

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const isVideoFile = file.type.startsWith('video/')
      setIsVideo(isVideoFile)

      const reader = new FileReader()
      reader.onload = (event) => {
        setMediaSrc(event.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleMediaSelect = (path: string) => {
    const selected = publicMediaFiles.find(f => f.path === path)
    if (selected) {
      setMediaSrc(selected.path)
      setIsVideo(selected.isVideo)
    }
  }

  const resetToDefault = () => {
    if (selectedAnimation === 'glitch-flower') {
      setGlitchConfig(defaultGlitchConfig)
      setGlitchColorInput(defaultGlitchConfig.colorPalette.join(', '))
    } else {
      setDitherConfig(defaultDitherConfig)
    }
    setMediaSrc('/hero-flower.png')
    setIsVideo(false)
  }

  const currentConfig = selectedAnimation === 'glitch-flower' ? glitchConfig : ditherConfig

  return (
    <main className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Progression Animation</h1>
        <p className="text-gray-400 mb-6">WebGL-powered animation configurator</p>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Preview */}
          <div className="flex-1 bg-black rounded-lg overflow-hidden flex items-center justify-center min-h-[600px]">
            {selectedAnimation === 'glitch-flower' ? (
              <GlitchFlowerGL
                src={mediaSrc}
                width={600}
                height={600}
                config={glitchConfig}
              />
            ) : (
              <DitherEffectGL
                src={mediaSrc}
                width={600}
                height={600}
                config={ditherConfig}
                isVideo={isVideo}
              />
            )}
          </div>

          {/* Controls */}
          <div className="w-full lg:w-96 bg-gray-800 rounded-lg p-6 space-y-6 overflow-y-auto max-h-[80vh]">
            {/* Animation Selector */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-300">Animation Type</label>
              <select
                value={selectedAnimation}
                onChange={(e) => setSelectedAnimation(e.target.value as AnimationType)}
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white border border-gray-600 focus:border-purple-500 focus:outline-none"
              >
                {animations.map((anim) => (
                  <option key={anim.id} value={anim.id}>
                    {anim.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-400">
                {animations.find(a => a.id === selectedAnimation)?.description}
              </p>
            </div>

            <hr className="border-gray-600" />

            {/* Media Selection - shared */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-300">Select Media</label>
              <select
                value={mediaSrc.startsWith('/') ? mediaSrc : ''}
                onChange={(e) => handleMediaSelect(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white border border-gray-600 focus:border-purple-500 focus:outline-none"
              >
                <option value="" disabled>Choose from public folder</option>
                {publicMediaFiles.map((file) => (
                  <option key={file.path} value={file.path}>
                    {file.name}
                  </option>
                ))}
              </select>
              <div className="text-center text-xs text-gray-400 py-1">or</div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition"
              >
                Upload Custom Media
              </button>
              {isVideo && (
                <p className="text-xs text-green-400">Video loaded</p>
              )}
              {!mediaSrc.startsWith('/') && mediaSrc && (
                <p className="text-xs text-blue-400">Custom media loaded</p>
              )}
            </div>

            <hr className="border-gray-600" />

            {/* Dither Effect Controls */}
            {selectedAnimation === 'dither-effect' && (
              <>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">Animation Mode</label>
                  <select
                    value={ditherConfig.animationMode}
                    onChange={(e) => updateDitherConfig('animationMode', e.target.value)}
                    className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white border border-gray-600 focus:border-purple-500 focus:outline-none"
                  >
                    {animationModes.map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-400">
                    {animationModes.find(m => m.id === ditherConfig.animationMode)?.description}
                  </p>
                </div>

                <hr className="border-gray-600" />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Block Size: {ditherConfig.blockSize}px
                  </label>
                  <input
                    type="range"
                    min="4"
                    max="48"
                    value={ditherConfig.blockSize}
                    onChange={(e) => updateDitherConfig('blockSize', parseInt(e.target.value))}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Brightness Threshold: {ditherConfig.brightnessThreshold}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="255"
                    value={ditherConfig.brightnessThreshold}
                    onChange={(e) => updateDitherConfig('brightnessThreshold', parseInt(e.target.value))}
                    className="w-full accent-purple-500"
                  />
                  <p className="text-xs text-gray-400">
                    Blocks appear where brightness {ditherConfig.invertThreshold ? '≥' : '<'} threshold
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-300">Invert Threshold</label>
                  <button
                    onClick={() => updateDitherConfig('invertThreshold', !ditherConfig.invertThreshold)}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      ditherConfig.invertThreshold ? 'bg-purple-600' : 'bg-gray-600'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 bg-white rounded-full transition-transform ${
                        ditherConfig.invertThreshold ? 'translate-x-6' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Grain Intensity: {(ditherConfig.grainIntensity * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={ditherConfig.grainIntensity * 100}
                    onChange={(e) => updateDitherConfig('grainIntensity', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Circle Probability: {(ditherConfig.circleProbability * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={ditherConfig.circleProbability * 100}
                    onChange={(e) => updateDitherConfig('circleProbability', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    ASCII Probability: {(ditherConfig.asciiProbability * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={ditherConfig.asciiProbability * 100}
                    onChange={(e) => updateDitherConfig('asciiProbability', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <hr className="border-gray-600" />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Block Color Gradient
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Dark (0)</p>
                      <input
                        type="color"
                        value={ditherConfig.blockColorStart}
                        onChange={(e) => updateDitherConfig('blockColorStart', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Light (255)</p>
                      <input
                        type="color"
                        value={ditherConfig.blockColorEnd}
                        onChange={(e) => updateDitherConfig('blockColorEnd', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Circle Color Gradient
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Dark (0)</p>
                      <input
                        type="color"
                        value={ditherConfig.circleColorStart}
                        onChange={(e) => updateDitherConfig('circleColorStart', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Light (255)</p>
                      <input
                        type="color"
                        value={ditherConfig.circleColorEnd}
                        onChange={(e) => updateDitherConfig('circleColorEnd', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    ASCII Color Gradient
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Dark (0)</p>
                      <input
                        type="color"
                        value={ditherConfig.asciiColorStart}
                        onChange={(e) => updateDitherConfig('asciiColorStart', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-gray-400 mb-1">Light (255)</p>
                      <input
                        type="color"
                        value={ditherConfig.asciiColorEnd}
                        onChange={(e) => updateDitherConfig('asciiColorEnd', e.target.value)}
                        className="w-full h-10 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {ditherConfig.animationMode === 'random' && (
                  <>
                    <hr className="border-gray-600" />

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-300">
                        Rectangle Count: {ditherConfig.rectangleCount}
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={ditherConfig.rectangleCount}
                        onChange={(e) => updateDitherConfig('rectangleCount', parseInt(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-300">
                        Rectangle Speed: {ditherConfig.rectangleInterval.toFixed(2)}s
                      </label>
                      <input
                        type="range"
                        min="0.01"
                        max="0.2"
                        step="0.01"
                        value={ditherConfig.rectangleInterval}
                        onChange={(e) => updateDitherConfig('rectangleInterval', parseFloat(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                      <p className="text-xs text-gray-400">Seconds between new rectangles appearing</p>
                    </div>
                  </>
                )}

                <hr className="border-gray-600" />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Rectangle Width: {(ditherConfig.rectWidth * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={ditherConfig.rectWidth * 100}
                    onChange={(e) => updateDitherConfig('rectWidth', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Rectangle Height: {(ditherConfig.rectHeight * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={ditherConfig.rectHeight * 100}
                    onChange={(e) => updateDitherConfig('rectHeight', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <hr className="border-gray-600" />

                {ditherConfig.animationMode === 'right-half' ? (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-300">
                      Split Background Colors
                    </label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <p className="text-xs text-gray-400 mb-1">Left Half</p>
                        <input
                          type="color"
                          value={ditherConfig.backgroundColorLeft}
                          onChange={(e) => updateDitherConfig('backgroundColorLeft', e.target.value)}
                          className="w-full h-10 rounded cursor-pointer"
                        />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-400 mb-1">Right Half</p>
                        <input
                          type="color"
                          value={ditherConfig.backgroundColorRight}
                          onChange={(e) => updateDitherConfig('backgroundColorRight', e.target.value)}
                          className="w-full h-10 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-300">
                      Background Color
                    </label>
                    <input
                      type="color"
                      value={ditherConfig.backgroundColor}
                      onChange={(e) => updateDitherConfig('backgroundColor', e.target.value)}
                      className="w-full h-10 rounded cursor-pointer"
                    />
                  </div>
                )}
              </>
            )}

            {/* Glitch Flower Controls */}
            {selectedAnimation === 'glitch-flower' && (
              <>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Block Size: {glitchConfig.blockSize}px
                  </label>
                  <input
                    type="range"
                    min="4"
                    max="48"
                    value={glitchConfig.blockSize}
                    onChange={(e) => updateGlitchConfig('blockSize', parseInt(e.target.value))}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Density: {(glitchConfig.density * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={glitchConfig.density * 100}
                    onChange={(e) => updateGlitchConfig('density', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Animation Speed: {glitchConfig.animationSpeed.toFixed(1)}x
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="3"
                    step="0.1"
                    value={glitchConfig.animationSpeed}
                    onChange={(e) => updateGlitchConfig('animationSpeed', parseFloat(e.target.value))}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Edge Margin: {(glitchConfig.marginPercent * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="50"
                    value={glitchConfig.marginPercent * 100}
                    onChange={(e) => updateGlitchConfig('marginPercent', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <hr className="border-gray-600" />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Circle Probability: {(glitchConfig.circleProbability * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={glitchConfig.circleProbability * 100}
                    onChange={(e) => updateGlitchConfig('circleProbability', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    ASCII Probability: {(glitchConfig.asciiProbability * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={glitchConfig.asciiProbability * 100}
                    onChange={(e) => updateGlitchConfig('asciiProbability', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Glow Intensity: {(glitchConfig.glowIntensity * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={glitchConfig.glowIntensity * 100}
                    onChange={(e) => updateGlitchConfig('glowIntensity', parseInt(e.target.value) / 100)}
                    className="w-full accent-purple-500"
                  />
                </div>

                <hr className="border-gray-600" />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Color Palette (comma-separated hex, max 6)
                  </label>
                  <textarea
                    value={glitchColorInput}
                    onChange={(e) => handleGlitchColorChange(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-700 rounded-lg text-sm font-mono"
                    rows={2}
                  />
                  <div className="flex flex-wrap gap-1">
                    {glitchConfig.colorPalette.slice(0, 6).map((color, i) => (
                      <div
                        key={i}
                        className="w-6 h-6 rounded border border-gray-500"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <hr className="border-gray-600" />

            {/* Reset Button */}
            <button
              onClick={resetToDefault}
              className="w-full px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded-lg transition"
            >
              Reset to Default
            </button>

            {/* Export Config */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-300">
                Current Config (JSON)
              </label>
              <textarea
                readOnly
                value={JSON.stringify(currentConfig, null, 2)}
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-xs font-mono"
                rows={8}
              />
              <button
                onClick={() => navigator.clipboard.writeText(JSON.stringify(currentConfig, null, 2))}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition text-sm"
              >
                Copy Config to Clipboard
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
