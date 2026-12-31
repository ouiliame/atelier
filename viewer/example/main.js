import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import catalog from '../../Atelier/Catalog.json' with { type: 'json' }

const canvas = document.querySelector('canvas')
const picker = document.getElementById('model')
const message = document.getElementById('status')
const download = document.getElementById('download')
const scene = new THREE.Scene()
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const camera = new THREE.PerspectiveCamera(36, 1, .01, 120)
const controls = new OrbitControls(camera, canvas)
controls.enablePan = false
controls.maxPolarAngle = Math.PI / 2
const render = () => renderer.render(scene, camera)
controls.addEventListener('change', render)

// This tiny studio lights any module, independent of the full tour.
const room = new RoomEnvironment()
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(room).texture
scene.environmentIntensity = .35
room.dispose()
pmrem.dispose()
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90),
  new THREE.ShadowMaterial({ opacity: .16, color: 0x321224 }))
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
const key = new THREE.DirectionalLight(0xfff2dd, 1.3)
key.castShadow = true
key.shadow.mapSize.set(1024, 1024)
scene.add(ground, key, key.target)

let selected, revision = 0
function fit() {
  const { clientWidth: width, clientHeight: height } = canvas
  if (!width || !height) return
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  const size = selected ? new THREE.Box3().setFromObject(selected).getSize(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1)
  const radius = size.length() / 2
  const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect)
  controls.target.set(0, size.y / 2, 0)
  camera.position.set(1.25, .85, 2).setLength(distance).add(controls.target)
  controls.minDistance = radius * .4
  controls.maxDistance = distance * 2
  camera.far = 4 * distance
  camera.updateProjectionMatrix()
  key.target.position.copy(controls.target)
  key.position.set(2, 3.2, 2).multiplyScalar(radius)
  key.shadow.normalBias = radius * .003
  const edge = radius * 1.45
  Object.assign(key.shadow.camera, { left: -edge, right: edge, bottom: -edge, top: edge, near: .01, far: radius * 8 })
  key.shadow.camera.updateProjectionMatrix()
  controls.update()
  render()
}
new ResizeObserver(fit).observe(canvas)

// Release a previous model when browsing the library on a phone.
function release(root) {
  const resources = new Set()
  root.removeFromParent()
  root.traverse(node => {
    if (!node.isMesh) return
    resources.add(node.geometry)
    resources.add(node.material)
    for (const value of Object.values(node.material)) if (value?.isTexture) resources.add(value)
  })
  for (const item of resources) {
    item.source?.data?.close?.()
    item.dispose()
  }
}

const loader = new GLTFLoader()
async function choose(id) {
  const request = ++revision
  const { file, dimensions_xyz_m: [width, height, depth] } = catalog[id]
  message.textContent = 'Loading…'
  download.removeAttribute('href')
  download.setAttribute('aria-disabled', 'true')
  document.getElementById('size').textContent = ''
  if (selected) release(selected)
  selected = null
  render()
  try {
    const model = await loader.loadAsync(file)
    if (request !== revision) return release(model.scene)
    selected = model.scene
    selected.traverse(node => { if (node.isMesh) node.castShadow = true })
    scene.add(selected)
    fit()
    message.textContent = ''
    document.getElementById('size').textContent =
      [width, depth, height].map(n => n.toFixed(2)).join(' × ') + ' m · Width × depth × height'
    download.href = file
    download.removeAttribute('aria-disabled')
    history.replaceState(null, '', '#' + id)
  } catch (error) {
    if (request === revision) message.textContent = 'Could not open ' + file
    console.error(error)
  }
}

for (const id of Object.keys(catalog).sort()) {
  const name = id.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase())
  picker.add(new Option(name, id))
}
const requested = location.hash.slice(1)
picker.value = Object.hasOwn(catalog, requested) ? requested : 'chesterfield'
picker.onchange = () => choose(picker.value)
choose(picker.value)
