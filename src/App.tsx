import { BrowserRouter, Routes, Route } from "react-router-dom";
import SmartExpositor from "./pages/SmartExpositor";

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/e/:expId" element={<SmartExpositor />} />
      <Route path="/" element={<div className="p-10 text-center text-gray-400">Página Inicial (Vazia)</div>} />
      <Route path="/login" element={<div className="p-10 text-center text-gray-400">Página de Login (Vazia)</div>} />
      <Route path="/admin" element={<div className="p-10 text-center text-gray-400">Página Admin (Vazia)</div>} />
      <Route path="*" element={<div className="p-10 text-center text-gray-400">404 - Não Encontrado</div>} />
    </Routes>
  </BrowserRouter>
);

export default App;
