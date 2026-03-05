import { useMemo, useState } from 'react'
import './App.css'

const API_KEY =
  import.meta.env.VITE_WEATHERSTACK_API_KEY || '2d5af665421cba0c5cfb5a3e0f531cf9'
const BASE_URL = '/weatherstack'

const endpointOptions = [
  { id: 'current', label: 'Current' },
  { id: 'forecast', label: 'Forecast' },
  { id: 'historical', label: 'Historical' },
  { id: 'marine', label: 'Marine' },
  { id: 'locations', label: 'Location' },
]

const endpointPathMap = {
  current: 'current',
  forecast: 'forecast',
  historical: 'historical',
  marine: 'marine',
  locations: 'autocomplete',
}

const unitOptions = [
  { label: 'Metric (m)', value: 'm' },
  { label: 'Scientific (s)', value: 's' },
  { label: 'Fahrenheit (f)', value: 'f' },
]

const languageOptions = [
  { label: 'Default (Auto English)', value: '' },
  { label: 'English', value: 'en' },
  { label: 'Spanish', value: 'es' },
  { label: 'French', value: 'fr' },
  { label: 'German', value: 'de' },
  { label: 'Hindi', value: 'hi' },
]

const today = new Date().toISOString().split('T')[0]

function formatLabel(input) {
  if (!input) return 'N/A'
  return input.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
}

