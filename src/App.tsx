import { Route, Routes } from "react-router-dom";
import PublicLayout from "./components/layout/PublicLayout";
import StaffLayout from "./components/layout/StaffLayout";
import Home from "./pages/Home";
import StaffLogin from "./pages/StaffLogin";
import Stub from "./pages/Stub";
import Administration from "./pages/staff/Administration";
import Advocates from "./pages/staff/Advocates";
import CaseClocks from "./pages/staff/CaseClocks";
import CaseQueue from "./pages/staff/CaseQueue";
import Dashboard from "./pages/staff/Dashboard";
import Submit from "./pages/Submit";
import Track from "./pages/Track";

export default function App() {
  return (
    <Routes>
      {/* Public site */}
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="submit" element={<Submit />} />
        <Route path="track" element={<Track />} />
      </Route>

      {/* Staff workspace */}
      <Route path="staff/login" element={<StaffLogin />} />
      <Route path="staff" element={<StaffLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="cases" element={<CaseQueue />} />
        <Route path="advocates" element={<Advocates />} />
        <Route path="clocks" element={<CaseClocks />} />
        <Route path="admin" element={<Administration />} />
      </Route>

      <Route path="*" element={<Stub title="Page not found" />} />
    </Routes>
  );
}
