"use client"
import {useEffect} from 'react'
export default function Page(){
 useEffect(()=>{if(!document.querySelector('#playScript')){const s=document.createElement('script');s.id='playScript';s.src='/play.js?v=3';document.body.appendChild(s)}},[])
 return <main><div className="hero"><div className="logo">TRUST ME <b>BRO!</b></div></div><section id="panel">Opening Galle Hideout…</section><aside id="toast" role="status"></aside></main>
}
