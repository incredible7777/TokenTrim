import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { History, Menu, X, ArrowUpRight } from 'lucide-react'
import { PanelContent, type Panel } from './ui'
import { Calculator } from './Calculator'
import { Results } from './Results'
import './style.css'
import './report.css'
import './responsive.css'

function App() {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [open, setOpen] = useState(false)
  const id = location.pathname.split('/')[2]
  function show(panel: Panel) {
    setOpen(false)
    setPanel(panel)
  }
  return (
    <>
      <header>
        <div className="wrap topbar">
          <a className="brand" href="/">
            <img width="38" height="38" src="/mark.svg" alt="" />
            TokenTrim
          </a>
          <nav className={open ? 'open' : ''} aria-label="Main" id="nav">
            <a href="/" className={!id ? 'active' : ''} aria-current={!id ? 'page' : undefined}>
              Calculator
            </a>
            <button onClick={() => show('prices')}>Model pricing</button>
            <button onClick={() => show('guide')}>How it works</button>
          </nav>
          <button className="secondary history" onClick={() => show('history')}>
            <History size={17} />
            My reports
          </button>
          <button
            className="icon menu"
            aria-label="Navigation"
            aria-expanded={open}
            aria-controls="nav"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main className="wrap">
        {id ? <Results id={id} show={show} /> : <Calculator show={show} />}
      </main>
      <footer className="wrap row">
        <button onClick={() => show('guide')}>
          Methodology &amp; privacy <ArrowUpRight size={15} />
        </button>
      </footer>
      {panel && <PanelContent panel={panel} close={() => setPanel(null)} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
