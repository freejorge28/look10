/**
 * PSL Atelier — vanilla JS
 * Lookmaxing progress + Gemini analysis
 */

const STORAGE_DAYS = 'psl_atelier_days'
const STORAGE_KEY = 'psl_atelier_apikey'

// ── State ──────────────────────────────────────────────
let days = []
let apiKey = ''
let currentView = 'list'
let selectedDayId = null
let pendingPhotos = { front: null, left: null, right: null } // for new form

// ── DOM refs ───────────────────────────────────────────
const $ = (sel) => document.querySelector(sel)
const $$ = (sel) => document.querySelectorAll(sel)

const views = {
  list: $('#view-list'),
  new: $('#view-new'),
  detail: $('#view-detail'),
  settings: $('#view-settings'),
}

// ── Init ───────────────────────────────────────────────
function init() {
  loadData()
  bindEvents()
  setDefaultDate()
  showView('list')
  renderDaysList()
}

function loadData() {
  try {
    days = JSON.parse(localStorage.getItem(STORAGE_DAYS) || '[]')
  } catch {
    days = []
  }
  apiKey = localStorage.getItem(STORAGE_KEY) || ''
}

function saveDays() {
  localStorage.setItem(STORAGE_DAYS, JSON.stringify(days))
}

function saveApiKey() {
  localStorage.setItem(STORAGE_KEY, apiKey)
}

function setDefaultDate() {
  const today = new Date().toISOString().slice(0, 10)
  const input = $('#input-date')
  if (input) input.value = today
}

// ── Navigation ─────────────────────────────────────────
function showView(name) {
  currentView = name
  Object.values(views).forEach(v => v.classList.add('hidden'))
  views[name].classList.remove('hidden')
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function goHome() {
  selectedDayId = null
  showView('list')
  renderDaysList()
}

// ── Events ─────────────────────────────────────────────
function bindEvents() {
  $('#btn-home').addEventListener('click', goHome)
  $('#btn-new').addEventListener('click', () => openNewForm())
  $('#btn-empty-new')?.addEventListener('click', () => openNewForm())
  $('#btn-settings').addEventListener('click', () => openSettings())
  $('#btn-cancel-new').addEventListener('click', goHome)
  $('#btn-cancel-new-2').addEventListener('click', goHome)
  $('#btn-cancel-settings').addEventListener('click', goHome)
  $('#btn-cancel-settings-2').addEventListener('click', goHome)
  $('#btn-back-list').addEventListener('click', goHome)
  $('#btn-delete-day').addEventListener('click', deleteCurrentDay)
  $('#btn-analyze').addEventListener('click', analyzeCurrentDay)

  $('#form-new').addEventListener('submit', handleSaveDay)
  $('#form-settings').addEventListener('submit', handleSaveSettings)

  // Photo uploads (new form)
  ;['front', 'left', 'right'].forEach(angle => {
    const box = $(`#box-${angle}`)
    const file = $(`#file-${angle}`)
    box.addEventListener('click', (e) => {
      if (e.target.classList.contains('photo-remove')) return
      if (!pendingPhotos[angle]) file.click()
    })
    file.addEventListener('change', (e) => handleFileSelect(e, angle, 'new'))
  })

  // Remove buttons in new form
  $$('.photo-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const angle = btn.dataset.angle
      clearPhoto(angle, 'new')
    })
  })
}

function openNewForm() {
  pendingPhotos = { front: null, left: null, right: null }
  ;['front', 'left', 'right'].forEach(a => clearPhoto(a, 'new'))
  $('#input-notes').value = ''
  setDefaultDate()
  showView('new')
}

function openSettings() {
  $('#input-apikey').value = apiKey
  showView('settings')
}

