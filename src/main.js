import './styles.css';
import { startApp } from './ui/controller.js';

startApp(document.querySelector('#app'));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || './';
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
  });
}
