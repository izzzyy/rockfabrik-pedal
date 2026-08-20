import './style.css'

const TONE3000_CLIENT_ID = 't3k_pub_ShGPqVwSN7_F-agZfwtrdx8NaiFJLHiU'

const REDIRECT_URI = new URL(
  import.meta.env.BASE_URL,
  window.location.origin
).href

const TONE3000_AUTHORIZE =
  'https://www.tone3000.com/api/v1/oauth/authorize'

const TONE3000_TOKEN =
  'https://www.tone3000.com/api/v1/oauth/token'

const TONE3000_API =
  'https://www.tone3000.com/api/v1'

document.querySelector('#app').innerHTML = `
  <div class="app">

   <header class="brand-header">
  <img
    <img
  src="rockfabrik-effects.png"
    alt="Rockfabrik Effects"
    class="brand-logo"
  />

  <h1>Rockfabrik Amp Models</h1>
</header>

    <section class="pedal-card">
      <div>
        <span class="label">PEDAL</span>
        <strong id="pedal-status">NOT CONNECTED</strong>
      </div>
      <button id="connect">CONNECT</button>
    </section>

    <div class="section-title">SIGNAL CHAIN</div>

    <section class="card">
      <span class="label">AMP / NAM</span>
      <strong id="amp-name">No model loaded</strong>
      <small id="amp-info">A2 / NAM</small>
      <button class="secondary" id="amp-browse">
        BROWSE TONE3000
      </button>
    </section>

    <section class="card">
      <span class="label">CAB / IR</span>
      <strong id="cab-name">No cabinet loaded</strong>
      <small id="cab-info">Impulse response</small>
      <button class="secondary" id="cab-browse">
        BROWSE TONE3000
      </button>
    </section>

    <button class="load disabled" id="load">
      LOAD RIG TO PEDAL
    </button>

    <div id="status" class="status">Ready.</div>

  </div>
`

const PEDAL_URL = 'http://192.168.4.1'

const pedal = {
  connected: false
}

const status = document.querySelector('#status')

function setStatus(text) {
  status.textContent = text
}

/* -----------------------------
   PKCE
----------------------------- */

function randomString(length = 64) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)

  return Array.from(bytes)
    .map(b => String.fromCharCode(33 + (b % 94)))
    .join('')
}

function base64Url(buffer) {
  const bytes = new Uint8Array(buffer)

  let binary = ''

  bytes.forEach(byte => {
    binary += String.fromCharCode(byte)
  })

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

async function createCodeChallenge(verifier) {
  const data = new TextEncoder().encode(verifier)

  const digest = await crypto.subtle.digest(
    'SHA-256',
    data
  )

  return base64Url(digest)
}

/* -----------------------------
   TONE3000 OAuth
----------------------------- */

async function startToneSelect(type) {
  if (
    !TONE3000_CLIENT_ID ||
    TONE3000_CLIENT_ID === 'BURAYA_T3K_PUB_KEY_YAZ'
  ) {
    setStatus('TONE3000 publishable key is missing.')
    return
  }

  const verifier = randomString(64)
  const challenge = await createCodeChallenge(verifier)

  const state = crypto.randomUUID()

  sessionStorage.setItem(
    't3k_code_verifier',
    verifier
  )

  sessionStorage.setItem(
    't3k_state',
    state
  )

  sessionStorage.setItem(
    'rockfabrik_select_type',
    type
  )

  const params = new URLSearchParams({
    client_id: TONE3000_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    prompt: 'select_tone',
    menubar: 'true'
  })

  if (type === 'nam') {
    params.set('format', 'nam')
    params.set('architecture', '2')
  }

  if (type === 'cab') {
    params.set('format', 'ir')
  }

  setStatus('Opening TONE3000...')

  window.location.href =
    `${TONE3000_AUTHORIZE}?${params.toString()}`
}

/* -----------------------------
   Token exchange
----------------------------- */

async function exchangeCode(code) {
  const verifier =
    sessionStorage.getItem('t3k_code_verifier')

  if (!verifier) {
    throw new Error('PKCE verifier not found.')
  }

  const response = await fetch(
    TONE3000_TOKEN,
    {
      method: 'POST',

      headers: {
        'Content-Type':
          'application/x-www-form-urlencoded'
      },

      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: REDIRECT_URI,
        client_id: TONE3000_CLIENT_ID
      })
    }
  )

  if (!response.ok) {
    const text = await response.text()
    throw new Error(
      `Token exchange failed: ${response.status} ${text}`
    )
  }

  return response.json()
}

/* -----------------------------
   Fetch models
----------------------------- */

async function getModels(accessToken, toneId, type) {
  const params = new URLSearchParams({
    tone_id: toneId,
    page: '1',
    page_size: '20'
  })

  if (type === 'nam') {
    params.set('architecture', '2')
  }

  const response = await fetch(
    `${TONE3000_API}/models?${params}`,
    {
      headers: {
        Authorization:
          `Bearer ${accessToken}`,
        'Content-Type':
          'application/json'
      }
    }
  )

  if (!response.ok) {
    throw new Error(
      `Model request failed: ${response.status}`
    )
  }

  return response.json()
}

/* -----------------------------
   Handle TONE3000 callback
----------------------------- */