// ── Photos helpers ─────────────────────────────────────
function handleFileSelect(e, angle, context) {
  const file = e.target.files?.[0]
  if (!file || !file.type.startsWith('image/')) return
  if (file.size > 10 * 1024 * 1024) {
    alert('Imagen demasiado grande (máx ~10 MB)')
    return
  }

  const reader = new FileReader()
  reader.onload = async () => {
    // Más agresivo en iPhone para no saturar localStorage
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    const maxW = isMobile ? 900 : 1100
    const quality = isMobile ? 0.75 : 0.82
    const compressed = await compressImage(reader.result, maxW, quality)
    if (context === 'new') {
      pendingPhotos[angle] = compressed
      showPreview(angle, compressed, 'new')
    } else {
      const day = days.find(d => d.id === selectedDayId)
      if (!day) return
      day.photos[angle] = compressed
      if (day.status === 'done') day.status = 'draft'
      day.analysis = null
      saveDays()
      renderDetail(day)
    }
  }
  reader.readAsDataURL(file)
  e.target.value = ''
}

function showPreview(angle, dataUrl, context) {
  if (context === 'new') {
    const img = $(`#preview-${angle}`)
    const box = $(`#box-${angle}`)
    const placeholder = box.querySelector('.photo-placeholder')
    const removeBtn = box.querySelector('.photo-remove')
    img.src = dataUrl
    img.classList.remove('hidden')
    placeholder.classList.add('hidden')
    removeBtn.classList.remove('hidden')
    box.classList.add('has-photo')
  }
}

function clearPhoto(angle, context) {
  if (context === 'new') {
    pendingPhotos[angle] = null
    const img = $(`#preview-${angle}`)
    const box = $(`#box-${angle}`)
    const placeholder = box.querySelector('.photo-placeholder')
    const removeBtn = box.querySelector('.photo-remove')
    img.src = ''
    img.classList.add('hidden')
    placeholder.classList.remove('hidden')
    removeBtn.classList.add('hidden')
    box.classList.remove('has-photo')
  }
}

