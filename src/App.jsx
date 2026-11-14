import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ContactAdminPage from './pages/ContactAdminPage';

export default function App() {
  const [lang, setLang] = useState('ID');
  const [darkMode, setDarkMode] = useState(false);

  const sharedProps = { lang, setLang, darkMode, setDarkMode };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage {...sharedProps} />} />
        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage {...sharedProps} />}
        />
        <Route
          path="/contact-admin"
          element={<ContactAdminPage {...sharedProps} />}
        />
      </Routes>
    </BrowserRouter>
  );
}