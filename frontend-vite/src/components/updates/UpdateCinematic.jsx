import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { gsap } from 'gsap'

/**
 * Original ChessMate update-announcement scene.
 * Three.js renders the board and chess pieces; GSAP animates the camera and title.
 * The scene is intentionally self-contained and does not reuse Game Introduction media.
 */
export default function UpdateCinematic() {
  const host = useRef(null)
  const title = useRef(null)

  useEffect(() => {
    const node = host.current
    if (!node) return undefined
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#090d12')
    scene.fog = new THREE.Fog('#090d12', 9, 25)

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    camera.position.set(7.4, 8.2, 9.2)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    node.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0x9db4c8, 1.25))
    const key = new THREE.DirectionalLight(0xffd99a, 3.2)
    key.position.set(5, 9, 6)
    key.castShadow = true
    scene.add(key)
    const rim = new THREE.PointLight(0x62b5ff, 18, 18)
    rim.position.set(-5, 4, -3)
    scene.add(rim)

    const board = new THREE.Group()
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.35, .38, 8.35), new THREE.MeshStandardMaterial({ color: '#17212b', metalness: .55, roughness: .34 }))
    base.position.y = -.27
    base.receiveShadow = true
    board.add(base)
    const light = new THREE.MeshStandardMaterial({ color: '#d9c8a6', roughness: .72 })
    const dark = new THREE.MeshStandardMaterial({ color: '#536c7b', roughness: .62 })
    for (let z=0; z<8; z++) for (let x=0; x<8; x++) {
      const square = new THREE.Mesh(new THREE.BoxGeometry(.99,.08,.99), (x+z)%2 ? dark : light)
      square.position.set(x-3.5, -.035, z-3.5)
      square.receiveShadow = true
      board.add(square)
    }
    const gold = new THREE.MeshStandardMaterial({ color: '#d7b66d', metalness: .72, roughness: .24 })
    const ivory = new THREE.MeshStandardMaterial({ color: '#f0e7d4', metalness: .18, roughness: .28 })
    const makePiece = (x,z,material,type) => {
      const group = new THREE.Group()
      const add = (geo,y,scale=1) => {
        const mesh = new THREE.Mesh(geo,material)
        mesh.position.y=y
        mesh.scale.setScalar(scale)
        mesh.castShadow=true
        mesh.receiveShadow=true
        group.add(mesh)
      }
      add(new THREE.CylinderGeometry(.29,.34,.12,32),.12)
      add(new THREE.CylinderGeometry(.19,.28,.48,32),.39)
      add(new THREE.TorusGeometry(.19,.055,10,32),.64)
      if(type==='king'||type==='queen') add(new THREE.SphereGeometry(.19,24,16),.82)
      else if(type==='rook') add(new THREE.CylinderGeometry(.22,.2,.2,8),.78)
      else if(type==='bishop') add(new THREE.ConeGeometry(.2,.42,24),.82)
      else add(new THREE.SphereGeometry(.14,20,16),.78)
      if(type==='king') {
        const cross=new THREE.Mesh(new THREE.BoxGeometry(.07,.43,.07),material);cross.position.y=1.15;group.add(cross)
        const bar=new THREE.Mesh(new THREE.BoxGeometry(.28,.07,.07),material);bar.position.y=1.18;group.add(bar)
      }
      group.position.set(x-3.5,.02,z-3.5)
      board.add(group)
      return group
    }
    // A composed original mid-game formation, not an imported intro asset.
    ;[[0,0,'rook'],[1,0,'knight'],[3,0,'queen'],[4,0,'king'],[7,0,'rook'],[0,1,'pawn'],[2,1,'pawn'],[5,1,'pawn'],[7,1,'pawn']].forEach(([x,z,t])=>makePiece(x,z,ivory,t))
    ;[[0,7,'rook'],[2,7,'bishop'],[3,7,'queen'],[4,7,'king'],[6,7,'knight'],[7,7,'rook'],[1,6,'pawn'],[3,6,'pawn'],[5,6,'pawn'],[7,6,'pawn']].forEach(([x,z,t])=>makePiece(x,z,gold,t))
    scene.add(board)

    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8,.018,8,120), new THREE.MeshBasicMaterial({ color: 0x6ba9cf, transparent: true, opacity: .35 }))
    ring.rotation.x=Math.PI/2
    ring.position.y=-.48
    scene.add(ring)

    const resize = () => {
      const w=Math.max(1,node.clientWidth), h=Math.max(1,node.clientHeight)
      camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)

    const ctx = { t: 0 }
    const cameraTween = gsap.to(ctx,{t:1,duration:12,ease:'sine.inOut',repeat:-1,yoyo:true,onUpdate:()=>{
      camera.position.x=7.4-Math.sin(ctx.t*Math.PI)*2.2
      camera.position.z=9.2-Math.sin(ctx.t*Math.PI)*1.6
      camera.position.y=8.2+Math.sin(ctx.t*Math.PI)*.5
      camera.lookAt(0,0,0)
      ring.rotation.z=ctx.t*.6
    }})
    const titleTween = title.current ? gsap.fromTo(title.current,{y:18,opacity:0},{y:0,opacity:1,duration:1.1,ease:'power3.out',delay:.35}) : null
    let frame=0, alive=true
    const render=()=>{if(!alive)return;frame=requestAnimationFrame(render);renderer.render(scene,camera)}
    render()
    return ()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();cameraTween.kill();titleTween?.kill();renderer.dispose();scene.traverse(o=>{o.geometry?.dispose?.();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}});renderer.domElement.remove()}
  },[])

  return <section className="update-cinematic">
    <div className="update-cinematic-canvas" ref={host} aria-label="Animated 3D ChessMate update scene"/>
    <div className="update-cinematic-shade"/>
    <div className="update-cinematic-copy" ref={title}>
      <span className="eyebrow">CHESSMATE · NEXT CHAPTER</span>
      <h1>THE BIG<br/><em>UPDATE</em></h1>
      <p>A sharper board. A stronger community. A new way to play.</p>
      <span className="update-cinematic-tag">ADVANCE SERVER PREVIEW</span>
    </div>
  </section>
}
