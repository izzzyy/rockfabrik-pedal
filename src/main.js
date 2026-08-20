import './style.css'

document.querySelector('#app').innerHTML = `
  <div class="app">
    <header>
      <div class="brand">ROCKFABRIK</div>
      <h1>Tone Pedal</h1>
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
      <small>A2 / NAM capture</small>
      <button class="secondary" id="amp-browse">BROWSE TONE3000</button>
    </section>

    <section class="card">
      <span class="label">CAB / IR</span>
      <strong id="cab-name">No cabinet loaded</strong>
      <small>Impulse response</small>
      <button class="secondary" id="cab-browse">BROWSE TONE3000</button>
    </section>

    <button class="load disabled" id="load">LOAD RIG TO PEDAL</button>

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

document.querySelector('#connect').onclick = async () => {
  setStatus('Connecting to ESP32-S3...')

  try {
    const response = await fetch(`${PEDAL_URL}/api/v1/status`)

    if (!response.ok) {
      throw new Error()
    }

    const data = await response.json()

    pedal.connected = true

    document.querySelector('#pedal-status').textContent =
      data.name || 'ESP32-S3 CONNECTED'

    setStatus('Pedal connected.')
  } catch {
    setStatus(
      'Pedal not reachable. ESP32-S3 is not connected yet.'
    )
  }
}

document.querySelector('#amp-browse').onclick = () => {
  window.open(
    'https://www.tone3000.com/',
    '_blank'
  )

  setStatus('Select an A2 / NAM model in TONE3000.')
}

document.querySelector('#cab-browse').onclick = () => {
  window.open(
    'https://www.tone3000.com/',
    '_blank'
  )

  setStatus('Select a cabinet / IR in TONE3000.')
}

document.querySelector('#load').onclick = async () => {
  if (!pedal.connected) {
    setStatus('Connect the pedal first.')
    return
  }

  setStatus('Activating rig...')

  try {
    const response = await fetch(
      `${PEDAL_URL}/api/v1/rig/activate`,
      { method: 'POST' }
    )

    if (!response.ok) {
      throw new Error()
    }

    setStatus('NAM + CAB active.')
  } catch {
    setStatus(
      'ESP32-S3 rig API is not connected yet.'
    )
  }
}