function compressImage(dataUrl, maxWidth, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      let w = img.width
      let h = img.height
      if (w > maxWidth) {
        h = Math.round((h * maxWidth) / w)
        w = maxWidth
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, w, h)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

// ── Days CRUD ──────────────────────────────────────────
function handleSaveDay(e) {
  e.preventDefault()
  const hasPhoto = pendingPhotos.front || pendingPhotos.left || pendingPhotos.right
  if (!hasPhoto) {
    alert('Sube al menos una foto')
    return
  }

  const entry = {
    id: crypto.randomUUID(),
    date: $('#input-date').value,
    createdAt: new Date().toISOString(),
    photos: { ...pendingPhotos },
    notes: $('#input-notes').value.trim() || null,
    analysis: null,
    status: 'draft',
    errorMessage: null,
  }

  days.unshift(entry)
  saveDays()
  selectedDayId = entry.id
  showView('detail')
  renderDetail(entry)
}

function deleteCurrentDay() {
  if (!selectedDayId) return
  if (!confirm('¿Eliminar este día y todas sus fotos?')) return
  days = days.filter(d => d.id !== selectedDayId)
  saveDays()
  goHome()
}

function handleSaveSettings(e) {
  e.preventDefault()
  apiKey = $('#input-apikey').value.trim()
  saveApiKey()
  goHome()
}

// ── Render list ────────────────────────────────────────
function renderDaysList() {
  const list = $('#days-list')
  const empty = $('#empty-state')
  const count = $('#days-count')

  count.textContent = `${days.length} día${days.length !== 1 ? 's' : ''} registrado${days.length !== 1 ? 's' : ''}`

  if (days.length === 0) {
    list.innerHTML = ''
    empty.classList.remove('hidden')
    return
  }

  empty.classList.add('hidden')
  list.innerHTML = days.map(day => {
    const photoCount = [day.photos.front, day.photos.left, day.photos.right].filter(Boolean).length
    const hasScore = day.status === 'done' && day.analysis
    const dateLabel = formatDate(day.date)

    const thumbs = ['front', 'left', 'right'].map(a => {
      if (day.photos[a]) {
        return `<img src="${day.photos[a]}" alt="">`
      }
      return `<div class="thumb-empty">—</div>`
    }).join('')

    return `
      <button class="day-card" data-id="${day.id}" type="button">
        <div class="day-thumbs">${thumbs}</div>
        <div class="day-info">
          <div class="day-date">${dateLabel}</div>
          <div class="day-meta">
            ${photoCount} foto${photoCount !== 1 ? 's' : ''}
            ${hasScore ? ` · Score ${day.analysis.overallScore}` : ''}
            ${day.status === 'analyzing' ? ' · Analizando…' : ''}
            ${day.status === 'error' ? ' · Error' : ''}
            ${day.notes ? ` · ${escapeHtml(day.notes.slice(0, 40))}${day.notes.length > 40 ? '…' : ''}` : ''}
          </div>
        </div>
        ${hasScore ? `
          <div class="day-score">
            <div class="day-score-num">${day.analysis.overallScore}</div>
            <div class="day-score-label">${escapeHtml(day.analysis.scoreLabel || '')}</div>
          </div>
        ` : ''}
      </button>
    `
  }).join('')

  list.querySelectorAll('.day-card').forEach(card => {
    card.addEventListener('click', () => {
      selectedDayId = card.dataset.id
      const day = days.find(d => d.id === selectedDayId)
      if (day) {
        showView('detail')
        renderDetail(day)
      }
    })
  })
}

// ── Render detail ──────────────────────────────────────
function renderDetail(day) {
  $('#detail-date').textContent = formatDate(day.date)

  const notesEl = $('#detail-notes')
  if (day.notes) {
    notesEl.textContent = `“${day.notes}”`
    notesEl.classList.remove('hidden')
  } else {
    notesEl.classList.add('hidden')
  }

  const scoreBlock = $('#detail-score-block')
  if (day.status === 'done' && day.analysis) {
    $('#detail-score').textContent = day.analysis.overallScore
    $('#detail-score-label').textContent = day.analysis.scoreLabel || ''
    scoreBlock.classList.remove('hidden')
  } else {
    scoreBlock.classList.add('hidden')
  }

  // Photos in detail (editable)
  const photosContainer = $('#detail-photos')
  photosContainer.innerHTML = ['front', 'left', 'right'].map(angle => {
    const labels = { front: 'Frente', left: 'Lado izquierdo', right: 'Lado derecho' }
    const has = !!day.photos[angle]
    return `
      <div class="photo-slot" data-angle="${angle}">
        <span class="label">${labels[angle]}</span>
        <div class="photo-box ${has ? 'has-photo' : ''}" id="detail-box-${angle}">
          ${has
            ? `<img class="photo-preview" src="${day.photos[angle]}" alt="${labels[angle]}">
               <button type="button" class="photo-remove" data-angle="${angle}">×</button>`
            : `<span class="photo-placeholder">Subir ${labels[angle].toLowerCase()}</span>`
          }
        </div>
        <input type="file" id="detail-file-${angle}" accept="image/*" capture="user" class="hidden">
      </div>
    `
  }).join('')

  // Bind detail photo events
  ;['front', 'left', 'right'].forEach(angle => {
    const box = $(`#detail-box-${angle}`)
    const file = $(`#detail-file-${angle}`)
    box.addEventListener('click', (e) => {
      if (e.target.classList.contains('photo-remove')) return
      if (!day.photos[angle]) file.click()
    })
    file.addEventListener('change', (e) => handleFileSelect(e, angle, 'detail'))

    const removeBtn = box.querySelector('.photo-remove')
    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation()
        day.photos[angle] = null
        if (day.status === 'done') {
          day.status = 'draft'
          day.analysis = null
        }
        saveDays()
        renderDetail(day)
      })
    }
  })

  // Analyze button state
  const btn = $('#btn-analyze')
  const hint = $('#analyze-hint')
  const result = $('#analysis-result')

  result.classList.add('hidden')
  result.innerHTML = ''

  if (!apiKey) {
    btn.disabled = true
    btn.textContent = 'Configura API Key primero'
    hint.innerHTML = 'Ve a <button type="button" class="btn-text" id="go-settings-hint" style="color:var(--brass);text-decoration:underline">Ajustes</button> y pega tu clave de Gemini.'
    $('#go-settings-hint')?.addEventListener('click', openSettings)
  } else if (day.status === 'analyzing') {
    btn.disabled = true
    btn.innerHTML = '<span class="spinner"></span> Analizando con Gemini…'
    hint.textContent = ''
  } else if (day.status === 'error') {
    btn.disabled = false
    btn.textContent = 'Reintentar análisis'
    hint.innerHTML = `<div class="error-box">${escapeHtml(day.errorMessage || 'Error desconocido')}</div>`
  } else {
    const hasPhoto = day.photos.front || day.photos.left || day.photos.right
    btn.disabled = !hasPhoto
    btn.textContent = day.status === 'done' ? 'Volver a analizar' : 'Analizar fotos'
    hint.textContent = hasPhoto ? '' : 'Sube al menos una foto para analizar.'
  }

  if (day.status === 'done' && day.analysis) {
    result.classList.remove('hidden')
    result.innerHTML = renderAnalysisHTML(day.analysis)
  }
}