async function handleToneCallback() {
  const params =
    new URLSearchParams(window.location.search)

  const code = params.get('code')
  const state = params.get('state')
  const toneId = params.get('tone_id')
  const error = params.get('error')
  const canceled =
    params.get('canceled') === 'true'

  if (!code && !error && !toneId) {
    return
  }

  const savedState =
    sessionStorage.getItem('t3k_state')

  if (state !== savedState) {
    setStatus('TONE3000 state verification failed.')
    return
  }

  window.history.replaceState(
    {},
    document.title,
    REDIRECT_URI
  )

  if (error) {
    setStatus(
      `TONE3000 error: ${error}`
    )
    return
  }

  if (canceled && !code) {
    setStatus('TONE3000 selection cancelled.')
    return
  }

  if (!code || !toneId) {
    setStatus(
      'TONE3000 did not return a tone.'
    )
    return
  }

  try {
    setStatus('Authorizing with TONE3000...')

    const tokens =
      await exchangeCode(code)

    sessionStorage.setItem(
      't3k_access_token',
      tokens.access_token
    )

    sessionStorage.setItem(
      't3k_refresh_token',
      tokens.refresh_token || ''
    )

    sessionStorage.setItem(
      't3k_expires_at',
      String(
        Date.now() +
        tokens.expires_in * 1000
      )
    )

    const type =
      sessionStorage.getItem(
        'rockfabrik_select_type'
      )

    setStatus('Getting model information...')

    const result =
      await getModels(
        tokens.access_token,
        toneId,
        type
      )

    const models = result.data || []

    if (!models.length) {
      throw new Error(
        'No compatible model found.'
      )
    }

    const model = models[0]

    if (type === 'nam') {
      document.querySelector(
        '#amp-name'
      ).textContent =
        model.name || `Tone ${toneId}`

      document.querySelector(
        '#amp-info'
      ).textContent =
        `TONE3000 #${toneId} · A2`

      sessionStorage.setItem(
        'rockfabrik_nam',
        JSON.stringify({
          toneId,
          modelId: model.id,
          name: model.name,
          modelUrl: model.model_url
        })
      )

      setStatus(
        'A2 NAM selected successfully.'
      )
    }

    if (type === 'cab') {
      document.querySelector(
        '#cab-name'
      ).textContent =
        model.name || `Tone ${toneId}`

      document.querySelector(
        '#cab-info'
      ).textContent =
        `TONE3000 #${toneId} · IR`

      sessionStorage.setItem(
        'rockfabrik_cab',
        JSON.stringify({
          toneId,
          modelId: model.id,
          name: model.name,
          modelUrl: model.model_url
        })
      )

      setStatus(
        'CAB / IR selected successfully.'
      )
    }

    updateLoadButton()

  } catch (error) {
    console.error(error)

    setStatus(
      `TONE3000: ${error.message}`
    )
  }
}

/* -----------------------------
   Pedal
----------------------------- */

document.querySelector(
  '#connect'
).onclick = async () => {

  setStatus(
    'Connecting to ESP32-S3...'
  )

  try {
    const response =
      await fetch(
        `${PEDAL_URL}/api/v1/status`
      )

    if (!response.ok) {
      throw new Error()
    }

    const data =
      await response.json()

    pedal.connected = true

    document.querySelector(
      '#pedal-status'
    ).textContent =
      data.name ||
      'ESP32-S3 CONNECTED'

    setStatus(
      'Pedal connected.'
    )

    updateLoadButton()

  } catch {
    setStatus(
      'Pedal not reachable.'
    )
  }
}

/* -----------------------------
   Buttons
----------------------------- */

document.querySelector(
  '#amp-browse'
).onclick = () => {

  startToneSelect('nam')
}

document.querySelector(
  '#cab-browse'
).onclick = () => {

  startToneSelect('cab')
}

/* -----------------------------
   Load button
----------------------------- */

function updateLoadButton() {

  const nam =
    sessionStorage.getItem(
      'rockfabrik_nam'
    )

  const cab =
    sessionStorage.getItem(
      'rockfabrik_cab'
    )

  const button =
    document.querySelector('#load')

  if (
    pedal.connected &&
    nam &&
    cab
  ) {
    button.classList.remove(
      'disabled'
    )
  } else {
    button.classList.add(
      'disabled'
    )
  }
}

document.querySelector(
  '#load'
).onclick = async () => {

  const nam =
    sessionStorage.getItem(
      'rockfabrik_nam'
    )

  const cab =
    sessionStorage.getItem(
      'rockfabrik_cab'
    )

  if (!pedal.connected) {
    setStatus(
      'Connect the pedal first.'
    )
    return
  }

  if (!nam || !cab) {
    setStatus(
      'Select both NAM and CAB first.'
    )
    return
  }

  setStatus(
    'Loading rig to pedal...'
  )

  try {

    const response =
      await fetch(
        `${PEDAL_URL}/api/v1/rig/activate`,
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json'
          },

          body: JSON.stringify({
            nam:
              JSON.parse(nam),
            cab:
              JSON.parse(cab)
          })
        }
      )

    if (!response.ok) {
      throw new Error()
    }

    setStatus(
      'NAM + CAB active.'
    )

  } catch {

    setStatus(
      'ESP32-S3 rig API is not connected yet.'
    )
  }
}

function restoreSelections() {
  const nam = sessionStorage.getItem('rockfabrik_nam')
  const cab = sessionStorage.getItem('rockfabrik_cab')

  if (nam) {
    try {
      const data = JSON.parse(nam)

      document.querySelector('#amp-name').textContent =
        data.name || `Tone ${data.toneId}`

      document.querySelector('#amp-info').textContent =
        `TONE3000 #${data.toneId} · A2`
    } catch {
      sessionStorage.removeItem('rockfabrik_nam')
    }
  }

  if (cab) {
    try {
      const data = JSON.parse(cab)

      document.querySelector('#cab-name').textContent =
        data.name || `Tone ${data.toneId}`

      document.querySelector('#cab-info').textContent =
        `TONE3000 #${data.toneId} · IR`
    } catch {
      sessionStorage.removeItem('rockfabrik_cab')
    }
  }

  updateLoadButton()
}


/* -----------------------------
   Startup
----------------------------- */

restoreSelections()
handleToneCallback()