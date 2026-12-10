import React from 'react'
import ReactDOM from 'react-dom/client'
import './vibe-design/index.css'
import App from './App'
import { initAccess } from './lib/owner'
const render = () => ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
void initAccess().then(render, render)