// ── Gemini analysis ────────────────────────────────────
async function analyzeCurrentDay() {
  const day = days.find(d => d.id === selectedDayId)
  if (!day) return
  if (!apiKey) {
    openSettings()
    return
  }

  const hasPhoto = day.photos.front || day.photos.left || day.photos.right
  if (!hasPhoto) {
    alert('Necesitas al menos una foto')
    return
  }

  day.status = 'analyzing'
  day.errorMessage = null
  saveDays()
  renderDetail(day)

  try {
    const analysis = await callGemini(day.photos, day.notes)
    day.analysis = analysis
    day.status = 'done'
    day.errorMessage = null
  } catch (err) {
    day.status = 'error'
    day.errorMessage = err.message || 'Error al contactar con Gemini'
    console.error(err)
  }

  saveDays()
  renderDetail(day)
  renderDaysList() // update score in list if user goes back
}

async function callGemini(photos, notes) {
  const SYSTEM = `Eres un analista de estética facial extremadamente sincero y técnico, especializado en lookmaxing y principios de PSL (Pretty Scale).
Tu trabajo es evaluar fotos de cara de forma objetiva, sin adornos ni falsas esperanzas.

Reglas absolutas:
- Sé brutalmente sincero. No endulces. Si algo está mal, dilo claramente.
- NUNCA recomiendes comprar productos, cremas, suplementos, cirugías o tratamientos de pago.
- Solo da consejos de hábitos, ejercicios, postura, mewing, breathing, sueño y bone massing natural.
- Usa terminología de lookmaxing cuando sea preciso (canthal tilt, gonial angle, midface, etc.) pero explica en español claro.
- La calificación es de 1 a 10 (escala sincera tipo PSL). 7+ es bueno, 8+ es alto, 9+ es elite. La mayoría de personas están entre 4.5 y 6.5.
- Responde SIEMPRE en español.
- La respuesta debe ser SOLO un JSON válido, sin markdown, sin \`\`\`json, sin texto antes ni después.

Estructura exacta del JSON:
{
  "overallScore": number (1-10 con un decimal),
  "scoreLabel": "string corto",
  "summary": "2-3 frases muy honestas",
  "strengths": ["..."],
  "weaknesses": ["..."],
  "detailedCritique": {
    "boneStructure": "...",
    "jawline": "...",
    "eyes": "...",
    "skin": "...",
    "harmony": "..."
  },
  "dailyPlan": {
    "mewing": "instrucciones concretas de mewing para hoy",
    "boneMassing": "qué hacer hoy para bone massing (masticación, ejercicios de mandíbula)",
    "posture": "postura de cuello y cabeza",
    "sleepBreathing": "cómo dormir y respirar (boca cerrada, posición)",
    "other": ["otro hábito 1", "otro hábito 2"]
  },
  "nextFocus": "la ÚNICA cosa más importante en la que debe concentrarse esta semana"
}`

  const parts = [{ text: SYSTEM }]

  const angles = []
  if (photos.front) {
    parts.push({ text: '\n\n--- FOTO FRONTAL ---' })
    parts.push(toInlinePart(photos.front))
    angles.push('frontal')
  }
  if (photos.left) {
    parts.push({ text: '\n\n--- PERFIL IZQUIERDO ---' })
    parts.push(toInlinePart(photos.left))
    angles.push('perfil izquierdo')
  }
  if (photos.right) {
    parts.push({ text: '\n\n--- PERFIL DERECHO ---' })
    parts.push(toInlinePart(photos.right))
    angles.push('perfil derecho')
  }

  let userText = `\n\nAnaliza las fotos disponibles (${angles.join(', ')}).`
  if (notes) userText += `\nNotas del usuario: ${notes}`
  userText += `\n\nDevuelve ÚNICAMENTE el JSON pedido. Sé sincero y técnico.`
  parts.push({ text: userText })

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 4096,
      },
    }),
  })

  if (!res.ok) {
    const errBody = await res.text()
    if (res.status === 400 || res.status === 403) {
      throw new Error('API Key inválida o sin permisos. Revisa Ajustes.')
    }
    if (res.status === 429) {
      throw new Error('Cuota de Gemini agotada por ahora. Prueba más tarde.')
    }
    throw new Error(`Error de Gemini (${res.status}): ${errBody.slice(0, 200)}`)
  }

  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Gemini no devolvió texto')

  let clean = text.trim()
  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  }

  try {
    const parsed = JSON.parse(clean)
    if (typeof parsed.overallScore !== 'number') {
      throw new Error('JSON sin overallScore')
    }
    return parsed
  } catch {
    console.error('Raw response:', text)
    throw new Error('El modelo no devolvió un JSON válido. Intenta de nuevo.')
  }
}

