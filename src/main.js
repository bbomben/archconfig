import './styles.css';
import { Configurator } from './configurator.js';

// Optional URL settings, e.g. /?look=nordic&units=metric
const q = new URLSearchParams(window.location.search);
const props = {
  startLook: q.get('look') || 'monolith', // monolith | nordic | workshop | pavilion
  units: q.get('units') === 'metric' ? 'metric' : 'imperial'
};

const app = new Configurator(document.getElementById('root'), props);
app.mount();

// Handy in the browser console while developing: window.configurator.state
window.configurator = app;
