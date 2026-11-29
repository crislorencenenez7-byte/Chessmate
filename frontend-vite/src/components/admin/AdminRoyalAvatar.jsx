import { useEffect,useRef } from 'react'
import { buildRoyalAvatar } from '../effects/admin-royal-fx.js'
import './admin-royal-avatar.css'
export default function AdminRoyalAvatar({glyph='♞',size=104}){
 const host=useRef(null)
 useEffect(()=>{if(!host.current)return;const node=buildRoyalAvatar(glyph);host.current.replaceChildren(node);return()=>node.remove()},[glyph])
 return <div className="admin-royal-avatar-host" ref={host} style={{'--ra':`${size}px`,width:size,height:size}} aria-label="Verified Admin Royal avatar"/>
}