function toInlinePart(dataUrl) {
  const [header, data] = dataUrl.split(',')
  const mime = header.match(/:(.*?);/)?.[1] || 'image/jpeg'
  return {
    inlineData: { mimeType: mime, data },
  }
}

// ── Render analysis HTML ───────────────────────────────
function renderAnalysisHTML(a) {
  const strengths = (a.strengths || []).map(s => `<li>${escapeHtml(s)}</li>`).join('')
  const weaknesses = (a.weaknesses || []).map(w => `<li>${escapeHtml(w)}</li>`).join('')
  const others = (a.dailyPlan?.other || []).map(o => `<li>${escapeHtml(o)}</li>`).join('')

  return `
    <div class="card">
      <h3>Resumen sincero</h3>
      <p>${escapeHtml(a.summary || '')}</p>
    </div>

    <div class="two-cols">
      <div class="card">
        <div class="list-title strong">▲ Puntos fuertes</div>
        <ul>${strengths}</ul>
      </div>
      <div class="card">
        <div class="list-title weak">▼ Puntos débiles</div>
        <ul class="weak-list">${weaknesses}</ul>
      </div>
    </div>

    <div class="card">
      <h3>Análisis detallado</h3>
      ${section('Estructura ósea', a.detailedCritique?.boneStructure)}
      ${section('Mandíbula / Jawline', a.detailedCritique?.jawline)}
      ${section('Ojos', a.detailedCritique?.eyes)}
      ${section('Piel', a.detailedCritique?.skin)}
      ${section('Armonía general', a.detailedCritique?.harmony)}
    </div>

    <div class="card plan-card">
      <h3>Plan de hoy para ascender</h3>
      ${planItem('◎', 'Mewing', a.dailyPlan?.mewing)}
      ${planItem('◈', 'Bone Massing', a.dailyPlan?.boneMassing)}
      ${planItem('▣', 'Postura', a.dailyPlan?.posture)}
      ${planItem('☽', 'Sueño & Respiración', a.dailyPlan?.sleepBreathing)}
      ${others ? `
        <div class="plan-item">
          <div class="plan-icon">→</div>
          <div>
            <div class="plan-title">Otros hábitos</div>
            <ul style="margin-top:0.3rem">${others}</ul>
          </div>
        </div>
      ` : ''}
    </div>

    <div class="focus-card">
      <div class="focus-label">Enfoque prioritario de esta semana</div>
      <div class="focus-text">${escapeHtml(a.nextFocus || '')}</div>
    </div>
  `
}

function section(title, text) {
  if (!text) return ''
  return `
    <div class="critique-block">
      <div class="critique-label">${title}</div>
      <div class="critique-text">${escapeHtml(text)}</div>
    </div>
  `
}

function planItem(icon, title, text) {
  if (!text) return ''
  return `
    <div class="plan-item">
      <div class="plan-icon">${icon}</div>
      <div>
        <div class="plan-title">${title}</div>
        <div class="plan-text">${escapeHtml(text)}</div>
      </div>
    </div>
  `
}

// ── Utils ──────────────────────────────────────────────
function formatDate(iso) {
  try {
    const d = new Date(iso + 'T12:00:00')
    return d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

function escapeHtml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// ── Start ──────────────────────────────────────────────
init()
