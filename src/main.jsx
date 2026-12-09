import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App from './App.jsx'
import SyaratKetentuan from './SyaratKetentuan.jsx'

// Routing sederhana: /syarat-ketentuan menampilkan halaman S&K, selain itu toko
const path = window.location.pathname.replace(/\/+$/, '')
const Page = path === '/syarat-ketentuan' ? SyaratKetentuan : App

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Page />
    <Analytics />
  </StrictMode>,
)
