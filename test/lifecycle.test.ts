import { afterEach, describe, expect, it, vi } from 'vitest'
import { delaminate } from '../src/delaminate.js'
import type { Driver } from '../src/types.js'
import './setup.js'

const driver = () => ({ start: vi.fn<Driver['start']>(), stop: vi.fn<Driver['stop']>() })

function mount(): HTMLElement {
  document.body.innerHTML = '<div id="panel"><h2>Title</h2><p>Body</p></div>'
  return document.getElementById('panel')!
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('handle lifecycle', () => {
  it('drops a custom driver whose start throws, and rethrows', () => {
    const handle = delaminate(mount(), { driver: false })
    const bad: Driver = {
      start: () => {
        throw new Error('no sensor')
      },
      stop: vi.fn(),
    }
    expect(() => handle.setDriver(bad)).toThrow('no sensor')
    const next = driver()
    handle.setDriver(next)
    expect(bad.stop).not.toHaveBeenCalled()
    expect(next.start).toHaveBeenCalledOnce()
    handle.destroy()
  })

  it('does nothing after destroy, and destroy is safe to repeat', () => {
    const panel = mount()
    const before = panel.outerHTML
    const handle = delaminate(panel, { driver: false })
    handle.destroy()
    handle.destroy()
    const late = driver()
    handle.setDriver(late)
    handle.refresh()
    handle.set(1, 1)
    expect(late.start).not.toHaveBeenCalled()
    expect(panel.outerHTML).toBe(before)
  })

  it('gives back the classes and properties the page had set itself', () => {
    document.body.innerHTML =
      '<div id="panel" class="dl-stage" style="--dl-tilt: 5deg !important; --dl-px: 0.5;">' +
      '<h2 class="dl-leaf" style="--dl-z: 3px;">Title</h2><p class="">Body</p></div>'
    const panel = document.getElementById('panel')!
    const before = panel.outerHTML
    const handle = delaminate(panel, { driver: false })
    handle.refresh()
    expect(panel.outerHTML).not.toBe(before)
    handle.destroy()
    expect(panel.outerHTML).toBe(before)
  })

  it('leaves what the page changed while it was wrapped', () => {
    const panel = mount()
    const title = panel.querySelector('h2')!
    title.style.setProperty('--dl-z', '3px')
    const handle = delaminate(panel, { driver: false })
    panel.style.setProperty('--dl-tilt', '7deg')
    panel.style.setProperty('--dl-swing', '4px')
    title.style.setProperty('--dl-z', '9px')
    handle.refresh()
    handle.destroy()
    expect(panel.style.getPropertyValue('--dl-tilt')).toBe('7deg')
    expect(title.style.getPropertyValue('--dl-z')).toBe('9px')
    expect(panel.style.getPropertyValue('--dl-swing')).toBe('4px')
    expect(panel.style.length).toBe(2)
  })

  it('hands back the same handle for a container already wrapped', () => {
    const panel = mount()
    const before = panel.outerHTML
    const handle = delaminate(panel, { driver: false })
    expect(delaminate(panel, { mode: 'tilt', driver: false })).toBe(handle)
    handle.destroy()
    expect(panel.outerHTML).toBe(before)
    const again = delaminate(panel, { driver: false })
    expect(again).not.toBe(handle)
    again.destroy()
  })

  it('attaches nothing when orientation permission resolves after destroy', async () => {
    let grant: (v: string) => void = () => {}
    class Orientation {
      static requestPermission = () => new Promise<string>((r) => (grant = r))
    }
    vi.stubGlobal('DeviceOrientationEvent', Orientation)
    const panel = mount()
    const before = panel.outerHTML
    const handle = delaminate(panel, { driver: false })
    const asked = handle.enableOrientation()
    handle.destroy()
    grant('granted')
    await expect(asked).resolves.toBe(false)
    expect(panel.outerHTML).toBe(before)
  })
})
