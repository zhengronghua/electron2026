import { Routes, Route } from "react-router-dom";
import { EditorPage } from "@/pages/EditorPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { PythonDemoPage } from "@/pages/PythonDemoPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EditorPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/python" element={<PythonDemoPage />} />
    </Routes>
  );
}
