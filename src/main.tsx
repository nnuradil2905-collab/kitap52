import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

window.addEventListener('vite:preloadError', (e) => {
  if (!sessionStorage.getItem('k52-reloaded')) { e.preventDefault(); sessionStorage.setItem('k52-reloaded', '1'); location.reload() }
})

// 3D сахнадағы HTML жазулар немесе браузердің авто-аудармасы DOM-ды өзгерткенде React құламауы үшін қорғаныс
const origRemove = Node.prototype.removeChild
Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
  if (child.parentNode !== this) return child
  return origRemove.call(this, child) as T
}
const origInsert = Node.prototype.insertBefore
Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
  if (ref && ref.parentNode !== this) return origInsert.call(this, node, null) as T
  return origInsert.call(this, node, ref) as T
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
