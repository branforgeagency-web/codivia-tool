/* CODIVIA platform — entry point */
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/app.css';
import './styles/refinements.css';
import './styles/fallback.css';
import './styles/auditor.css';
import './styles/shop.css';
import { App } from './App.jsx';
import { applyTheme } from './theme/applyTheme.js';
import { store } from './store/index.js';

applyTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>,
);
