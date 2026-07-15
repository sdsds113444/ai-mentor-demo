import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Course from './pages/Course.jsx'
import { isMock } from './lib/avatar.js'
import './styles.css'

// Ловим ?mock=1 сразу при старте, на любой странице. Раньше флаг считывался только
// на странице курса — и при переходе с главной терялся вместе с query-строкой,
// а следующий «Запустить» молча жёг реальные кредиты.
isMock()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/course/:courseId" element={<Course />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)