function formatValue(value) {
  if (value === null || value === undefined || value === '') return 'N/A'
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function getForecastRows(forecast = {}) {
  return Object.entries(forecast).map(([date, day]) => ({
    date,
    avgTemp: day.avgtemp,
    minTemp: day.mintemp,
    maxTemp: day.maxtemp,
    wind: day.maxwind,
    rainChance: day.daily_chance_of_rain,
    uv: day.uv_index,
    description: day.hourly?.[0]?.weather_descriptions?.[0] || 'N/A',
  }))
}

function getHistoricalRows(historical = {}) {
  return Object.entries(historical).map(([date, day]) => ({
    date,
    avgTemp: day.avgtemp,
    minTemp: day.mintemp,
    maxTemp: day.maxtemp,
    wind: day.maxwind,
    precip: day.totalprecip,
    description: day.hourly?.[0]?.weather_descriptions?.[0] || 'N/A',
  }))
}

function App() {
  const [activeEndpoint, setActiveEndpoint] = useState('current')
  const [query, setQuery] = useState('New York')
  const [units, setUnits] = useState('m')
  const [language, setLanguage] = useState('')
  const [forecastDays, setForecastDays] = useState(5)
  const [historicalDate, setHistoricalDate] = useState(today)
  const [latitude, setLatitude] = useState('25.7617')
  const [longitude, setLongitude] = useState('-80.1918')
  const [includeHourly, setIncludeHourly] = useState(true)
  const [includeTide, setIncludeTide] = useState(true)
  const [resultFilter, setResultFilter] = useState('')
  const [data, setData] = useState(null)
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const tableRows = useMemo(() => {
    if (!data) return []

    if (activeEndpoint === 'forecast') {
      return getForecastRows(data.forecast).filter((row) =>
        `${row.date} ${row.description}`
          .toLowerCase()
          .includes(resultFilter.trim().toLowerCase()),
      )
    }

    if (activeEndpoint === 'historical') {
      return getHistoricalRows(data.historical).filter((row) =>
        `${row.date} ${row.description}`
          .toLowerCase()
          .includes(resultFilter.trim().toLowerCase()),
      )
    }

    if (activeEndpoint === 'locations') {
      return (data.location || []).filter((loc) =>
        `${loc.name} ${loc.country} ${loc.region}`
          .toLowerCase()
          .includes(resultFilter.trim().toLowerCase()),
      )
    }

    return []
  }, [activeEndpoint, data, resultFilter])

  const endpointUrl = `${BASE_URL}/${endpointPathMap[activeEndpoint]}`

  async function fetchWeather() {
    setLoading(true)
    setError('')

    const params = new URLSearchParams({
      access_key: API_KEY,
      units,
    })

    const normalizedLanguage = language.trim().toLowerCase()
    if (/^[a-z]{2}(_[a-z]+)?$/.test(normalizedLanguage)) {
      params.set('language', normalizedLanguage)
    }

    if (activeEndpoint === 'marine') {
      params.set('latitude', latitude)
      params.set('longitude', longitude)
      params.set('hourly', includeHourly ? '1' : '0')
      params.set('tide', includeTide ? 'yes' : 'no')
    } else {
      params.set('query', query)
      if (activeEndpoint === 'forecast') params.set('forecast_days', String(forecastDays))
      if (activeEndpoint === 'historical') {
        params.set('historical_date', historicalDate)
        params.set('hourly', includeHourly ? '1' : '0')
      }
    }

    try {
      const response = await fetch(`${endpointUrl}?${params.toString()}`)
      const raw = await response.text()
      let json

      try {
        json = JSON.parse(raw)
      } catch {
        const preview = raw.slice(0, 160).replace(/\s+/g, ' ')
        throw new Error(`Weatherstack returned non-JSON response: ${preview}`)
      }

      if (json?.error) {
        throw new Error(`${json.error.code}: ${json.error.info}`)
      }

      setData(json)
      setMeta({
        endpoint: activeEndpoint,
        requestedAt: new Date().toLocaleString(),
        location:
          json.location?.name && json.location?.country
            ? `${json.location.name}, ${json.location.country}`
            : activeEndpoint === 'marine'
              ? `${latitude}, ${longitude}`
              : query,
      })
    } catch (err) {
      setData(null)
      setMeta(null)
      setError(err.message || 'Unable to load weather details.')
    } finally {
      setLoading(false)
    }
  }

  function renderMetricCards() {
    if (!data) return null

    if (activeEndpoint === 'current' && data.current) {
      const current = data.current
      return (
        <div className="card-grid">
          <article className="glass-card">
            <p>Temperature</p>
            <h3>{current.temperature} deg</h3>
          </article>
          <article className="glass-card">
            <p>Feels Like</p>
            <h3>{current.feelslike} deg</h3>
          </article>
          <article className="glass-card">
            <p>Humidity</p>
            <h3>{current.humidity}%</h3>
          </article>
          <article className="glass-card">
            <p>Wind</p>
            <h3>{current.wind_speed} km/h</h3>
          </article>
          <article className="glass-card">
            <p>Pressure</p>
            <h3>{current.pressure} mb</h3>
          </article>
          <article className="glass-card">
            <p>UV Index</p>
            <h3>{current.uv_index}</h3>
          </article>
        </div>
      )
    }

    if (activeEndpoint === 'marine' && data.current) {
      const current = data.current
      return (
        <div className="card-grid">
          <article className="glass-card">
            <p>Water Temp</p>
            <h3>{current.water_temperature ?? 'N/A'} deg</h3>
          </article>
          <article className="glass-card">
            <p>Wave Height</p>
            <h3>{current.sig_height_m ?? 'N/A'} m</h3>
          </article>
          <article className="glass-card">
            <p>Swell Height</p>
            <h3>{current.swell_height_m ?? 'N/A'} m</h3>
          </article>
          <article className="glass-card">
            <p>Swell Dir</p>
            <h3>{current.swell_dir ?? 'N/A'}</h3>
          </article>
          <article className="glass-card">
            <p>Wind Speed</p>
            <h3>{current.wind_speed ?? 'N/A'} km/h</h3>
          </article>
          <article className="glass-card">
            <p>Tide Support</p>
            <h3>{includeTide ? 'Enabled' : 'Disabled'}</h3>
          </article>
        </div>
      )
    }

    return null
  }

  function renderTable() {
    if (!data) return null

    if (activeEndpoint === 'locations') {
      return (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>City</th>
                <th>Region</th>
                <th>Country</th>
                <th>Latitude</th>
                <th>Longitude</th>
                <th>Timezone</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((loc) => (
                <tr key={`${loc.name}-${loc.lat}-${loc.lon}`}>
                  <td>{loc.name}</td>
                  <td>{loc.region}</td>
                  <td>{loc.country}</td>
                  <td>{loc.lat}</td>
                  <td>{loc.lon}</td>
                  <td>{loc.timezone_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }

    if (activeEndpoint === 'forecast' || activeEndpoint === 'historical') {
      return (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Avg Temp</th>
                <th>Min Temp</th>
                <th>Max Temp</th>
                <th>Wind</th>
                {activeEndpoint === 'forecast' ? <th>Rain Chance</th> : <th>Precip</th>}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row.date}>
                  <td>{row.date}</td>
                  <td>{row.description}</td>
                  <td>{row.avgTemp}</td>
                  <td>{row.minTemp}</td>
                  <td>{row.maxTemp}</td>
                  <td>{row.wind}</td>
                  {activeEndpoint === 'forecast' ? <td>{row.rainChance}%</td> : <td>{row.precip}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }

    return null
  }

  function renderRawInspector() {
    if (!data) return null

    const hidden = ['request', 'location', 'current', 'forecast', 'historical']
    const extraEntries = Object.entries(data).filter(([key]) => !hidden.includes(key))

    if (!extraEntries.length) return null

    return (
      <div className="inspector">
        <h4>Additional Payload</h4>
        {extraEntries.map(([key, value]) => (
          <div key={key} className="inspector-row">
            <span>{formatLabel(key)}</span>
            <code>{formatValue(value)}</code>
          </div>
        ))}
      </div>
    )
  }

  return (
    <main className="app-shell">
      <section className="hero-glass">
        <div className="hero-head">
          <p className="eyebrow">WEATHERSTACK SAAS DASHBOARD</p>
          <h1>Weather Intelligence</h1>
          <p>
            Real-time weather intelligence with endpoint-level controls for current, forecast,
            historical, marine, and location data.
          </p>
        </div>

        <div className="tab-row">
          {endpointOptions.map((option) => (
            <button
              key={option.id}
              className={activeEndpoint === option.id ? 'tab active' : 'tab'}
              onClick={() => setActiveEndpoint(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="control-grid">
          {activeEndpoint === 'marine' ? (
            <>
              <label>
                Latitude
                <input value={latitude} onChange={(e) => setLatitude(e.target.value)} />
              </label>
              <label>
                Longitude
                <input value={longitude} onChange={(e) => setLongitude(e.target.value)} />
              </label>
            </>
          ) : (
            <label className="wide">
              Search Location
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="City, ZIP, coordinates, or IP"
              />
            </label>
          )}

          <label>
            Units
            <select value={units} onChange={(e) => setUnits(e.target.value)}>
              {unitOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Language
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {languageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {activeEndpoint === 'forecast' && (
            <label>
              Forecast Days
              <input
                type="number"
                min={1}
                max={14}
                value={forecastDays}
                onChange={(e) => setForecastDays(Number(e.target.value || 1))}
              />
            </label>
          )}

          {activeEndpoint === 'historical' && (
            <label>
              Historical Date
              <input
                type="date"
                max={today}
                value={historicalDate}
                onChange={(e) => setHistoricalDate(e.target.value)}
              />
            </label>
          )}

          {(activeEndpoint === 'historical' || activeEndpoint === 'marine') && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={includeHourly}
                onChange={(e) => setIncludeHourly(e.target.checked)}
              />
              Hourly Detail
            </label>
          )}

          {activeEndpoint === 'marine' && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={includeTide}
                onChange={(e) => setIncludeTide(e.target.checked)}
              />
              Tide Data
            </label>
          )}
        </div>

        <div className="action-row">
          <button className="primary-btn" onClick={fetchWeather} disabled={loading}>
            {loading ? 'Loading...' : `Fetch ${formatLabel(activeEndpoint)}`}
          </button>
          <input
            className="filter-input"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            placeholder="Filter displayed rows (date, city, description...)"
          />
        </div>
      </section>

      {error && <div className="error-panel">{error}</div>}

      {meta && (
        <section className="meta-row">
          <div>
            <strong>Endpoint</strong>
            <span>{formatLabel(meta.endpoint)}</span>
          </div>
          <div>
            <strong>Target</strong>
            <span>{meta.location}</span>
          </div>
          <div>
            <strong>Refreshed</strong>
            <span>{meta.requestedAt}</span>
          </div>
        </section>
      )}

      {renderMetricCards()}
      {renderTable()}

      {data?.location && (
        <section className="location-card">
          <h4>Location Context</h4>
          <p>
            {data.location.name}, {data.location.region}, {data.location.country}
          </p>
          <p>
            Lat {data.location.lat} | Lon {data.location.lon} | TZ {data.location.timezone_id}
          </p>
        </section>
      )}

      {renderRawInspector()}
    </main>
  )
}

export default App
