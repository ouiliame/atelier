// One animation clock, owned by the viewer. Input events only wake it.
export function navigation({camera, orbit, canvas, paint, free}) {
  const keys = new Map()
  const pointers = new Map()
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
  const axis = (positive, negative) => Number(keys.has(positive)) - Number(keys.has(negative))
  const cameraKeys = new Set(['w', 's', 'a', 'd', 'q', 'e'])
  const pitchLimit = Math.PI / 2 - .025
  const speed = 2.45, lift = 1.45
  let yaw = 0, pitch = 0, forward = 0, right = 0, up = 0
  let vf = 0, vr = 0, vu = 0
  let orbitTail = false, orbitDragging = false, orbitZoom = 0, updating = false

  // A click that starts and ends between frames still merits a small movement.
  window.addEventListener('keydown', event => {
    if (!free() || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
    if (event.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return
    const k = event.key.toLowerCase()
    if (!cameraKeys.has(k)) return
    event.preventDefault()
    if (!event.repeat && !keys.has(k)) {
      keys.set(k, 0)
      paint()
    }
  })
  window.addEventListener('keyup', event => {
    const k = event.key.toLowerCase()
    if (!keys.has(k)) return
    const tap = Math.max(0, .055 - keys.get(k))
    keys.delete(k)
    if (!free()) return
    forward += tap * speed * ((k === 'w') - (k === 's'))
    right += tap * speed * ((k === 'd') - (k === 'a'))
    up += tap * lift * ((k === 'e') - (k === 'q'))
    paint()
  })

  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('pointerdown', event => {
    if (!free()) return
    canvas.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x:event.clientX, y:event.clientY })
  })
  canvas.addEventListener('pointermove', event => {
    const point = pointers.get(event.pointerId)
    if (!free() || !point) return
    const dx = event.clientX - point.x, dy = event.clientY - point.y
    if (pointers.size > 1) {
      // Measure each finger against the other's current position. Lifting either
      // finger leaves the remaining one anchored exactly where it was.
      const pair = pointers.values()
      const first = pair.next().value, other = first === point ? pair.next().value : first
      const before = Math.hypot(point.x - other.x, point.y - other.y)
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y)
      if (before > 12 && after > 12) forward += 2.3 * Math.log(after / before)
      right -= dx * .003
      up += dy * .003
    } else if (event.shiftKey || (event.buttons & 6)) {
      right -= dx * .006
      up += dy * .006
    } else {
      const sensitivity = clamp(camera.fov * Math.PI / (180 * Math.max(1, canvas.clientHeight)) * 1.65, .0015, .0055)
      yaw += dx * sensitivity
      pitch = clamp(camera.rotation.x + pitch + dy * sensitivity, -pitchLimit, pitchLimit) - camera.rotation.x
    }
    point.x = event.clientX
    point.y = event.clientY
    paint()
  })
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type, event => pointers.delete(event.pointerId))
  }

  // Wheel deltas can be pixels, lines or pages. Share the normalized impulse
  // between walking (metres) and orbit zoom (log of camera distance).
  canvas.addEventListener('wheel', event => {
    if (!free() && !orbit.enabled) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1
    const delta = clamp(event.deltaY * scale, -200, 200)
    if (free()) forward = clamp(forward - delta * .0045, -2.2, 2.2)
    else orbitZoom = clamp(orbitZoom + delta * .00125, -.6, .6)
    paint()
  }, {capture:true, passive:false})

  orbit.enableDamping = true
  orbit.dampingFactor = .18
  orbit.addEventListener('start', () => { orbitDragging = true })
  orbit.addEventListener('end', () => { orbitDragging = false })
  orbit.addEventListener('change', () => {
    if (!updating && orbit.enabled && !free()) {
      orbitTail = true
      paint()
    }
  })

  function reset() {
    keys.clear()
    for (const id of pointers.keys()) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    }
    pointers.clear()
    yaw = pitch = forward = right = up = vf = vr = vu = orbitZoom = 0
    if (orbitDragging) {
      orbit.disconnect()
      orbit.connect(canvas)
      orbitDragging = false
    }
    if (orbitTail) {
      // OrbitControls.reset() clears its damped pan and rotation. Keep the
      // caller's pose, including free-look orientation and close-up positions.
      const p = camera.position.clone(), q = camera.quaternion.clone(), t = orbit.target.clone()
      updating = true
      orbit.saveState()
      orbit.reset()
      camera.position.copy(p)
      camera.quaternion.copy(q)
      orbit.target.copy(t)
      camera.updateMatrixWorld()
      updating = false
    }
    orbitTail = false
    orbit.dampingFactor = .18
  }
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset() })

  function moving() {
    if (!free()) return !!(orbit.enabled && (orbitTail || orbitZoom))
    return !!(axis('w','s') || axis('d','a') || axis('e','q') || vf || vr || vu ||
              forward || right || up || yaw || pitch)
  }

  function tick(dtSeconds) {
    if (!moving()) return false
    const dt = clamp(Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 1/60, .0001, .1)
    if (!free()) {
      updating = true
      orbit.dampingFactor = -Math.expm1(-12 * dt)
      if (orbitZoom) {
        const amount = Math.abs(orbitZoom) < .0001 ? orbitZoom : orbitZoom * -Math.expm1(-16 * dt)
        camera.position.sub(orbit.target).multiplyScalar(Math.exp(amount)).add(orbit.target)
        orbitZoom -= amount
      }
      orbitTail = orbit.update(dt)
      orbit.dampingFactor = .18
      updating = false
      return moving()
    }

    // Consume angular deltas without accumulating an absolute Euler target.
    // This allows repeated turns across +/- pi and immediate preset changes.
    const turn = -Math.expm1(-24 * dt)
    if (yaw || pitch) {
      const dy = Math.abs(yaw) < .00005 ? yaw : yaw * turn
      const dx = Math.abs(pitch) < .00005 ? pitch : pitch * turn
      camera.rotation.set(camera.rotation.x + dx, camera.rotation.y + dy, 0, 'YXZ')
      yaw -= dy
      pitch -= dx
    }
    const f = axis('w','s'), r = axis('d','a'), u = axis('e','q')
    const gain = speed / Math.max(1, Math.hypot(f, r))
    const tf = f * gain, tr = r * gain, tu = u * lift
    for (const [k, duration] of keys) keys.set(k, duration + dt)

    // Integrate a first-order velocity response analytically. Identical key
    // holds cover the same distance on 30, 60 and 120 Hz displays.
    const k = 13, response = -Math.expm1(-k * dt)
    const df = (tf - vf) * response, dr = (tr - vr) * response, du = (tu - vu) * response
    vf += df
    vr += dr
    vu += du
    const blend = -Math.expm1(-17 * dt)
    const take = v => Math.abs(v) < .00025 ? v : v * blend
    const pf = take(forward), pr = take(right), pu = take(up)
    forward -= pf
    right -= pr
    up -= pu
    const walk = tf * dt - df / k + pf
    const strafe = tr * dt - dr / k + pr
    const rise = tu * dt - du / k + pu
    const sin = Math.sin(camera.rotation.y), cos = Math.cos(camera.rotation.y)
    camera.position.x += strafe * cos - walk * sin
    camera.position.z -= walk * cos + strafe * sin
    if (rise) camera.position.y = clamp(camera.position.y + rise, .15, 5.4)
    if (Math.abs(vf) < .0005) vf = 0
    if (Math.abs(vr) < .0005) vr = 0
    if (Math.abs(vu) < .0005) vu = 0
    return moving()
  }

  return {tick, reset, moving}
}
