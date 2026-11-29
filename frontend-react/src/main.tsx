import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router'
import { ThemeProvider } from './lib/theme'
import { Toaster } from 'sonner'
import App from './App'
// Estilos: index.css trae las fuentes de la marca HECIAN LC (woff2 locales en public/fuentes/, sin Google),
// la paleta, los botones y los componentes de interfaz (src/marca/)
import './index.css'

// Demo público en GitHub Pages: rutas con # (Pages no tiene reescritura al index.html) y sin service worker
const DEMO = import.meta.env.VITE_DEMO === '1'
const Router = DEMO ? HashRouter : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <ThemeProvider>
        <App />
        {/* Avisos de la app con el estilo .hlc-aviso de la marca: sin colores de estado (los errores llevan borde de
            2 px en el color del texto, nunca rojo). Arriba a la derecha para no tapar la barra del celular. */}
        <Toaster position="top-right" toastOptions={{ unstyled: true, classNames: {
          toast: 'hlc-aviso w-full items-center [box-shadow:var(--hlc-sombra)]', error: 'hlc-aviso--error',
          title: 'font-semibold', description: 'text-muted-foreground',
        } }} />
      </ThemeProvider>
    </Router>
  </React.StrictMode>
)

// PWA: registrar el service worker (instalable + shell offline)
if (!DEMO && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* PWA opcional */ })
  })
}
