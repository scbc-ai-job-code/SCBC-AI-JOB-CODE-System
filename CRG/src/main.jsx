import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/crg-theme.css";
import "./index.css";

import { AuthProvider } from "./context/AuthContext.jsx";
import DevMainLayout from "./dev/DevMainLayout.jsx";
import { initDevDemoMode } from "./dev/devDemoStore.js";
import { CRGRoutes } from "./modules/crg/index.jsx";

if (import.meta.env.DEV) {
  initDevDemoMode();
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<DevMainLayout />}>
            <Route path="/crg/*" element={<CRGRoutes />} />
            <Route path="/" element={<Navigate to="/crg" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/crg" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>,
);
