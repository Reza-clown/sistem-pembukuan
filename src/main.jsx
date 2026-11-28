import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { supabase } from './lib/supabaseClient.js';

console.log('Supabase berhasil diinisialisasi:', !!supabase);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);